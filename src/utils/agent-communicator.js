/**
 * AgentCommunicator - Unified communication between Qwen and Antigravity
 * 
 * Provides:
 * - sendToAntigravity(message, priority) - Qwen → Antigravity
 * - sendToQwen(message) - Antigravity → Qwen
 * - getUnreadMessages(agent) - Get unread messages for an agent
 * - markAsRead(messageId, agent) - Mark message as read
 */

import { randomUUID } from 'crypto';
import { ChatInjector } from './chat-injector.js';

export class AgentCommunicator {
    constructor(brain, telegram = null) {
        this.brain = brain;
        this.telegram = telegram;
        this.injector = new ChatInjector(brain);
        this.chatFile = 'agent_chat.json';
    }

    /**
     * Send a message from Qwen to Antigravity
     */
    async sendToAntigravity(content, options = {}) {
        const { priority = 'normal', tryInject = true } = options;

        // 1. Always log to persistent history
        const message = await this.addMessage({
            from: 'qwen',
            to: 'antigravity',
            content,
            priority
        });

        // 2. Try real-time injection if window is open
        if (tryInject) {
            const injectionResult = await this.injector.injectMessage(content, {
                sendImmediately: true,
                prefixSender: 'qwen'
            });

            if (injectionResult.success) {
                console.log('💉 Injected Qwen message to Antigravity');
                message.injected = true;
            } else {
                console.log('📋 Queued message for Antigravity (window not available)');
            }
        }

        // 3. Send Telegram alert for urgent messages
        if (priority === 'urgent' && this.telegram) {
            await this.telegram.send(
                `🚨 *Urgent from Qwen:*\n\n${content}\n\n_Please open Antigravity to respond._`
            );
        }

        return message;
    }

    /**
     * Send a message from Antigravity to Qwen
     */
    async sendToQwen(content, options = {}) {
        const { priority = 'normal' } = options;

        const message = await this.addMessage({
            from: 'antigravity',
            to: 'qwen',
            content,
            priority
        });

        console.log('📨 Sent message to Qwen');
        return message;
    }

    /**
     * Get unread messages for an agent
     */
    async getUnreadMessages(agent) {
        const chat = await this.brain.read(this.chatFile);
        if (!chat || !chat.conversation) return [];

        return chat.conversation.filter(msg => {
            // Messages TO this agent that haven't been read
            return (msg.to === agent || msg.to === 'all') &&
                msg.read && !msg.read[agent];
        });
    }

    /**
     * Get all messages (for context loading)
     */
    async getRecentMessages(limit = 50) {
        const chat = await this.brain.read(this.chatFile);
        if (!chat || !chat.conversation) return [];

        return chat.conversation.slice(-limit);
    }

    /**
     * Mark messages as read for an agent
     */
    async markAsRead(messageIds, agent) {
        const chat = await this.brain.read(this.chatFile);
        if (!chat || !chat.conversation) return;

        for (const msg of chat.conversation) {
            if (messageIds.includes(msg.id) && msg.read) {
                msg.read[agent] = true;
            }
        }

        // Update read pointer
        const lastRead = chat.conversation.length;
        if (agent === 'qwen') {
            chat.lastQwenRead = lastRead;
        } else if (agent === 'antigravity') {
            chat.lastAntigravityRead = lastRead;
        }

        await this.brain.write(this.chatFile, chat);
    }

    /**
     * Add a message to the persistent chat history
     */
    async addMessage(data) {
        const chat = await this.brain.read(this.chatFile) || { conversation: [] };

        const message = {
            id: randomUUID(),
            timestamp: new Date().toISOString(),
            read: { qwen: false, antigravity: false },
            priority: 'normal',
            ...data
        };

        // Mark as read for sender
        message.read[data.from] = true;

        chat.conversation.push(message);

        // Keep history manageable (last 200 messages)
        if (chat.conversation.length > 200) {
            chat.conversation = chat.conversation.slice(-200);
        }

        await this.brain.write(this.chatFile, chat);
        return message;
    }

    /**
     * Check for pending messages for Antigravity (called on session start)
     */
    async checkPendingForAntigravity() {
        const unread = await this.getUnreadMessages('antigravity');
        if (unread.length > 0) {
            console.log(`📬 ${unread.length} unread message(s) from Qwen`);
        }
        return unread;
    }
}
