/**
 * Chat Injector v2 - Alternative approach for Wayland/XWayland
 * Uses direct xdotool type without window focusing (assumes user has window focused)
 */

import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

export class ChatInjector {
    constructor(brain) {
        this.brain = brain;
        this.antigravityWindowId = null;
    }

    /**
     * Find the Antigravity/Code window
     */
    async findAntigravityWindow() {
        try {
            const { stdout } = await execAsync(
                `xdotool search --name "Antigravity" 2>/dev/null || xdotool search --name "Visual Studio Code" 2>/dev/null || xdotool search --class "Code" 2>/dev/null`
            );

            const windowIds = stdout.trim().split('\n').filter(id => id);
            if (windowIds.length > 0) {
                this.antigravityWindowId = windowIds[0];
                console.log(`🪟 Found Antigravity window: ${this.antigravityWindowId}`);
                return this.antigravityWindowId;
            }

            console.warn('⚠️ No Antigravity window found');
            return null;
        } catch (err) {
            console.error('Error finding window:', err.message);
            return null;
        }
    }

    /**
     * Inject a message - multiple methods with fallbacks
     */
    async injectMessage(message, options = {}) {
        const { sendImmediately = true, prefixSender = 'user' } = options;

        const formattedMessage = prefixSender
            ? `[${prefixSender} via Telegram]: ${message}`
            : message;

        // Try multiple methods
        const methods = [
            () => this.methodXdotoolType(formattedMessage, sendImmediately),
            () => this.methodWlCopy(formattedMessage, sendImmediately),
            () => this.methodXclipPaste(formattedMessage, sendImmediately)
        ];

        for (const method of methods) {
            try {
                const result = await method();
                if (result.success) {
                    await this.logTooBrain(message, prefixSender);
                    return result;
                }
            } catch (err) {
                console.log(`Method failed: ${err.message}`);
            }
        }

        return { success: false, error: 'All injection methods failed' };
    }

    /**
     * Method 1: Direct xdotool type (works if window is focused)
     */
    async methodXdotoolType(message, sendImmediately) {
        console.log('Trying: xdotool type...');

        // Escape special characters for shell
        const escaped = message.replace(/'/g, "'\\''");

        await execAsync(`xdotool type --delay 10 '${escaped}'`);

        if (sendImmediately) {
            await this.sleep(100);
            await execAsync('xdotool key Return');
        }

        return { success: true, method: 'xdotool type' };
    }

    /**
     * Method 2: wl-copy for Wayland clipboard + ctrl+v
     */
    async methodWlCopy(message, sendImmediately) {
        console.log('Trying: wl-copy...');

        await execAsync(`echo "${message.replace(/"/g, '\\"')}" | wl-copy`);
        await this.sleep(100);
        await execAsync('xdotool key ctrl+v');

        if (sendImmediately) {
            await this.sleep(100);
            await execAsync('xdotool key Return');
        }

        return { success: true, method: 'wl-copy' };
    }

    /**
     * Method 3: xclip + xdotool key
     */
    async methodXclipPaste(message, sendImmediately) {
        console.log('Trying: xclip + paste...');

        await execAsync(`echo "${message.replace(/"/g, '\\"')}" | xclip -selection clipboard`);
        await this.sleep(200);
        await execAsync('xdotool key ctrl+v');

        if (sendImmediately) {
            await this.sleep(100);
            await execAsync('xdotool key Return');
        }

        return { success: true, method: 'xclip' };
    }

    async logTooBrain(message, sender) {
        if (this.brain) {
            await this.brain.addMessage({
                type: 'injected',
                from: sender,
                to: 'antigravity',
                content: message,
                metadata: { method: 'xdotool' }
            });
        }
    }

    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    async test() {
        console.log('🧪 Testing chat injection...');
        return this.injectMessage('Test message from Super Agent', {
            prefixSender: 'system',
            sendImmediately: false
        });
    }
}
