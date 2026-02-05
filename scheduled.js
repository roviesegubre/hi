/**
 * Scheduled Tasks for Super Agent
 * Run via cron or systemd timer
 */

import { Brain } from './src/utils/brain.js';
import { TelegramNotifier } from './src/daemon/telegram.js';
import { config } from 'dotenv';
import { exec } from 'child_process';
import { promisify } from 'util';

config();

const execAsync = promisify(exec);
const BRAIN_PATH = process.env.BRAIN_PATH || '/home/john/Super agaent/.brain';
const brain = new Brain(BRAIN_PATH);
const telegram = new TelegramNotifier();

// Health Check
async function healthCheck() {
    console.log('🏥 Running health check...');

    const checks = [];

    // Check OpenClaw Gateway
    try {
        const response = await fetch('http://127.0.0.1:18789/health');
        if (response.ok) {
            checks.push('✅ OpenClaw Gateway: Running');
        } else {
            checks.push('⚠️ OpenClaw Gateway: Unhealthy');
        }
    } catch {
        checks.push('❌ OpenClaw Gateway: Offline');
    }

    // Check disk space
    try {
        const { stdout } = await execAsync("df -h / | tail -1 | awk '{print $5}'");
        const usage = parseInt(stdout.trim().replace('%', ''));
        if (usage < 80) {
            checks.push(`✅ Disk: ${usage}% used`);
        } else if (usage < 90) {
            checks.push(`⚠️ Disk: ${usage}% used (warning)`);
        } else {
            checks.push(`❌ Disk: ${usage}% used (critical)`);
        }
    } catch {
        checks.push('❌ Disk: Check failed');
    }

    // Check daemon state
    const state = await brain.getState();
    if (state.systemStatus === 'running') {
        checks.push('✅ Daemon: Running');
    } else {
        checks.push(`⚠️ Daemon: ${state.systemStatus || 'unknown'}`);
    }

    const report = `🏥 *Health Check Report*\n\n${checks.join('\n')}`;
    console.log(report);

    // Only send Telegram if there are issues
    if (checks.some(c => c.includes('❌') || c.includes('⚠️'))) {
        await telegram.send(report);
    }

    return checks;
}

// Daily Backup
async function backup() {
    console.log('💾 Running backup...');

    const backupDir = '/home/john/Super agaent/backups';
    const date = new Date().toISOString().split('T')[0];
    const backupPath = `${backupDir}/brain-${date}.tar.gz`;

    try {
        await execAsync(`mkdir -p ${backupDir}`);
        await execAsync(`tar -czf ${backupPath} -C "/home/john/Super agaent" .brain`);

        // Keep only last 7 backups
        await execAsync(`ls -t ${backupDir}/*.tar.gz | tail -n +8 | xargs rm -f 2>/dev/null || true`);

        console.log(`✅ Backup saved to ${backupPath}`);
        return { success: true, path: backupPath };
    } catch (err) {
        console.error('❌ Backup failed:', err.message);
        await telegram.send(`❌ *Backup Failed*\n\n${err.message}`);
        return { success: false, error: err.message };
    }
}

// Weekly Summary
async function weeklySummary() {
    console.log('📊 Generating weekly summary...');

    const tasks = await brain.getTasks();
    const messages = await brain.read('messages.json');
    const escalations = await brain.read('escalations.json');

    const summary = `📊 *Weekly Summary*

**Tasks**
- Completed: ${tasks.completed.length}
- Pending: ${tasks.queue.length}

**Communication**
- Total messages: ${messages.log.length}
- Pending escalations: ${escalations.pending.length}
- Resolved escalations: ${escalations.resolved.length}

_Generated on ${new Date().toLocaleDateString()}_`;

    console.log(summary);
    await telegram.send(summary);

    return summary;
}

// Main
const [, , task] = process.argv;

switch (task) {
    case 'health':
        await healthCheck();
        break;
    case 'backup':
        await backup();
        break;
    case 'summary':
        await weeklySummary();
        break;
    default:
        console.log('Scheduled Tasks');
        console.log('  health  - Run health check');
        console.log('  backup  - Run backup');
        console.log('  summary - Generate weekly summary');
}
