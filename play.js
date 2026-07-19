import { SlashCommandBuilder, EmbedBuilder } from 'discord.js';
import { getOrCreateQueue } from '../player.js';

export const data = new SlashCommandBuilder()
  .setName('play')
  .setDescription('Search and play a song from Navidrome')
  .addStringOption(opt =>
    opt.setName('query')
      .setDescription('Song name, artist, or album')
      .setRequired(true)
  );

export async function execute(interaction, naviClient) {
  await interaction.deferReply();

  const query = interaction.options.getString('query');
  const voiceChannel = interaction.member.voice.channel;

  if (!voiceChannel) {
    return interaction.editReply('❌ You need to be in a voice channel first, homie!');
  }

  const botMember = interaction.guild.members.me;
  const perms = voiceChannel.permissionsFor(botMember);
  if (!perms.has('Connect') || !perms.has('Speak')) {
    return interaction.editReply('❌ I don\'t have permission to join that channel!');
  }

  try {
    const results = await naviClient.search(query, 5);
    
    if (results.songs.length === 0) {
      return interaction.editReply(`❌ No songs found for **"${query}"**. Try a different search!`);
    }

    const song = results.songs[0]; // Play the top result immediately
    const queue = getOrCreateQueue(interaction.guildId, naviClient);
    queue.textChannel = interaction.channel;

    // Connect if not already in a voice channel
    if (!queue.connection) {
      await queue.connect(voiceChannel);
    }

    queue.addToQueue(song);
    await queue.start();

    // If there were more results and we're adding to queue
    if (queue.currentSong && queue.currentSong.id !== song.id) {
      return interaction.editReply(`✅ Added **${song.title}** by **${song.artist}** to the queue!`);
    }

    // show the embed if it's the first song
    return interaction.editReply({ content: '🎵 Starting playback...', embeds: [] });

  } catch (err) {
    console.error('[play]', err);
    return interaction.editReply(`❌ Something went wrong: ${err.message}`);
  }
}
