/**
 * OpenClaw Skill: Ask Antigravity
 * 
 * Injects messages into VS Code's Antigravity chat panel using xdotool.
 * This enables OpenClaw to escalate complex coding tasks to Antigravity.
 * 
 * Features:
 * - Per-project session IDs for context isolation
 * - Skill awareness (tells Antigravity what OpenClaw can do)
 * - Unlimited bounces during testing for learning
 * - Detailed file-based messages for long content
 * 
 * Usage:
 *   node ask-antigravity.js --project webhook-migration "Please help with this coding task"
 *   node ask-antigravity.js --type escalation --context "webhook migration" "Need help"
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
    // Testing mode: unlimited bounces for learning
    testingMode: true,
    maxBounces: Infinity
};

// OpenClaw's available skills (to share with Antigravity)
const OPENCLAW_SKILLS = [
    'notion - Notion API for pages/databases',
    'weather - Get current weather and forecasts',
    'tavily - Web search',
    'skill-creator - Create new skills',
    'telegram - Send messages/reactions',
    // Add more as they become available
    'github - GitHub via gh CLI (if installed)',
    'file-operations - Read/write files in workspace',
    'shell-commands - Execute bash commands'
];

// Message protocol types
const MessageTypes = {
    ESCALATION: 'escalation',
    QUESTION: 'question',
    RESPONSE: 'response',
    HANDOFF: 'handoff',
    RESULT: 'result',
    IMPROVEMENT: 'improvement'
};

/**
 * Find and focus VS Code window
 */
async function focusVSCode() {
    console.log('🔍 Searching for VS Code window...');

    // DEBUG: List all windows to see what's actually visible
    try {
        const { stdout } = await execAsync('xdotool search --onlyvisible --name ""');
        const visibleIds = stdout.trim().split('\n').filter(Boolean);
        console.log(`DEBUG: Found ${visibleIds.length} visible windows.`);

        // Log details of first 5 windows
        for (const id of visibleIds.slice(0, 5)) {
            const name = await execAsync(`xdotool getwindowname ${id}`).catch(() => ({ stdout: 'unknown' }));
            const cls = await execAsync(`xdotool getwindowclassname ${id}`).catch(() => ({ stdout: 'unknown' }));
            console.log(`  Window ${id}: Class="${cls.stdout.trim()}", Name="${name.stdout.trim()}"`);
        }
    } catch (e) {
        console.log(`DEBUG: Failed to list windows: ${e.message}`);
    }

    // Commands to try in order of likelihood
    const searchCommands = [
        'xdotool search --onlyvisible --class "code"',     // Most reliable for visible window
        'xdotool search --class "Code"',                   // Fallback for any Code window
        'xdotool search --name "Visual Studio Code"',      // Standard title
        'xdotool search --name "Antigravity"',             // Title when active
        'xdotool search --name "Code"'                     // Generic title
    ];

    // Try finding window with retries
    let windowId = null;
    let usedCmd = '';

    for (let attempt = 1; attempt <= 3; attempt++) {
        console.log(`Attempt ${attempt}:`);
        for (const cmd of searchCommands) {
            try {
                const { stdout } = await execAsync(`${cmd} | head -1`);
                const id = stdout.trim();
                console.log(`  Running "${cmd}" -> Result: "${id}"`);
                if (id) {
                    windowId = id;
                    usedCmd = cmd;
                    break;
                }
            } catch (e) {
                console.log(`  Running "${cmd}" -> Failed`);
            }
        }

        if (windowId) break;
        if (attempt < 3) await sleep(500);
    }

    if (!windowId) {
        console.log('❌ Could not find VS Code window after 3 attempts');
        return { success: false, error: 'VS Code window not found' };
    }

    // Found window, try to activate
    try {
        console.log(`🎯 Found window ${windowId} using: ${usedCmd}`);
        await execAsync(`xdotool windowactivate ${windowId}`);
        await sleep(500); // Wait for focus to settle
        return { success: true };
    } catch (e) {
        console.error(`⚠️ Failed to activate window ${windowId}: ${e.message}`);
        return { success: false, error: e.message };
    }
}



/**
 * Open chat panel in VS Code
 */
async function openChatPanel() {
    // Ctrl+L opens the chat in Antigravity/VS Code
    await execAsync('xdotool key ctrl+l');
    await sleep(500);
}

/**
 * Type message into chat
 */
async function typeMessage(message) {
    // Escape special characters
    const escaped = message.replace(/'/g, "'\\''");

    // Type with small delay between characters for reliability
    await execAsync(`xdotool type --delay 8 '${escaped}'`);
    await sleep(100);

    // Press Enter to send
    await execAsync('xdotool key Return');
}

/**
 * Format message with protocol headers including skill awareness
 */
function formatMessage(message, options = {}) {
    const {
        type = MessageTypes.ESCALATION,
        projectId = 'general',
        context = '',
        bounceCount = 0,
        expecting = 'action',
        includeSkills = true,
        files = []
    } = options;

    const lines = [
        `[AGENT: OpenClaw → Antigravity]`,
        `[TYPE: ${type}]`,
        `[PROJECT: ${projectId}]`,
        `[BOUNCE: ${bounceCount}${CONFIG.testingMode ? '/∞ (testing)' : `/${CONFIG.maxBounces}`}]`
    ];

    if (context) {
        lines.push(`[CONTEXT: ${context}]`);
    }

    if (files.length > 0) {
        lines.push(`[FILES: ${files.join(', ')}]`);
    }

    // Share OpenClaw's skills so Antigravity knows what to delegate back
    if (includeSkills) {
        lines.push(`[MY_SKILLS: ${OPENCLAW_SKILLS.slice(0, 5).join('; ')}]`);
    }

    lines.push('');
    lines.push(message);
    lines.push('');
    lines.push(`[EXPECTING: ${expecting}]`);

    return lines.join('\n');
}

/**
 * Log to agent_chat.json
 */
async function logToAgentChat(message, type, response = null) {
    const chatPath = path.join(CONFIG.brainPath, 'agent_chat.json');

    try {
        let chat = { messages: [] };
        try {
            const content = await fs.readFile(chatPath, 'utf-8');
            chat = JSON.parse(content);
        } catch (e) {
            // File doesn't exist or is invalid
        }

        // Initialize if missing
        if (!chat.conversation) {
            chat.conversation = [];
        }

        chat.conversation.push({
            id: crypto.randomUUID(),
            from: 'openclaw',
            to: 'antigravity',
            content: message,
            type,
            response,
            timestamp: new Date().toISOString(),
            read: { qwen: true, antigravity: false }
        });

        // Keep only last 100 messages
        if (chat.conversation.length > 100) {
            chat.conversation = chat.conversation.slice(-100);
        }

        await fs.writeFile(chatPath, JSON.stringify(chat, null, 2));
    } catch (err) {
        console.error('Failed to log to agent_chat:', err.message);
    }
}

/**
 * Notify user via Telegram
 */
async function notifyTelegram(summary) {
    if (!CONFIG.telegramChatId) return;

    try {
        await execAsync(`${CONFIG.openclawBin} message send \
            --channel telegram \
            --target "${CONFIG.telegramChatId}" \
            --message "🔄 *Agent Handoff*\n\nOpenClaw → Antigravity\n\n${summary}"`);
    } catch (err) {
        console.error('Telegram notify failed:', err.message);
    }
}

/**
 * Check if VS Code is available, handle offline scenario
 */
async function handleOffline(message, options) {
    console.log('⚠️ VS Code not available, handling offline...');

    // Log the pending message
    await logToAgentChat(message, 'pending_escalation');

    // Notify user
    await notifyTelegram(`Antigravity offline. Queued message: ${message.substring(0, 100)}...`);

    return { success: false, reason: 'offline', queued: true };
}

/**
 * Main: Ask Antigravity
 */
async function askAntigravity(message, options = {}) {
    const {
        type = MessageTypes.ESCALATION,
        projectId = 'general', // Per-project session isolation
        context = '',
        bounceCount = 0,
        expecting = 'action',
        notify = true,
        files = [],
        includeSkills = true
    } = options;

    // During testing: unlimited bounces for learning
    if (!CONFIG.testingMode && bounceCount >= CONFIG.maxBounces) {
        console.log(`⚠️ Max bounces (${CONFIG.maxBounces}) reached, forcing resolution`);
        await notifyTelegram(`Max bounces reached. Last message: ${message.substring(0, 100)}...`);
        return { success: false, reason: 'max_bounces' };
    }

    console.log(`🦞 OpenClaw → Antigravity [${projectId}]: ${message.substring(0, 50)}...`);

    // Focus VS Code
    const focusResult = await focusVSCode();
    if (!focusResult.success) {
        return handleOffline(message, options);
    }

    // Open chat panel
    await openChatPanel();

    // Format and type message with project ID and skills
    const formattedMessage = formatMessage(message, {
        type,
        projectId,
        context,
        bounceCount,
        expecting,
        files,
        includeSkills
    });

    await typeMessage(formattedMessage);

    // Log to agent_chat.json
    await logToAgentChat(message, type);

    // Notify user if requested
    if (notify) {
        await notifyTelegram(`[${projectId}] ${type}: ${message.substring(0, 60)}...`);
    }

    console.log('✅ Message sent to Antigravity');
    return { success: true, bounceCount, projectId };
}

/**
 * Parse CLI arguments
 */
function parseArgs() {
    const args = process.argv.slice(2);
    const options = {
        type: MessageTypes.ESCALATION,
        projectId: 'general',
        context: '',
        bounceCount: 0,
        expecting: 'action',
        notify: true,
        files: [],
        includeSkills: true
    };

    let message = '';

    for (let i = 0; i < args.length; i++) {
        switch (args[i]) {
            case '--type':
                options.type = args[++i];
                break;
            case '--project':
                options.projectId = args[++i];
                break;
            case '--context':
                options.context = args[++i];
                break;
            case '--bounce':
                options.bounceCount = parseInt(args[++i], 10);
                break;
            case '--expecting':
                options.expecting = args[++i];
                break;
            case '--file':
                options.files.push(args[++i]);
                break;
            case '--no-notify':
                options.notify = false;
                break;
            case '--no-skills':
                options.includeSkills = false;
                break;
            default:
                message = args.slice(i).join(' ');
                i = args.length; // Exit loop
        }
    }

    return { message, options };
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// Main execution
const { message, options } = parseArgs();

if (!message) {
    console.log('Usage: node ask-antigravity.js [options] <message>');
    console.log('Options:');
    console.log('  --type <type>        Message type (escalation|question|response|handoff)');
    console.log('  --context <ctx>      Brief context summary');
    console.log('  --bounce <n>         Current bounce count');
    console.log('  --expecting <what>   What response is expected (action|opinion|code|approval)');
    console.log('  --no-notify          Skip Telegram notification');
    process.exit(1);
}

askAntigravity(message, options)
    .then(result => {
        console.log('Result:', JSON.stringify(result, null, 2));
        process.exit(result.success ? 0 : 1);
    })
    .catch(err => {
        console.error('Error:', err.message);
        process.exit(1);
    });

export { askAntigravity, MessageTypes, CONFIG };
