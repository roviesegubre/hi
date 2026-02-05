# OpenClaw API & Skills Catalog

A catalog of available integrations for your Super Agent system.

---

## 📬 Messaging & Communication

| Skill | Status | API Key Needed | Notes |
|-------|--------|----------------|-------|
| **Telegram** | ✅ Configured | Bot Token | Already working |
| **Discord** | Available | Bot Token | Server/channel messaging |
| **Slack** | Available | OAuth Token | Workspace messaging |
| **WhatsApp** | Available | Business API | Requires Meta approval |
| **Signal** | Available | Signal CLI | Privacy-focused |
| **iMessage** | Available | macOS only | Apple ecosystem |
| **Google Chat** | Available | Service Account | Workspace integration |

---

## 💻 Developer Tools

| Skill | Status | API Key Needed | Notes |
|-------|--------|----------------|-------|
| **GitHub** | ✅ Configured | GITHUB_TOKEN in .env | Repos, PRs, Issues |
| **GitLab** | Available | Personal Token | Alternative to GitHub |
| **Linear** | Available | API Key | Issue tracking |
| **Jira** | Available | API Token | Enterprise projects |

---

## 📅 Productivity

| Skill | Status | API Key Needed | Notes |
|-------|--------|----------------|-------|
| **Notion** | ✅ Configured | Integration Token | Already working |
| **Google Calendar** | ✅ Configured | GOOGLE_CAL_CLIENT in .env | Event management |
| **Todoist** | Available | API Token | Task management |
| **Trello** | Available | API Key | Kanban boards |
| **Obsidian** | Available | Local plugin | Markdown notes |
| **Apple Reminders** | Available | macOS only | Native reminders |

---

## 🔍 Search & Research

| Skill | Status | API Key Needed | Notes |
|-------|--------|----------------|-------|
| **Web Search** | ✅ Configured | TAVILY_KEY in .env | Real-time search |
| **Perplexity** | Available | API Key | AI-powered search |
| **Brave Search** | Available | API Key | Privacy-focused |

---

## 📧 Email

| Skill | Status | API Key Needed | Notes |
|-------|--------|----------------|-------|
| **Gmail** | Available | OAuth | Send/receive emails |
| **Outlook** | Available | Microsoft Graph | Office 365 |

---

## 🏠 Smart Home & Media

| Skill | Status | API Key Needed | Notes |
|-------|--------|----------------|-------|
| **Home Assistant** | Available | Long-lived Token | Smart home control |
| **Philips Hue** | Available | Bridge API | Lighting |
| **Spotify** | Available | OAuth | Music control |
| **Sonos** | Available | Local API | Multi-room audio |

---

## 🎨 AI & Creative

| Skill | Status | API Key Needed | Notes |
|-------|--------|----------------|-------|
| **Replicate** | Available | API Token | Image/video generation |
| **DALL-E** | Available | OpenAI Key | Image generation |
| **ElevenLabs** | Available | API Key | Voice synthesis |

---

## 📊 Data & Automation

| Skill | Status | API Key Needed | Notes |
|-------|--------|----------------|-------|
| **Apify** | Available | API Token | Web scraping |
| **Airtable** | Available | API Key | Database/spreadsheet |
| **Zapier** | Available | Webhook | Automation triggers |

---

## 🔌 How to Add a Skill

Skills are added to `~/.openclaw/openclaw.json` under the `skills.entries` section:

```json
"skills": {
  "entries": {
    "github": {
      "token": "YOUR_GITHUB_TOKEN"
    },
    "google-calendar": {
      "clientId": "YOUR_CLIENT_ID",
      "clientSecret": "YOUR_CLIENT_SECRET"
    }
  }
}
```

---

## 📋 Recommended Setup Order

1. **GitHub** - For code management (you use it)
2. **Google Calendar** - For scheduling
3. **Web Search** - For real-time research
4. **Gmail** (optional) - For email automation
