# Google Calendar Setup Guide for OpenClaw

To enable Google Calendar, we need to create an OAuth 2.0 Client in the Google Cloud Console.

---

## Step 1: Create a Google Cloud Project
1. Go to the [Google Cloud Console](https://console.cloud.google.com/).
2. Click **Select a project** → **New Project**.
3. Name it `OpenClaw-Agent` and click **Create**.

## Step 2: Enable Google Calendar API
1. In the sidebar, go to **APIs & Services** → **Library**.
2. Search for `Google Calendar API`.
3. Click on it and then click **Enable**.

## Step 3: Configure OAuth Consent Screen
1. Go to **APIs & Services** → **OAuth consent screen**.
2. Select **External** and click **Create**.
3. Fill in:
   - **App name**: `OpenClaw`
   - **User support email**: Your email
   - **Developer contact info**: Your email
4. Click **Save and Continue**.
5. No need to add Scopes or Test Users for now (you are the developer).

## Step 4: Create OAuth 2.0 Credentials
1. Go to **APIs & Services** → **Credentials**.
2. Click **+ Create Credentials** → **OAuth client ID**.
3. Select **Desktop app** as the Application type.
4. Name it `OpenClaw-Desktop`.
5. Click **Create**.
6. You will get a **Client ID** and **Client Secret**.

## Step 5: Update OpenClaw Config
Paste the credentials here or in `openclaw.json`:

```json
"google-calendar": {
  "clientId": "YOUR_CLIENT_ID",
  "clientSecret": "YOUR_CLIENT_SECRET"
}
```

---

### Need help?
If you're stuck, just tell me and I'll use my **browser subagent** to guide you through the screens!
