/**
 * Task Poller - Periodically checks for new tasks
 */

export class TaskPoller {
    constructor(brain, executor, escalator, interval) {
        this.brain = brain;
        this.executor = executor;
        this.escalator = escalator;
        this.interval = interval;
        this.timer = null;
    }

    start() {
        console.log('📋 Task poller started');
        this.poll(); // Initial poll
        this.timer = setInterval(() => this.poll(), this.interval);
    }

    stop() {
        if (this.timer) {
            clearInterval(this.timer);
            this.timer = null;
        }
        console.log('📋 Task poller stopped');
    }

    async poll() {
        try {
            const tasks = await this.brain.getTasks();
            const pendingTasks = tasks.queue.filter(t => t.status === 'pending' && t.assignedTo !== 'antigravity');

            for (const task of pendingTasks) {
                console.log(`⏳ Processing task: ${task.id} (${task.type})`);
                await this.brain.updateTask(task.id, { status: 'active' });

                try {
                    const result = await this.executor.execute(task);
                    await this.brain.completeTask(task.id, result);
                    console.log(`✅ Task completed: ${task.id}`);
                } catch (err) {
                    console.error(`❌ Task failed: ${task.id}`, err.message);

                    // Escalate if needed
                    if (task.priority === 'urgent' || task.priority === 'high') {
                        await this.escalator.escalate({
                            type: 'help_needed',
                            severity: 'warning',
                            from: 'qwen',
                            to: 'antigravity',
                            summary: `Task failed: ${task.description}`,
                            context: {
                                taskId: task.id,
                                error: err.message
                            }
                        });
                    }

                    await this.brain.updateTask(task.id, { status: 'failed', error: err.message });
                }
            }

            // Check for messages addressed to Qwen
            await this.checkMessages();

        } catch (err) {
            console.error('❌ Polling error:', err.message);
        }
    }

    async checkMessages() {
        const messages = await this.brain.getUnreadMessages('qwen');
        for (const msg of messages) {
            console.log(`📨 New message from ${msg.from}: ${msg.content}`);

            // Handle different message types
            if (msg.type === 'instruction') {
                // Antigravity gave us an instruction
                await this.executor.handleInstruction(msg);
            } else if (msg.type === 'delegation') {
                // New task delegated to us
                await this.brain.addTask({
                    type: msg.metadata?.taskType || 'execute',
                    description: msg.content,
                    createdBy: msg.from,
                    assignedTo: 'qwen',
                    priority: msg.metadata?.priority || 'normal',
                    context: msg.metadata
                });
            }

            // Mark as read (update messages.json)
            const messages = await this.brain.read('messages.json');
            const idx = messages.log.findIndex(m => m.id === msg.id);
            if (idx !== -1) {
                messages.log[idx].read = true;
                await this.brain.write('messages.json', messages);
            }
        }
    }
}
