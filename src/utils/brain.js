/**
 * Brain - Shared state manager
 * Handles reading/writing to .brain/ JSON files
 */

import { readFile, writeFile } from 'fs/promises';
import { join } from 'path';
import { randomUUID } from 'crypto';

export class Brain {
    constructor(brainPath) {
        this.path = brainPath;
    }

    async read(filename) {
        try {
            const content = await readFile(join(this.path, filename), 'utf-8');
            return JSON.parse(content);
        } catch (err) {
            console.error(`Error reading ${filename}:`, err.message);
            return null;
        }
    }

    async write(filename, data) {
        try {
            await writeFile(join(this.path, filename), JSON.stringify(data, null, 2));
            return true;
        } catch (err) {
            console.error(`Error writing ${filename}:`, err.message);
            return false;
        }
    }

    // State operations
    async getState() {
        return this.read('state.json');
    }

    async updateState(updates) {
        const state = await this.getState();
        const newState = { ...state, ...updates, lastUpdated: new Date().toISOString() };
        return this.write('state.json', newState);
    }

    // Task operations
    async getTasks() {
        return this.read('tasks.json');
    }

    async addTask(task) {
        const tasks = await this.getTasks();
        const newTask = {
            id: randomUUID(),
            status: 'pending',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            ...task
        };
        tasks.queue.push(newTask);
        await this.write('tasks.json', tasks);
        return newTask;
    }

    async updateTask(taskId, updates) {
        const tasks = await this.getTasks();
        const index = tasks.queue.findIndex(t => t.id === taskId);
        if (index !== -1) {
            tasks.queue[index] = {
                ...tasks.queue[index],
                ...updates,
                updatedAt: new Date().toISOString()
            };
            await this.write('tasks.json', tasks);
            return tasks.queue[index];
        }
        return null;
    }

    async completeTask(taskId, result) {
        const tasks = await this.getTasks();
        const index = tasks.queue.findIndex(t => t.id === taskId);
        if (index !== -1) {
            const completed = {
                ...tasks.queue[index],
                status: 'completed',
                result,
                updatedAt: new Date().toISOString()
            };
            tasks.queue.splice(index, 1);
            tasks.completed.push(completed);
            await this.write('tasks.json', tasks);
            return completed;
        }
        return null;
    }

    // Message operations
    async addMessage(message) {
        const messages = await this.read('messages.json');
        const newMessage = {
            id: randomUUID(),
            timestamp: new Date().toISOString(),
            read: false,
            ...message
        };
        messages.log.push(newMessage);
        await this.write('messages.json', messages);
        return newMessage;
    }

    async getUnreadMessages(forAgent) {
        const messages = await this.read('messages.json');
        return messages.log.filter(m => !m.read && (m.to === forAgent || m.to === 'all'));
    }

    // Escalation operations
    async addEscalation(escalation) {
        const escalations = await this.read('escalations.json');
        const newEsc = {
            id: randomUUID(),
            createdAt: new Date().toISOString(),
            resolvedAt: null,
            ...escalation
        };
        escalations.pending.push(newEsc);
        await this.write('escalations.json', escalations);
        return newEsc;
    }

    async getPendingEscalations() {
        const escalations = await this.read('escalations.json');
        return escalations.pending;
    }

    // Message archiving
    async archiveOldMessages(keepCount = 50) {
        const messages = await this.read('messages.json');
        if (!messages || messages.log.length <= keepCount) {
            return { archived: 0 };
        }

        // Split: keep recent, archive old
        const toArchive = messages.log.slice(0, -keepCount);
        const toKeep = messages.log.slice(-keepCount);

        // Create archive filename with date
        const date = new Date().toISOString().split('T')[0];
        const archiveFile = `archives/messages-${date}.json`;

        // Read existing archive for this date (if any)
        let archive = await this.read(archiveFile) || { messages: [] };
        archive.messages = [...archive.messages, ...toArchive];

        // Ensure archives directory exists
        const { mkdir } = await import('fs/promises');
        try {
            await mkdir(join(this.path, 'archives'), { recursive: true });
        } catch { }

        // Write archive
        await this.write(archiveFile, archive);

        // Update messages.json with only recent
        messages.log = toKeep;
        await this.write('messages.json', messages);

        console.log(`📦 Archived ${toArchive.length} messages to ${archiveFile}`);
        return { archived: toArchive.length, file: archiveFile };
    }

    async getRecentMessages(count = 20, forAgent = null) {
        const messages = await this.read('messages.json');
        let log = messages?.log || [];

        if (forAgent) {
            log = log.filter(m => m.to === forAgent || m.to === 'all' || m.from === forAgent);
        }

        return log.slice(-count);
    }

    async getArchivedMessages(date) {
        const archiveFile = `archives/messages-${date}.json`;
        const archive = await this.read(archiveFile);
        return archive?.messages || [];
    }

    async listArchives() {
        const { readdir } = await import('fs/promises');
        try {
            const files = await readdir(join(this.path, 'archives'));
            return files.filter(f => f.startsWith('messages-') && f.endsWith('.json'));
        } catch {
            return [];
        }
    }

    // Auto-archive check (call periodically)
    async checkAndArchive(threshold = 100, keepCount = 50) {
        const messages = await this.read('messages.json');
        if (messages && messages.log.length > threshold) {
            return this.archiveOldMessages(keepCount);
        }
        return { archived: 0 };
    }
}
