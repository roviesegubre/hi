# Super Agent System

A hybrid AI system combining **Antigravity** (powerful, session-based) and **Qwen 2.5** (local, 24/7) for seamless collaboration.

## Quick Start

### 1. Configure Environment
Edit `.env` with your Telegram credentials (optional but recommended):
```bash
nano .env
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Start Daemon (Development)
```bash
npm run daemon:dev
```

### 4. Install as System Service (Production)
```bash
sudo cp super-agent.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable super-agent
sudo systemctl start super-agent
```

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    SUPER AGENT SYSTEM                        │
├─────────────────────────┬───────────────────────────────────┤
│   ANTIGRAVITY (You)     │         QWEN 2.5 (Daemon)         │
├─────────────────────────┼───────────────────────────────────┤
│  Complex reasoning      │  Runs 24/7                         │
│  Multi-step tasks       │  Task polling & monitoring         │
│  Code generation        │  Simple execution                  │
│  Reviews & decisions    │  Escalates when needed            │
└─────────────────────────┴───────────────────────────────────┘
                              ▲
                              │ Shared Brain (.brain/)
                              ▼
```

## Collaboration Types

- **Delegation**: One agent assigns work to another
- **Consultation**: Request input without transferring ownership
- **Handoff**: Transfer active work mid-task
- **Sync**: Periodic status updates
- **Review**: Quality check before proceeding

See [.brain/PROTOCOL.md](.brain/PROTOCOL.md) for details.

## Files

| Path | Purpose |
|------|---------|
| `src/daemon/` | Qwen daemon code |
| `.brain/` | Shared state files |
| `.env` | Configuration |
| `logs/` | Daemon logs |
