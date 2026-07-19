# 🎵 NaviBot — Discord Bot for Navidrome

Play your entire Navidrome music library directly in Discord voice channels.

---

## Features

| Command | Description |
|---|---|
| `/play <query>` | Search and instantly play a song |
| `/search <query>` | Search and pick from a dropdown |
| `/pause` | Pause playback |
| `/resume` | Resume playback |
| `/skip` | Skip to the next song |
| `/stop` | Stop and clear everything |
| `/queue` | Show the current queue |
| `/shuffle` | Shuffle the queue |
| `/loop` | Toggle loop mode for current song |
| `/volume <0-100>` | Set the volume |
| `/nowplaying` | Show current song info + cover art |
| `/clear` | Clear the queue (keeps current song) |
| `/playrandom [count]` | Add random songs from your library |
| `/playlists` | Browse and play your Navidrome playlists |

---

## Setup

### 1. Prerequisites

- **Node.js 18+** — [nodejs.org](https://nodejs.org)
- **FFmpeg** — `sudo apt install ffmpeg` (Linux) or `brew install ffmpeg` (Mac)
- A running **Navidrome** instance
- A **Discord Bot** from the [Developer Portal](https://discord.com/developers/applications)

### 2. Clone & Install

```bash
git clone <your-repo>
cd navidrome-discord-bot
npm install
```

### 3. Configure `.env`

```bash
cp .env.example .env
```

Edit `.env`:

```env
DISCORD_TOKEN=your_bot_token
CLIENT_ID=your_application_client_id
NAVIDROME_URL=http://your-navidrome:4533
NAVIDROME_USER=admin
NAVIDROME_PASS=yourpassword
```

### 4. Discord Bot Setup

In the [Developer Portal](https://discord.com/developers/applications):

1. Create a new Application
2. Go to **Bot** → Create a bot → Copy the token → paste into `DISCORD_TOKEN`
3. Copy the **Application ID** → paste into `CLIENT_ID`
4. Under **Bot** → enable **Server Members Intent** and **Message Content Intent**
5. Under **OAuth2 → URL Generator**:
   - Scopes: `bot`, `applications.commands`
   - Bot Permissions: `Connect`, `Speak`, `Send Messages`, `Embed Links`
6. Use the generated URL to invite the bot to your server

### 5. Register Slash Commands

```bash
npm run deploy
```

This only needs to be done once (or when you add new commands).

### 6. Start the Bot

```bash
npm start
```

---

## Project Structure

```
src/
├── index.js          # Bot entry point, command routing
├── navidrome.js      # Navidrome/Subsonic API client
├── player.js         # Audio queue & playback manager
├── deploy-commands.js # One-time slash command registration
└── commands/
    ├── play.js       # /play
    ├── search.js     # /search (with dropdown picker)
    └── controls.js   # All other commands
```

---

## Running 24/7

### PM2 (recommended)
```bash
npm install -g pm2
pm2 start src/index.js --name navibot
pm2 save
pm2 startup
```

### Docker
```dockerfile
FROM node:20-slim
RUN apt-get update && apt-get install -y ffmpeg python3 build-essential
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
CMD ["node", "src/index.js"]
```

---

## Troubleshooting

**Bot joins but no audio plays**
- Make sure FFmpeg is installed: `ffmpeg -version`
- Check your Navidrome URL is reachable from where the bot runs

**"Missing permissions" errors**
- Re-invite the bot with the correct OAuth2 scopes (Connect + Speak)

**Commands not showing up**
- Run `npm run deploy` again
- Global commands can take up to 1 hour to propagate

**Audio cuts out**
- This can happen with bad network. Consider running the bot on the same server as Navidrome.
