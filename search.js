import {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  ComponentType,
} from 'discord.js';
import { getOrCreateQueue, formatDuration } from '../player.js';

export const data = new SlashCommandBuilder()
  .setName('search')
  .setDescription('Search Navidrome and pick a song to play')
  .addStringOption(opt =>
    opt.setName('query')
      .setDescription('Song name, artist, or album')
      .setRequired(true)
  );

export async function execute(interaction, naviClient) {
  await interaction.deferReply();

  const query = interaction.options.getString('query');

  try {
    const results = await naviClient.search(query, 10);

    if (results.songs.length === 0) {
      return interaction.editReply(`❌ No results for **"${query}"**`);
    }

    // Build a select menu with the results
    const options = results.songs.slice(0, 10).map(song => ({
      label: song.title.slice(0, 100),
      description: `${song.artist} • ${song.album} • ${formatDuration(song.duration)}`.slice(0, 100),
      value: song.id,
    }));

    const row = new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId('search_select')
        .setPlaceholder('Pick a song to play...')
        .addOptions(options)
    );

    const embed = new EmbedBuilder()
      .setColor(0x5865F2)
      .setTitle(`🔍 Search results for "${query}"`)
      .setDescription(
        results.songs.slice(0, 10).map((s, i) =>
          `**${i + 1}.** ${s.title} — *${s.artist}* [${formatDuration(s.duration)}]`
        ).join('\n')
      )
      .setFooter({ text: 'Select a song below to play it!' });

    const reply = await interaction.editReply({ embeds: [embed], components: [row] });

    // Collector: wait for the user to pick a song
    const collector = reply.createMessageComponentCollector({
      componentType: ComponentType.StringSelect,
      time: 30_000,
      filter: i => i.user.id === interaction.user.id,
    });

    collector.on('collect', async (selectInteraction) => {
      await selectInteraction.deferUpdate();

      const songId = selectInteraction.values[0];
      const song = results.songs.find(s => s.id === songId);

      const voiceChannel = interaction.member.voice.channel;
      if (!voiceChannel) {
        return selectInteraction.followUp('❌ Join a voice channel first!');
      }

      const queue = getOrCreateQueue(interaction.guildId, naviClient);
      queue.textChannel = interaction.channel;

      if (!queue.connection) {
        await queue.connect(voiceChannel);
      }

      queue.addToQueue(song);
      await queue.start();

      // Disable the select menu after selection
      row.components[0].setDisabled(true);
      await interaction.editReply({
        embeds: [embed],
        components: [row],
      });

      collector.stop();
    });

    collector.on('end', (_, reason) => {
      if (reason === 'time') {
        row.components[0].setDisabled(true);
        interaction.editReply({ components: [row] }).catch(() => {});
      }
    });

  } catch (err) {
    console.error('[search]', err);
    return interaction.editReply(`❌ Error: ${err.message}`);
  }
}
