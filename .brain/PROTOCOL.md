# Super Agent Collaboration Protocol

## Agents

| Agent | Role | Availability |
|-------|------|--------------|
| **Antigravity** | Complex reasoning, code generation, planning | Session-based |
| **Qwen** | Monitoring, simple tasks, 24/7 availability | Always-on daemon |

## Collaboration Types

### 1. Delegation
One agent assigns work to another.
```json
{
  "type": "delegate",
  "from": "antigravity",
  "to": "qwen",
  "task": { "type": "monitor", "command": "npm install" }
}
```

### 2. Consultation
Request input/advice without transferring ownership.
```json
{
  "type": "consultation",
  "from": "qwen",
  "to": "antigravity",
  "question": "Should I retry with --force flag?"
}
```

### 3. Handoff
Transfer active work mid-task.
```json
{
  "type": "handoff",
  "from": "antigravity",
  "to": "qwen",
  "taskId": "abc123",
  "state": { "progress": 50, "nextStep": "run tests" }
}
```

### 4. Sync
Periodic status update (even when things are going well).
```json
{
  "type": "sync",
  "from": "qwen",
  "status": "all_good",
  "summary": "3 tasks completed, 0 pending"
}
```

### 5. Review Request
Ask for quality check before proceeding.
```json
{
  "type": "review_request",
  "from": "qwen",
  "to": "antigravity",
  "subject": "Generated test file",
  "files": ["/path/to/file.test.js"]
}
```

## Escalation Flow

```
Qwen encounters issue
        ↓
Attempt self-resolution (up to 3 retries)
        ↓
If failed → Write to escalations.json
        ↓
Send Telegram notification
        ↓
Optionally: antigravity chat "Escalation: ..."
```

## File Locations

All shared data lives in `/home/john/Super agaent/.brain/`:
- `state.json` - System state
- `tasks.json` - Task queue
- `escalations.json` - Help requests
- `messages.json` - Communication log
- `memory.json` - Long-term context
