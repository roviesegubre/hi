#!/usr/bin/env node
/**
 * Send a message to Telegram from Antigravity
 * Usage: node telegram-reply.js "Your message here"
 */

import { config } from 'dotenv';
config();

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '8002944233:AAE5-20T5glTCXbzOG8I0m78xaBae5RDJpQ';
const CHAT_ID = process.env.TELEGRAM_CHAT_ID || '7861761585';

async function sendToTelegram(message) {
    const url = `https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`;

    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                chat_id: CHAT_ID,
                text: message,
                parse_mode: 'Markdown'
            })
        });

        const data = await response.json();
        if (data.ok) {
            console.log('✅ Message sent to Telegram');
        } else {
            console.error('❌ Failed:', data.description);
        }
    } catch (err) {
        console.error('❌ Error:', err.message);
    }
}

// Get message from command line args
const message = process.argv.slice(2).join(' ');

if (!message) {
    console.log('Usage: node telegram-reply.js "Your message"');
    process.exit(1);
}

sendToTelegram(message);
