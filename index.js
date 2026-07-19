import { Client, GatewayIntentBits, Events, ActivityType } from 'discord.js';
import 'dotenv/config';
import { NavidromeClient } from './navidrome.js';

// ─── Import commands ──────────────────────────────────────────────────────────
import { execute as playExecute } from './commands/play.js';
import { execute as searchExecute } from './commands/search.js';
import {
  pauseExecute, resumeExecute, skipExecute, stopExecute, shuffleExecute,
  loopExecute, volumeExecute, nowplayingExecute, queueExecute, clearExecute,
  playrandomExecute, playlistsExecute
} from './commands/controls.js';

// ─── Validate env ─────────────────────────────────────────────────────────────
const required = ['DISCORD_TOKEN', 'CLIENT_ID', 'NAVIDROME_URL', 'NAVIDROME_USER', 'NAVIDROME_PASS'];
for (const key of required) {
  if (!process.env[key]) {
    console.error(`❌ Missing required env var: ${key}`);
    process.exit(1);
  }
}

// ─── Init Navidrome client ────────────────────────────────────────────────────
const naviClient = new NavidromeClient(
  process.env.NAVIDROME_URL,
  process.env.NAVIDROME_USER,
  process.env.NAVIDROME_PASS
);

// ─── Command map ─────────────────────────────────────────────────────────────
const commandHandlers = {
  play:        (i) => playExecute(i, naviClient),
  search:      (i) => searchExecute(i, naviClient),
  pause:       (i) => pauseExecute(i),
  resume:      (i) => resumeExecute(i),
  skip:        (i) => skipExecute(i),
  stop:        (i) => stopExecute(i),
  shuffle:     (i) => shuffleExecute(i),
  loop:        (i) => loopExecute(i),
  volume:      (i) => volumeExecute(i),
  nowplaying:  (i) => nowplayingExecute(i, naviClient),
  queue:       (i) => queueExecute(i),
  clear:       (i) => clearExecute(i),
  playrandom:  (i) => playrandomExecute(i, naviClient),
  playlists:   (i) => playlistsExecute(i, naviClient),
};

// ─── Discord client ───────────────────────────────────────────────────────────
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildMessages,
  ],
});

client.once(Events.ClientReady, async (c) => {
  console.log(`✅ Logged in as ${c.user.tag}`);

  // Verify Navidrome connectivity
  try {
    await naviClient.ping();
    console.log(`✅ Connected to Navidrome at ${process.env.NAVIDROME_URL}`);
  } catch (err) {
    console.warn(`⚠️  Could not reach Navidrome: ${err.message}`);
  }

  c.user.setActivity(
    process.env.BOT_STATUS || 'Navidrome 🎵',
    { type: ActivityType.Listening }
  );
});

client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  const handler = commandHandlers[interaction.commandName];
  if (!handler) return;

  try {
    await handler(interaction);
  } catch (err) {
    console.error(`[Command Error: ${interaction.commandName}]`, err);
    const reply = { content: `❌ Something went wrong: ${err.message}`, ephemeral: true };
    if (interaction.deferred || interaction.replied) {
      interaction.editReply(reply).catch(() => {});
    } else {
      interaction.reply(reply).catch(() => {});
    }
  }
});

// ─── Boot ─────────────────────────────────────────────────────────────────────
client.login(process.env.DISCORD_TOKEN);
