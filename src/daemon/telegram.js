/**
 * Telegram Notifier - Sends messages via Telegram Bot
 */

export class TelegramNotifier {
    constructor() {
        this.token = process.env.TELEGRAM_BOT_TOKEN;
        this.chatId = process.env.TELEGRAM_CHAT_ID;
        this.enabled = !!(this.token && this.chatId);

        if (!this.enabled) {
            console.warn('⚠️ Telegram notifications disabled (missing BOT_TOKEN or CHAT_ID)');
        }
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
            console.error('Failed to send Telegram message:', err.message);
            return false;
        }
    }

    async sendTaskUpdate(task, status) {
        const emoji = {
            pending: '⏳',
            active: '🔄',
            completed: '✅',
            failed: '❌'
        };

        return this.send(`${emoji[status] || '📋'} Task *${status}*\n\n${task.description}`);
    }

    async sendDailyReport(summary) {
        return this.send(`📊 *Daily Report*\n\n${summary}`);
    }
}
