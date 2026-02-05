# OpenClaw (Qwen 2.5) - Technical Documentation

## Overview

**OpenClaw** is the codename for the local LLM component (Qwen 2.5) in the Super Agent System. It runs 24/7 as a background daemon, handling tasks, monitoring, and communication while Antigravity sessions are inactive.

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      OPENCLAW STACK                          │
├─────────────────────────────────────────────────────────────┤
│  Ollama Server (localhost:11434)                            │
│  └── qwen2.5:7b model (4.7GB, Q4_K_M quantization)          │
├─────────────────────────────────────────────────────────────┤
│  Super Agent Daemon (Node.js)                               │
│  ├── TaskPoller     - Monitors task queue                   │
│  ├── Executor       - Runs tasks via Ollama API             │
│  ├── Escalator      - Invokes Antigravity when needed       │
│  ├── TelegramBot    - Bidirectional messaging               │
│  └── ChatInjector   - Native Antigravity chat injection     │
├─────────────────────────────────────────────────────────────┤
│  Shared Brain (.brain/)                                     │
│  ├── state.json      - System status                        │
│  ├── tasks.json      - Task queue                           │
│  ├── messages.json   - Communication log                    │
│  └── escalations.json - Antigravity requests                │
└─────────────────────────────────────────────────────────────┘
```

---

## Key Files

| File | Purpose |
|------|---------|
| `src/daemon/index.js` | Main daemon entry point |
| `src/daemon/poller.js` | Task polling loop |
| `src/daemon/executor.js` | Task execution + Ollama integration |
| `src/daemon/escalator.js` | Escalation to Antigravity |
| `src/daemon/telegram-bot.js` | Telegram message handling |
| `src/utils/brain.js` | Shared state management |
| `src/utils/chat-injector.js` | xdotool-based chat injection |

---

## How It Works

### 1. Daemon Startup
```bash
npm run daemon
```
- Loads environment from `.env`
- Connects to Ollama at `localhost:11434`
- Starts Telegram bot polling
- Begins task queue monitoring

### 2. Message Flow (Telegram → Antigravity)
```
User sends Telegram message
        ↓
TelegramBot.handleUpdate() receives it
        ↓
Logs to .brain/messages.json
        ↓
ChatInjector.injectMessage() via xdotool
        ↓
Message appears in Antigravity chat! ✅
```

### 3. Message Flow (Antigravity → Telegram)
```
Antigravity runs: node telegram-reply.js "message"
        ↓
Telegram API sends message
        ↓
User sees reply in Telegram! ✅
```

### 4. Fallback to Qwen
If Antigravity window is not found:
```
ChatInjector fails → TelegramBot.handleWithQwen()
        ↓
Executor.askQwen() calls Ollama API
        ↓
Qwen responds via Telegram
```

---

## Ollama Integration

### API Endpoint
```
POST http://localhost:11434/api/generate
{
  "model": "qwen2.5:7b",
  "prompt": "...",
  "stream": false
}
```

### Model Details
- **Name**: qwen2.5:7b
- **Size**: 4.7GB
- **Quantization**: Q4_K_M
- **Parameters**: 7.6B

---

## Telegram Bot Configuration

| Variable | Value |
|----------|-------|
| `TELEGRAM_BOT_TOKEN` | `8002944233:AAE5-20T5glTCXbzOG8I0m78xaBae5RDJpQ` |
| `TELEGRAM_CHAT_ID` | `7861761585` |

### Commands
| Command | Handler |
|---------|---------|
| `/ai <prompt>` | Opens Antigravity session |
| `/inject <msg>` | Forces xdotool injection |
| `/status` | Shows system status |
| `/help` | Shows help |
| `<text>` | Injects to Antigravity or falls back to Qwen |

---

## Auto-Approval Setup

To enable automatic command execution, the following was added to Antigravity's allow-list:
```
node telegram-reply.js
```

This allows Antigravity to send Telegram messages without manual approval.

---

## Skills

| Skill | File | Purpose |
|-------|------|---------|
| File Watcher | `src/skills/file-watcher.js` | Monitors file changes |
| Git | `src/skills/git.js` | Git operations |
| Test Runner | `src/skills/test-runner.js` | Runs tests |

---

## Verification

### Check Daemon Status
```bash
ps aux | grep daemon
```

### Check Ollama Status
```bash
curl http://localhost:11434/api/tags
```

### Test Qwen Directly
```bash
curl http://localhost:11434/api/generate -d '{
  "model": "qwen2.5:7b",
  "prompt": "Hello!",
  "stream": false
}'
```
