#!/usr/bin/env node
/**
 * Test Chat Injection
 * Run this to test if xdotool can inject into Antigravity
 */

import { ChatInjector } from './src/utils/chat-injector.js';
import { Brain } from './src/utils/brain.js';

const BRAIN_PATH = process.env.BRAIN_PATH || '/home/john/Super agaent/.brain';
const brain = new Brain(BRAIN_PATH);
const injector = new ChatInjector(brain);

async function main() {
    const [, , ...args] = process.argv;
    const message = args.join(' ') || 'Hello from the daemon! This is a test injection.';

    console.log('🧪 Super Agent Chat Injection Test\n');

    // Step 1: Find window
    console.log('1. Finding Antigravity window...');
    const windowId = await injector.findAntigravityWindow();

    if (!windowId) {
        console.log('❌ No Antigravity window found. Make sure it\'s open.');
        process.exit(1);
    }

    console.log(`   ✅ Found window: ${windowId}\n`);

    // Step 2: Ask for confirmation
    console.log('2. About to inject message:');
    console.log(`   "${message}"\n`);
    console.log('   ⚠️  The message will be TYPED into the chat (not sent).');
    console.log('   Make sure the Antigravity chat input is visible.\n');

    // Wait 3 seconds
    console.log('   Injecting in 3 seconds...');
    await new Promise(r => setTimeout(r, 3000));

    // Step 3: Inject (without sending)
    console.log('\n3. Injecting message...');
    const result = await injector.injectMessage(message, {
        sendImmediately: false, // Don't auto-send, just type
        prefixSender: 'test'
    });

    if (result.success) {
        console.log('\n✅ SUCCESS! Check the Antigravity chat input box.');
        console.log('   The message should be typed there. Press Enter to send it.');
    } else {
        console.log(`\n❌ FAILED: ${result.error}`);
    }
}

main().catch(console.error);
