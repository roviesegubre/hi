/**
 * OpenClaw Executor - Wrapper for OpenClaw CLI commands
 * Replaces direct Ollama calls with OpenClaw agent execution
 */

import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);
const OPENCLAW_BIN = '/home/john/.npm-global/bin/openclaw';

export class OpenClawExecutor {
    constructor(brain) {
        this.brain = brain;
        this.sessionId = null;
    }

    /**
     * Run an agent task via OpenClaw
     * @param {string} message - The message/prompt for the agent
     * @param {object} options - Execution options
     */
    async runAgent(message, options = {}) {
        const {
            sessionId = this.sessionId,
            thinking = 'medium',
            deliver = false,
            channel = 'telegram',
            local = true,
            timeout = 300
        } = options;

        let cmd = `${OPENCLAW_BIN} agent`;

        // OpenClaw requires --to, --session-id, or --agent
        const chatId = process.env.TELEGRAM_CHAT_ID;

        if (sessionId) {
            cmd += ` --session-id "${sessionId}"`;
        } else if (chatId) {
            cmd += ` --to "${chatId}"`;
        }

        cmd += ` --message "${message.replace(/"/g, '\\"')}"`;
        cmd += ` --thinking ${thinking}`;
        cmd += ` --timeout ${timeout}`;

        if (local) {
            cmd += ' --local';
        }

        if (deliver) {
            cmd += ' --deliver';
            cmd += ` --channel ${channel}`;
        }

        console.log(`🦞 OpenClaw: ${cmd.substring(0, 100)}...`);

        try {
            const { stdout, stderr } = await execAsync(cmd, { timeout: timeout * 1000 });

            // Log execution
            await this.brain.addMessage({
                type: 'execution',
                from: 'openclaw',
                content: `Executed: ${message.substring(0, 100)}`,
                metadata: { cmd, stdout: stdout.substring(0, 500) }
            });

            return { success: true, response: stdout, stderr };
        } catch (err) {
            console.error('OpenClaw execution failed:', err.message);
            return { success: false, error: err.message };
        }
    }

    /**
     * Send a message via OpenClaw message command
     * @param {string} target - Target (phone number or channel ID)
     * @param {string} message - Message content
     * @param {string} channel - Channel (telegram, whatsapp, etc.)
     */
    async sendMessage(target, message, channel = 'telegram') {
        const cmd = `${OPENCLAW_BIN} message send --target "${target}" --message "${message.replace(/"/g, '\\"')}" --channel ${channel}`;

        console.log(`📤 OpenClaw message: ${message.substring(0, 50)}...`);

        try {
            const { stdout, stderr } = await execAsync(cmd, { timeout: 30000 });
            return { success: true, stdout, stderr };
        } catch (err) {
            console.error('OpenClaw message failed:', err.message);
            return { success: false, error: err.message };
        }
    }

    /**
     * Ask the AI agent a question using OpenClaw (with GPT-4o-mini)
     * This replaces the old askQwen method - now uses cloud model via OpenClaw
     */
    async askQwen(prompt) {
        console.log(`🦞 Asking OpenClaw (GPT-4o-mini): ${prompt.substring(0, 50)}...`);

        const result = await this.runAgent(prompt, {
            thinking: 'low',
            deliver: false,
            local: false // Use cloud model, not local
        });

        return result;
    }

    /**
     * Send response to user via Telegram using OpenClaw
     */
    async sendToTelegram(message) {
        const chatId = process.env.TELEGRAM_CHAT_ID;
        if (!chatId) {
            console.warn('No TELEGRAM_CHAT_ID configured');
            return { success: false, error: 'No chat ID' };
        }

        return this.sendMessage(chatId, message, 'telegram');
    }

    /**
     * Set session ID for conversation continuity
     */
    setSessionId(id) {
        this.sessionId = id;
        console.log(`📎 Session ID set: ${id}`);
    }
}
