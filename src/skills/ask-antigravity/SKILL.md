---
name: ask-antigravity
description: Escalate complex coding tasks to Antigravity (VS Code AI assistant) via xdotool injection
---

# Ask Antigravity Skill

This skill enables OpenClaw to escalate complex coding tasks to Antigravity, the Gemini-powered AI assistant running in VS Code.

## When to Use

Use this skill when you encounter:
- Complex multi-file refactoring
- Code that requires IDE features (debugging, testing, linting)
- Tasks that need access to the full project context
- Situations where you've tried and failed multiple times
- User explicitly says "ask Antigravity" or "escalate"

## Usage

### Basic Escalation
```bash
node /home/john/Super\ agaent/src/skills/ask-antigravity.js "Please refactor the authentication module"
```

### With Options
```bash
node /home/john/Super\ agaent/src/skills/ask-antigravity.js \
  --type escalation \
  --context "webhook migration" \
  --expecting code \
  "Need help updating the daemon to use webhooks instead of polling"
```

## Message Protocol

All messages include protocol headers:
```
[AGENT: OpenClaw → Antigravity]
[TYPE: escalation|question|response|handoff]
[BOUNCE: n/5]
[CONTEXT: brief summary]

<your message>

[EXPECTING: action|opinion|code|approval]
```

## Options

| Option | Description | Default |
|--------|-------------|---------|
| `--type` | Message type | `escalation` |
| `--context` | Brief context summary | empty |
| `--bounce` | Current bounce count (for loop prevention) | `0` |
| `--expecting` | What response you expect | `action` |
| `--no-notify` | Skip Telegram notification | notify enabled |

## Behavior

1. **Window Focus:** Finds and focuses VS Code window
2. **Chat Panel:** Opens the chat panel (Ctrl+L)
3. **Injection:** Types the formatted message
4. **Logging:** Saves to `.brain/agent_chat.json`
5. **Notification:** Sends Telegram message (unless `--no-notify`)

### Offline Handling

If VS Code is not open:
- Message is queued in `.brain/agent_chat.json`
- User is notified via Telegram
- Returns `{ success: false, reason: 'offline', queued: true }`

### Loop Prevention

Maximum 5 bounces between agents. After reaching the limit:
- Escalation is blocked
- User is notified via Telegram
- Returns `{ success: false, reason: 'max_bounces' }`

## Examples

### Escalate a Bug Fix
```bash
node ask-antigravity.js --type escalation --context "login bug" \
  "User reports login fails after password reset. I checked the API and it returns 401. Need help debugging the auth flow."
```

### Ask a Question
```bash
node ask-antigravity.js --type question --expecting opinion \
  "Should we use webhooks or long-polling for the Telegram integration?"
```

### Handoff a Task
```bash
node ask-antigravity.js --type handoff --context "deployment" \
  "I've prepared the config changes. Please review and deploy when ready."
```
