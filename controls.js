/**
 * All simple playback control commands:
 * /pause, /resume, /skip, /stop, /shuffle, /loop, /volume, /nowplaying, /queue, /clear
 */
import { SlashCommandBuilder, EmbedBuilder } from 'discord.js';
import { queues, formatDuration } from '../player.js';

function getQueue(interaction) {
  return queues.get(interaction.guildId) || null;
}

// ─── /pause ──────────────────────────────────────────────────────────────────
export const pauseData = new SlashCommandBuilder()
  .setName('pause')
  .setDescription('Pause the current song');

export async function pauseExecute(interaction) {
  const queue = getQueue(interaction);
  if (!queue || !queue.currentSong) return interaction.reply('❌ Nothing is playing!');
  queue.pause();
  return interaction.reply('⏸ Paused!');
}

// ─── /resume ─────────────────────────────────────────────────────────────────
export const resumeData = new SlashCommandBuilder()
  .setName('resume')
  .setDescription('Resume the paused song');

export async function resumeExecute(interaction) {
  const queue = getQueue(interaction);
  if (!queue || !queue.isPaused()) return interaction.reply('❌ Nothing is paused!');
  queue.resume();
  return interaction.reply('▶️ Resumed!');
}

// ─── /skip ───────────────────────────────────────────────────────────────────
export const skipData = new SlashCommandBuilder()
  .setName('skip')
  .setDescription('Skip the current song');

export async function skipExecute(interaction) {
  const queue = getQueue(interaction);
  if (!queue || !queue.currentSong) return interaction.reply('❌ Nothing is playing!');
  const skipped = queue.currentSong.title;
  queue.skip();
  return interaction.reply(`⏭ Skipped **${skipped}**`);
}

// ─── /stop ───────────────────────────────────────────────────────────────────
export const stopData = new SlashCommandBuilder()
  .setName('stop')
  .setDescription('Stop playback and clear the queue');

export async function stopExecute(interaction) {
  const queue = getQueue(interaction);
  if (!queue) return interaction.reply('❌ Nothing is playing!');
  queue.stop();
  queue.destroy();
  queues.delete(interaction.guildId);
  return interaction.reply('⏹ Stopped and cleared the queue. Bye! 👋');
}

// ─── /shuffle ────────────────────────────────────────────────────────────────
export const shuffleData = new SlashCommandBuilder()
  .setName('shuffle')
  .setDescription('Shuffle the current queue');

export async function shuffleExecute(interaction) {
  const queue = getQueue(interaction);
  if (!queue || queue.queue.length < 2) return interaction.reply('❌ Not enough songs in queue to shuffle!');
  queue.shuffle();
  return interaction.reply(`🔀 Shuffled ${queue.queue.length} songs!`);
}

// ─── /loop ───────────────────────────────────────────────────────────────────
export const loopData = new SlashCommandBuilder()
  .setName('loop')
  .setDescription('Toggle loop mode for the current song');

export async function loopExecute(interaction) {
  const queue = getQueue(interaction);
  if (!queue) return interaction.reply('❌ Nothing is playing!');
  const looping = queue.toggleLoop();
  return interaction.reply(looping ? '🔁 Loop enabled!' : '➡️ Loop disabled!');
}

// ─── /volume ─────────────────────────────────────────────────────────────────
export const volumeData = new SlashCommandBuilder()
  .setName('volume')
  .setDescription('Set the playback volume (0-100)')
  .addIntegerOption(opt =>
    opt.setName('level')
      .setDescription('Volume level (0-100)')
      .setMinValue(0)
      .setMaxValue(100)
      .setRequired(true)
  );

export async function volumeExecute(interaction) {
  const queue = getQueue(interaction);
  if (!queue) return interaction.reply('❌ Nothing is playing!');
  const level = interaction.options.getInteger('level');
  queue.setVolume(level);
  const bar = '█'.repeat(Math.round(level / 10)) + '░'.repeat(10 - Math.round(level / 10));
  return interaction.reply(`🔊 Volume: [${bar}] ${level}%`);
}

// ─── /nowplaying ─────────────────────────────────────────────────────────────
export const nowplayingData = new SlashCommandBuilder()
  .setName('nowplaying')
  .setDescription('Show the currently playing song');

export async function nowplayingExecute(interaction, naviClient) {
  const queue = getQueue(interaction);
  if (!queue || !queue.currentSong) return interaction.reply('❌ Nothing is playing right now!');
  const embed = queue.buildNowPlayingEmbed(queue.currentSong, true);
  return interaction.reply({ embeds: [embed] });
}

// ─── /queue ──────────────────────────────────────────────────────────────────
export const queueData = new SlashCommandBuilder()
  .setName('queue')
  .setDescription('Show the current song queue');

export async function queueExecute(interaction) {
  const queue = getQueue(interaction);
  if (!queue || (!queue.currentSong && queue.queue.length === 0)) {
    return interaction.reply('❌ The queue is empty!');
  }

  const lines = [];
  if (queue.currentSong) {
    lines.push(`▶️ **Now:** ${queue.currentSong.title} — *${queue.currentSong.artist}* [${formatDuration(queue.currentSong.duration)}]`);
  }

  const upNext = queue.queue.slice(0, 15);
  upNext.forEach((s, i) => {
    lines.push(`**${i + 1}.** ${s.title} — *${s.artist}* [${formatDuration(s.duration)}]`);
  });

  if (queue.queue.length > 15) {
    lines.push(`*...and ${queue.queue.length - 15} more*`);
  }

  const embed = new EmbedBuilder()
    .setColor(0x5865F2)
    .setTitle('📋 Queue')
    .setDescription(lines.join('\n') || 'Empty')
    .setFooter({ text: `${queue.queue.length} song(s) in queue • Loop: ${queue.isLooping ? 'On' : 'Off'}` });

  return interaction.reply({ embeds: [embed] });
}

// ─── /clear ──────────────────────────────────────────────────────────────────
export const clearData = new SlashCommandBuilder()
  .setName('clear')
  .setDescription('Clear the queue (keeps current song playing)');

export async function clearExecute(interaction) {
  const queue = getQueue(interaction);
  if (!queue) return interaction.reply('❌ Nothing is playing!');
  const count = queue.queue.length;
  queue.queue = [];
  return interaction.reply(`🗑 Cleared ${count} song(s) from the queue!`);
}

// ─── /playrandom ─────────────────────────────────────────────────────────────
export const playrandomData = new SlashCommandBuilder()
  .setName('playrandom')
  .setDescription('Add random songs from your Navidrome library')
  .addIntegerOption(opt =>
    opt.setName('count')
      .setDescription('How many random songs to add (default: 10)')
      .setMinValue(1)
      .setMaxValue(50)
  );

export async function playrandomExecute(interaction, naviClient) {
  await interaction.deferReply();

  const voiceChannel = interaction.member.voice.channel;
  if (!voiceChannel) return interaction.editReply('❌ Join a voice channel first!');

  const count = interaction.options.getInteger('count') ?? 10;

  try {
    const { getOrCreateQueue } = await import('../player.js');
    const songs = await naviClient.getRandomSongs(count);

    if (songs.length === 0) return interaction.editReply('❌ Couldn\'t get random songs!');

    const queue = getOrCreateQueue(interaction.guildId, naviClient);
    queue.textChannel = interaction.channel;

    if (!queue.connection) await queue.connect(voiceChannel);

    queue.addToQueue(songs);
    await queue.start();

    return interaction.editReply(`🎲 Added **${songs.length}** random songs to the queue!`);
  } catch (err) {
    return interaction.editReply(`❌ Error: ${err.message}`);
  }
}

// ─── /playlists ──────────────────────────────────────────────────────────────
export const playlistsData = new SlashCommandBuilder()
  .setName('playlists')
  .setDescription('List and play a Navidrome playlist');

export async function playlistsExecute(interaction, naviClient) {
  await interaction.deferReply();
  
  try {
    const { ActionRowBuilder, StringSelectMenuBuilder, ComponentType } = await import('discord.js');
    const playlists = await naviClient.getPlaylists();

    if (playlists.length === 0) return interaction.editReply('❌ No playlists found on your Navidrome!');

    const options = playlists.slice(0, 25).map(pl => ({
      label: pl.name.slice(0, 100),
      description: `${pl.songCount} songs • ${formatDuration(pl.duration)}`.slice(0, 100),
      value: pl.id,
    }));

    const row = new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId('playlist_select')
        .setPlaceholder('Pick a playlist...')
        .addOptions(options)
    );

    const embed = new EmbedBuilder()
      .setColor(0x5865F2)
      .setTitle('📂 Your Navidrome Playlists')
      .setDescription(playlists.slice(0, 25).map((pl, i) =>
        `**${i + 1}.** ${pl.name} — *${pl.songCount} songs*`
      ).join('\n'));

    const reply = await interaction.editReply({ embeds: [embed], components: [row] });

    const collector = reply.createMessageComponentCollector({
      componentType: ComponentType.StringSelect,
      time: 30_000,
      filter: i => i.user.id === interaction.user.id,
    });

    collector.on('collect', async (sel) => {
      await sel.deferUpdate();
      const playlistId = sel.values[0];
      const playlist = await naviClient.getPlaylist(playlistId);
      const songs = playlist.entry || [];

      if (songs.length === 0) return sel.followUp('❌ That playlist is empty!');

      const voiceChannel = interaction.member.voice.channel;
      if (!voiceChannel) return sel.followUp('❌ Join a voice channel first!');

      const { getOrCreateQueue } = await import('../player.js');
      const queue = getOrCreateQueue(interaction.guildId, naviClient);
      queue.textChannel = interaction.channel;

      if (!queue.connection) await queue.connect(voiceChannel);

      queue.addToQueue(songs);
      await queue.start();

      row.components[0].setDisabled(true);
      await interaction.editReply({ components: [row] });
      await sel.followUp(`▶️ Playing playlist **${playlist.name}** — ${songs.length} songs!`);
      collector.stop();
    });

    collector.on('end', (_, reason) => {
      if (reason === 'time') {
        row.components[0].setDisabled(true);
        interaction.editReply({ components: [row] }).catch(() => {});
      }
    });

  } catch (err) {
    return interaction.editReply(`❌ Error: ${err.message}`);
  }
}
