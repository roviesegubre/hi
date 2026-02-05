/**
 * Super Agent Daemon - Main Entry Point
 * Runs OpenClaw as a background service for task processing
 */

import { config } from 'dotenv';
import { TaskPoller } from './poller.js';
import { OpenClawExecutor } from './openclaw-executor.js';
import { Escalator } from './escalator.js';
import { TelegramBot } from './telegram-bot.js';
import { Brain } from '../utils/brain.js';

config();

const BRAIN_PATH = process.env.BRAIN_PATH || '/home/john/Super agaent/.brain';
const POLL_INTERVAL = parseInt(process.env.POLL_INTERVAL || '30000', 10); // 30 seconds

class SuperAgentDaemon {
    constructor() {
        this.brain = new Brain(BRAIN_PATH);
        this.executor = new OpenClawExecutor(this.brain); // Now uses OpenClaw CLI
        this.telegramBot = new TelegramBot(this.brain, this.executor);
        this.executor.telegram = this.telegramBot; // inject telegram for fallback
        this.escalator = new Escalator(this.brain, this.telegramBot);
        this.poller = new TaskPoller(this.brain, this.executor, this.escalator, POLL_INTERVAL);
        this.running = false;
    }

    async start() {
        console.log('🚀 Super Agent Daemon starting...');

        // Update state
        await this.brain.updateState({
            activeAgent: 'qwen',
            systemStatus: 'running',
            lastUpdated: new Date().toISOString()
        });

        // Send startup notification
        await this.telegramBot.send('🦞 OpenClaw Daemon is now online!');

        // Start Telegram bot polling (for incoming messages)
        this.telegramBot.startPolling();

        // Start task polling
        this.running = true;
        this.poller.start();

        console.log(`✅ Daemon running. Polling every ${POLL_INTERVAL / 1000}s`);
    }

    async stop() {
        console.log('🛑 Stopping daemon...');
        this.running = false;
        this.telegramBot.stopPolling();
        this.poller.stop();

        await this.brain.updateState({
            activeAgent: null,
            systemStatus: 'stopped',
            lastUpdated: new Date().toISOString()
        });

        await this.telegramBot.send('🔴 Super Agent Daemon stopped.');
        console.log('Daemon stopped.');
        process.exit(0);
    }
}

// Main execution
const daemon = new SuperAgentDaemon();

// Handle graceful shutdown
process.on('SIGINT', () => daemon.stop());
process.on('SIGTERM', () => daemon.stop());

daemon.start().catch(err => {
    console.error('❌ Failed to start daemon:', err);
    process.exit(1);
});
