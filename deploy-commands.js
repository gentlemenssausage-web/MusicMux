/**
 * Run this once to register slash commands with Discord:
 *   node src/deploy-commands.js
 */
import { REST, Routes } from 'discord.js';
import 'dotenv/config';

import { data as playData } from './commands/play.js';
import { data as searchData } from './commands/search.js';
import {
  pauseData, resumeData, skipData, stopData, shuffleData,
  loopData, volumeData, nowplayingData, queueData, clearData,
  playrandomData, playlistsData
} from './commands/controls.js';

const commands = [
  playData,
  searchData,
  pauseData,
  resumeData,
  skipData,
  stopData,
  shuffleData,
  loopData,
  volumeData,
  nowplayingData,
  queueData,
  clearData,
  playrandomData,
  playlistsData,
].map(c => c.toJSON());

const rest = new REST().setToken(process.env.DISCORD_TOKEN);

(async () => {
  try {
    console.log(`Registering ${commands.length} slash commands...`);
    await rest.put(
      Routes.applicationCommands(process.env.CLIENT_ID),
      { body: commands }
    );
    console.log('✅ Commands registered globally! (May take up to 1hr to show in Discord)');
    console.log('Commands registered:');
    commands.forEach(c => console.log(`  /${c.name} — ${c.description}`));
  } catch (err) {
    console.error('❌ Failed to register commands:', err);
    process.exit(1);
  }
})();
