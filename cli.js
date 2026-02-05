#!/usr/bin/env node
/**
 * Super Agent CLI - Helper commands for Antigravity integration
 * 
 * Usage:
 *   ./cli.js status         - Show system status
 *   ./cli.js escalations    - Show pending escalations
 *   ./cli.js messages       - Show unread messages for Antigravity
 *   ./cli.js delegate <msg> - Delegate a task to Qwen
 *   ./cli.js instruct <msg> - Send instruction to Qwen
 */

import { Brain } from './src/utils/brain.js';

const BRAIN_PATH = process.env.BRAIN_PATH || '/home/john/Super agaent/.brain';
const brain = new Brain(BRAIN_PATH);

async function showStatus() {
    const state = await brain.getState();
    console.log('\n📊 Super Agent Status\n');
    console.log(`Active Agent: ${state.activeAgent || 'none'}`);
    console.log(`System Status: ${state.systemStatus || 'unknown'}`);
    console.log(`Last Updated: ${state.lastUpdated || 'never'}`);
}

async function showEscalations() {
    const escalations = await brain.getPendingEscalations();
    console.log('\n🚨 Pending Escalations\n');

    if (escalations.length === 0) {
        console.log('No pending escalations.');
        return;
    }

    for (const esc of escalations) {
        console.log(`[${esc.severity.toUpperCase()}] ${esc.type}`);
        console.log(`  Summary: ${esc.summary}`);
        console.log(`  From: ${esc.from} → ${esc.to}`);
        console.log(`  Created: ${esc.createdAt}`);
        console.log('');
    }
}

async function showMessages() {
    const messages = await brain.getUnreadMessages('antigravity');
    console.log('\n📨 Unread Messages for Antigravity\n');

    if (messages.length === 0) {
        console.log('No unread messages.');
        return;
    }

    for (const msg of messages) {
        console.log(`[${msg.type}] from ${msg.from}`);
        console.log(`  ${msg.content}`);
        console.log(`  Time: ${msg.timestamp}`);
        console.log('');
    }
}

async function delegate(description) {
    const task = await brain.addTask({
        type: 'delegate',
        description,
        createdBy: 'antigravity',
        assignedTo: 'qwen',
        priority: 'normal'
    });
    console.log(`✅ Task delegated to Qwen: ${task.id}`);
}

async function instruct(content) {
    const msg = await brain.addMessage({
        type: 'instruction',
        from: 'antigravity',
        to: 'qwen',
        content
    });
    console.log(`✅ Instruction sent to Qwen: ${msg.id}`);
}

// Main
const [, , command, ...args] = process.argv;

switch (command) {
    case 'status':
        await showStatus();
        break;
    case 'escalations':
        await showEscalations();
        break;
    case 'messages':
        await showMessages();
        break;
    case 'delegate':
        await delegate(args.join(' '));
        break;
    case 'instruct':
        await instruct(args.join(' '));
        break;
    default:
        console.log('Super Agent CLI');
        console.log('');
        console.log('Commands:');
        console.log('  status       - Show system status');
        console.log('  escalations  - Show pending escalations');
        console.log('  messages     - Show unread messages');
        console.log('  delegate <msg> - Delegate task to Qwen');
        console.log('  instruct <msg> - Send instruction to Qwen');
}
