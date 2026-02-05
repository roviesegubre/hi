/**
 * Escalator - Handles escalation to Antigravity
 * Uses AgentCommunicator for layered communication
 */

import { exec } from 'child_process';
import { promisify } from 'util';
import { AgentCommunicator } from '../utils/agent-communicator.js';

const execAsync = promisify(exec);

export class Escalator {
    constructor(brain, telegram) {
        this.brain = brain;
        this.telegram = telegram;
        this.communicator = new AgentCommunicator(brain, telegram);
    }

    async escalate(escalation) {
        console.log(`🚨 Escalating: ${escalation.summary}`);

        // Save to escalations.json
        const saved = await this.brain.addEscalation(escalation);

        // Send Telegram notification
        await this.telegram.send(`🚨 *Escalation*\n\nType: ${escalation.type}\nSeverity: ${escalation.severity}\n\n${escalation.summary}\n\n_Needs Antigravity's attention_`);

        // Optionally invoke Antigravity directly
        if (escalation.severity === 'critical') {
            await this.invokeAntigravity(escalation);
        }

        return saved;
    }

    async invokeAntigravity(escalation) {
        console.log('🔥 Critical escalation - invoking Antigravity directly');

        // Get recent messages for context
        const recentMessages = await this.brain.getRecentMessages(10);
        const recentContext = recentMessages.map(m => `[${m.from}]: ${m.content}`).join('\n');

        const prompt = `CRITICAL ESCALATION from Qwen:

Type: ${escalation.type}
Summary: ${escalation.summary}

Context:
${JSON.stringify(escalation.context, null, 2)}

Recent conversation:
${recentContext}

Please review and help resolve this issue.`;

        try {
            // Use --reuse-window for unified session experience
            await execAsync(`antigravity chat --reuse-window "${prompt.replace(/"/g, '\\"')}" --add-file "/home/john/Super agaent/.brain/escalations.json"`);

            await this.brain.addMessage({
                type: 'status',
                from: 'qwen',
                to: 'antigravity',
                content: 'Antigravity session invoked for critical escalation',
                metadata: { escalationId: escalation.id }
            });
        } catch (err) {
            console.error('Failed to invoke Antigravity:', err.message);
            // Fallback: send detailed Telegram message
            await this.telegram.send(`⚠️ Could not auto-invoke Antigravity. Please open manually.\n\n${prompt}`);
        }
    }

    async requestConsultation(question, context = {}) {
        console.log(`💬 Requesting consultation: ${question}`);

        // Use AgentCommunicator for layered communication
        // This will: 1) Log to agent_chat.json, 2) Try injection, 3) Alert if urgent
        await this.communicator.sendToAntigravity(
            `[Consultation Request]\n\n${question}\n\nContext: ${JSON.stringify(context, null, 2)}`,
            { priority: 'normal', tryInject: true }
        );

        // Also create an escalation record for tracking
        const escalation = await this.escalate({
            type: 'consultation',
            severity: 'info',
            from: 'qwen',
            to: 'antigravity',
            summary: question,
            context
        });

        return escalation;
    }

    async requestReview(subject, files, context = {}) {
        console.log(`👀 Requesting review: ${subject}`);

        return this.escalate({
            type: 'review_request',
            severity: 'info',
            from: 'qwen',
            to: 'antigravity',
            summary: `Review requested: ${subject}`,
            context: { files, ...context }
        });
    }

    async initiateHandoff(taskId, state, reason) {
        console.log(`🔄 Initiating handoff for task ${taskId}`);

        const escalation = await this.escalate({
            type: 'handoff',
            severity: 'warning',
            from: 'qwen',
            to: 'antigravity',
            summary: reason,
            context: { taskId, state }
        });

        // Update task status
        await this.brain.updateTask(taskId, { status: 'paused', handoffReason: reason });

        return escalation;
    }
}
