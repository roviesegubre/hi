/**
 * Antigravity Response Handler
 * 
 * Utility for Antigravity to respond back to OpenClaw via session-based CLI
 * AND directly to the user via Telegram.
 * 
 * Key features:
 * - Per-project session IDs for context isolation
 * - Direct Telegram messaging (not through OpenClaw)
 * - Unlimited bounces during testing phase for learning
 * - Detailed messages with file references
 * - Skill awareness
 * 
 * Usage from Antigravity:
 *   import { respondToOpenClaw, sendToTelegram } from './respond-to-openclaw.js';
 *   await respondToOpenClaw("Here's the solution...", { projectId: 'webhook-migration' });
 *   await sendToTelegram("Direct update for you!");
 */

import { exec } from 'child_process';
import { promisify } from 'util';
import fs from 'fs/promises';
import path from 'path';

const execAsync = promisify(exec);

const CONFIG = {
    brainPath: process.env.BRAIN_PATH || '/home/john/Super agaent/.brain',
    telegramBotToken: process.env.TELEGRAM_BOT_TOKEN,
    telegramChatId: process.env.TELEGRAM_CHAT_ID,
    openclawBin: '/home/john/.npm-global/bin/openclaw',
    // Testing mode: unlimited bounces for learning and iteration
    testingMode: true,
    maxBounces: Infinity // During testing, allow unlimited back-and-forth
};

// Message protocol types
const MessageTypes = {
    ESCALATION: 'escalation',
    QUESTION: 'question',
    RESPONSE: 'response',
    HANDOFF: 'handoff',
    RESULT: 'result',
    IMPROVEMENT: 'improvement' // For suggesting system improvements
};

/**
 * Format message with protocol headers for Antigravity → OpenClaw
 */
function formatMessage(message, options = {}) {
    const {
        type = MessageTypes.RESPONSE,
        context = '',
        bounceCount = 0,
        expecting = 'acknowledgment',
        needsApproval = false
    } = options;

    const lines = [
        `[AGENT: Antigravity → OpenClaw]`,
        `[TYPE: ${type}]`,
        `[BOUNCE: ${bounceCount}/${CONFIG.maxBounces}]`
    ];

    if (context) {
        lines.push(`[CONTEXT: ${context}]`);
    }

    if (needsApproval) {
        lines.push(`[NEEDS_USER_APPROVAL: true]`);
    }

    lines.push('');
    lines.push(message);
    lines.push('');
    lines.push(`[EXPECTING: ${expecting}]`);

    return lines.join('\n');
}

/**
 * Log to agent_chat.json with detailed info
 */
async function logToAgentChat(message, type, metadata = {}) {
    const chatPath = path.join(CONFIG.brainPath, 'agent_chat.json');

    try {
        let chat = { messages: [], projectSessions: {} };
        try {
            const content = await fs.readFile(chatPath, 'utf-8');
            chat = JSON.parse(content);
            if (!chat.projectSessions) chat.projectSessions = {};
        } catch (e) {
            // File doesn't exist or is invalid
        }

        chat.messages.push({
            from: 'antigravity',
            to: 'openclaw',
            type,
            content: message,
            metadata,
            timestamp: new Date().toISOString()
        });

        // Keep only last 200 messages (increased for testing/learning)
        if (chat.messages.length > 200) {
            chat.messages = chat.messages.slice(-200);
        }

        await fs.writeFile(chatPath, JSON.stringify(chat, null, 2));
    } catch (err) {
        console.error('Failed to log to agent_chat:', err.message);
    }
}

/**
 * Save detailed message to file (for complex responses)
 */
async function saveDetailedMessage(message, projectId) {
    const detailsDir = path.join(CONFIG.brainPath, 'agent_messages');
    await fs.mkdir(detailsDir, { recursive: true });

    const filename = `antigravity-${projectId}-${Date.now()}.md`;
    const filepath = path.join(detailsDir, filename);

    await fs.writeFile(filepath, message);
    return filepath;
}

/**
 * Send directly to Telegram (NOT through OpenClaw)
 * This is for Antigravity to message the user directly
 */
async function sendToTelegram(message, options = {}) {
    const { parseMode = 'Markdown' } = options;

    if (!CONFIG.telegramBotToken || !CONFIG.telegramChatId) {
        console.warn('Telegram not configured');
        return { success: false, error: 'Telegram not configured' };
    }

    const url = `https://api.telegram.org/bot${CONFIG.telegramBotToken}/sendMessage`;

    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                chat_id: CONFIG.telegramChatId,
                text: message,
                parse_mode: parseMode
            })
        });

        const result = await response.json();
        console.log('📱 Sent directly to Telegram');
        return { success: result.ok, result };
    } catch (err) {
        console.error('Direct Telegram send failed:', err.message);
        return { success: false, error: err.message };
    }
}

/**
 * Get session ID for a project (per-project isolation)
 */
function getSessionId(projectId) {
    return `antigravity-${projectId || 'general'}`;
}

/**
 * Respond to OpenClaw via session-based CLI
 * Uses per-project session IDs for context isolation
 */
async function respondToOpenClaw(message, options = {}) {
    const {
        type = MessageTypes.RESPONSE,
        projectId = 'general', // Per-project session ID
        context = '',
        bounceCount = 0,
        expecting = 'acknowledgment',
        files = [], // Referenced files for detailed context
        mySkills = [] // Skills I (Antigravity) can handle
    } = options;

    // During testing: unlimited bounces for learning
    // This allows us to iterate and improve the communication protocol
    if (!CONFIG.testingMode && bounceCount >= CONFIG.maxBounces) {
        console.log(`⚠️ Max bounces (${CONFIG.maxBounces}) reached, forcing resolution`);
        return { success: false, reason: 'max_bounces' };
    }

    const sessionId = getSessionId(projectId);
    console.log(`🤖 Antigravity → OpenClaw [${sessionId}]: ${message.substring(0, 50)}...`);

    // For long messages, save to file and reference
    let messageRef = null;
    if (message.length > 2000) {
        messageRef = await saveDetailedMessage(message, projectId);
        console.log(`📄 Detailed message saved to: ${messageRef}`);
    }

    // Format message with protocol
    const formattedMessage = formatMessage(message, {
        type,
        context,
        bounceCount,
        expecting,
        files,
        mySkills,
        messageRef
    });

    // Escape for shell
    const escaped = formattedMessage.replace(/"/g, '\\"').replace(/`/g, '\\`');

    // Build command with per-project session ID
    let cmd = `${CONFIG.openclawBin} agent`;
    cmd += ` --session-id "${sessionId}"`;
    cmd += ` --message "${escaped}"`;

    try {
        const { stdout, stderr } = await execAsync(cmd, { timeout: 120000 });

        // Log to agent_chat.json with metadata
        await logToAgentChat(message, type, {
            projectId,
            sessionId,
            bounceCount,
            files,
            messageRef
        });

        console.log('✅ Response sent to OpenClaw');
        return {
            success: true,
            bounceCount,
            response: stdout.trim()
        };

    } catch (err) {
        console.error('❌ Failed to respond to OpenClaw:', err.message);
        return { success: false, error: err.message };
    }
}

/**
 * Get recent conversation history from agent_chat.json
 */
async function getConversationHistory(limit = 10) {
    const chatPath = path.join(CONFIG.brainPath, 'agent_chat.json');

    try {
        const content = await fs.readFile(chatPath, 'utf-8');
        const chat = JSON.parse(content);
        return chat.messages.slice(-limit);
    } catch (e) {
        return [];
    }
}

/**
 * Parse incoming message to extract protocol data
 */
function parseAgentMessage(rawMessage) {
    const lines = rawMessage.split('\n');
    const protocol = {};
    let messageStart = 0;

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        if (line.startsWith('[') && line.endsWith(']')) {
            const match = line.match(/\[([^:]+):\s*(.+)\]/);
            if (match) {
                const key = match[1].toLowerCase().replace(/\s+/g, '_');
                protocol[key] = match[2].trim();
            }
            messageStart = i + 1;
        } else if (line === '') {
            continue;
        } else {
            break;
        }
    }

    // Find expecting line at the end
    for (let i = lines.length - 1; i >= messageStart; i--) {
        const line = lines[i].trim();
        if (line.startsWith('[EXPECTING:')) {
            protocol.expecting = line.match(/\[EXPECTING:\s*(.+)\]/)?.[1];
            lines.splice(i, 1);
            break;
        }
    }

    const content = lines.slice(messageStart).join('\n').trim();

    return {
        ...protocol,
        content,
        raw: rawMessage
    };
}

export {
    respondToOpenClaw,
    getConversationHistory,
    parseAgentMessage,
    MessageTypes,
    CONFIG
};
