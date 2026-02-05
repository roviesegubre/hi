/**
 * Telegram Bot - Full bot with message receiving and sending
 * Creates a group chat experience: User ↔ Qwen ↔ Antigravity
 */

import { config } from 'dotenv';
import { exec } from 'child_process';
import { promisify } from 'util';
import { ChatInjector } from '../utils/chat-injector.js';
import { AgentCommunicator } from '../utils/agent-communicator.js';

config();

const execAsync = promisify(exec);

export class TelegramBot {
    constructor(brain, executor) {
        this.brain = brain;
        this.executor = executor;
        this.injector = new ChatInjector(brain);
        this.communicator = new AgentCommunicator(brain, this);
        this.token = process.env.TELEGRAM_BOT_TOKEN;
        this.chatId = process.env.TELEGRAM_CHAT_ID;
        this.enabled = !!(this.token && this.chatId);
        this.lastUpdateId = 0;
        this.polling = false;

        if (!this.enabled) {
            console.warn('⚠️ Telegram bot disabled (missing BOT_TOKEN or CHAT_ID)');
        }
    }

    // Start polling for new messages
    async startPolling(interval = 2000) {
        if (!this.enabled) return;

        // Load lastUpdateId from state to prevent reprocessing old messages
        const state = await this.brain.getState();
        if (state?.telegramLastUpdateId) {
            this.lastUpdateId = state.telegramLastUpdateId;
            console.log(`📱 Resuming from update ID: ${this.lastUpdateId}`);
        }

        console.log('📱 Telegram bot started polling...');
        this.polling = true;
        this.poll(interval);
    }

    stopPolling() {
        this.polling = false;
        console.log('📱 Telegram bot stopped.');
    }

    async poll(interval) {
        while (this.polling) {
            try {
                await this.getUpdates();
            } catch (err) {
                console.error('Telegram poll error:', err.message);
            }
            await this.sleep(interval);
        }
    }

    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    async getUpdates() {
        const url = `https://api.telegram.org/bot${this.token}/getUpdates?offset=${this.lastUpdateId + 1}&timeout=10`;

        const response = await fetch(url);
        const data = await response.json();

        if (!data.ok) return;

        for (const update of data.result) {
            this.lastUpdateId = update.update_id;
            await this.handleUpdate(update);
        }

        // Persist lastUpdateId to prevent reprocessing on restart
        if (data.result.length > 0) {
            await this.brain.updateState({ telegramLastUpdateId: this.lastUpdateId });
        }
    }

    async handleUpdate(update) {
        const message = update.message;
        if (!message || !message.text) return;

        // Only respond to authorized chat
        if (message.chat.id.toString() !== this.chatId) return;

        const text = message.text;
        const from = message.from.first_name || 'User';

        console.log(`📨 Telegram: ${from}: ${text}`);

        // Log to brain
        await this.brain.addMessage({
            type: 'user_message',
            from: 'user',
            to: 'all',
            content: text,
            metadata: { telegramMessageId: message.message_id, userName: from }
        });

        // Check for special commands
        if (text.startsWith('/antigravity') || text.startsWith('/ai')) {
            await this.invokeAntigravity(text.replace(/^\/(antigravity|ai)\s*/, ''));
            return;
        }

        if (text.startsWith('/inject')) {
            await this.injectToChat(text.replace(/^\/inject\s*/, ''));
            return;
        }

        if (text.startsWith('/status')) {
            await this.sendStatus();
            return;
        }

        if (text.startsWith('/qwen')) {
            await this.handleWithQwen(text.replace(/^\/qwen\s*/, ''));
            return;
        }

        if (text.startsWith('/help')) {
            await this.sendHelp();
            return;
        }

        // Try to inject directly into Antigravity chat first
        const injection = await this.injector.injectMessage(text, {
            sendImmediately: true,
            prefixSender: from
        });

        if (injection.success) {
            console.log(`💉 Successfully injected message from ${from}`);
            return;
        }

        // Fallback: Let Qwen handle it
        await this.handleWithQwen(text);
    }

    async handleWithQwen(prompt) {
        // Handle empty prompt
        if (!prompt || prompt.trim() === '') {
            await this.send('Usage: /qwen <your message>');
            return;
        }

        await this.send('🤔 Thinking...');

        try {
            const result = await this.executor.askQwen(prompt);

            if (result.success && result.response) {
                // Log Qwen's response
                await this.brain.addMessage({
                    type: 'response',
                    from: 'qwen',
                    to: 'user',
                    content: result.response,
                    metadata: { inResponseTo: prompt }
                });

                await this.send(`🤖 *Qwen:*\n\n${result.response}`);
            } else if (result.error) {
                await this.send(`❌ Qwen error: ${result.error}`);
            } else {
                await this.send('❌ Sorry, Qwen returned an empty response.');
            }
        } catch (err) {
            console.error('Qwen error:', err.message);
            await this.send(`❌ Error: ${err.message}`);
        }
    }

    async invokeAntigravity(prompt) {
        console.log('🚀 Invoking Antigravity for user...');

        await this.send('🔮 *Invoking Antigravity...*\n\nOpening in unified window.');

        // Log the request
        await this.brain.addMessage({
            type: 'escalation',
            from: 'user',
            to: 'antigravity',
            content: prompt,
            metadata: { source: 'telegram' }
        });

        // Auto-archive if needed (keeps token count low)
        await this.brain.checkAndArchive(100, 50);

        try {
            // Build context from recent messages (token-efficient)
            const recentMessages = await this.brain.getRecentMessages(15);
            const recent = recentMessages.map(m => `[${m.from}]: ${m.content}`).join('\n');

            const fullPrompt = `User requested you via Telegram:

"${prompt}"

Recent conversation context (last 15 messages):
${recent}

Please help the user with their request. You have full access to .brain/messages.json for more history if needed.`;

            // Use --reuse-window for unified session experience
            await execAsync(`antigravity chat --reuse-window "${fullPrompt.replace(/"/g, '\\"')}" --add-file "/home/john/Super agaent/.brain/messages.json"`);

            await this.send('✅ Antigravity session opened in unified window.');
        } catch (err) {
            console.error('Failed to invoke Antigravity:', err.message);
            await this.send(`⚠️ Could not open Antigravity automatically.\n\nPlease open it manually with this context:\n\n_${prompt}_`);
        }
    }

    async injectToChat(message) {
        if (!message) {
            await this.send('Usage: /inject <message>');
            return;
        }

        console.log('💉 Injecting message into Antigravity chat...');
        await this.send('💉 Injecting into active Antigravity chat...');

        const result = await this.injector.injectMessage(message, {
            sendImmediately: true,
            prefixSender: 'user'
        });

        if (result.success) {
            await this.send('✅ Message injected and sent!');
        } else {
            await this.send(`❌ Injection failed: ${result.error}\n\nMake sure Antigravity window is open.`);
        }
    }

    async sendStatus() {
        const state = await this.brain.getState();
        const tasks = await this.brain.getTasks();
        const escalations = await this.brain.getPendingEscalations();

        const status = `📊 *Super Agent Status*

🤖 Active Agent: ${state.activeAgent || 'none'}
⚡ System: ${state.systemStatus || 'unknown'}
📋 Pending Tasks: ${tasks.queue.filter(t => t.status === 'pending').length}
🚨 Escalations: ${escalations.length}

_Last updated: ${state.lastUpdated || 'never'}_`;

        await this.send(status);
    }

    async sendHelp() {
        const help = `🤖 *Super Agent Bot*

*Commands:*
/ai <prompt> - Ask Antigravity (new window)
/qwen <prompt> - Ask Qwen directly (bypasses Antigravity)
/inject <msg> - Type directly into active Antigravity chat
/status - Show system status
/help - Show this help

*Chat:*
Just type normally to chat with Qwen (local AI).
Qwen will escalate to Antigravity if needed.

*Participants:*
👤 You
🤖 Qwen (local, always on)
🔮 Antigravity (powerful, on-demand)`;

        await this.send(help);
    }

    async send(message, options = {}) {
        if (!this.enabled) {
            console.log(`📱 [Telegram disabled] ${message}`);
            return false;
        }

        try {
            const url = `https://api.telegram.org/bot${this.token}/sendMessage`;
            const response = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    chat_id: this.chatId,
                    text: message,
                    parse_mode: options.parseMode || 'Markdown',
                    disable_notification: options.silent || false
                })
            });

            const data = await response.json();
            if (!data.ok) {
                console.error('Telegram API error:', data.description);
                return false;
            }
            return true;
        } catch (err) {
            console.error('Telegram send error:', err.message);
            return false;
        }
    }
}
