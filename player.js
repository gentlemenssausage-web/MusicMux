import {
  createAudioPlayer,
  createAudioResource,
  AudioPlayerStatus,
  VoiceConnectionStatus,
  entersState,
  StreamType,
} from '@discordjs/voice';
import { EmbedBuilder } from 'discord.js';

/**
 * MusicQueue — one per guild. Manages voice connection, queue, playback state.
 */
export class MusicQueue {
  constructor(guildId, naviClient) {
    this.guildId = guildId;
    this.naviClient = naviClient;
    this.connection = null;
    this.audioPlayer = createAudioPlayer();
    this.queue = []; // array of song objects
    this.currentSong = null;
    this.volume = 0.5; // 0.0 - 1.0
    this.isLooping = false;
    this.textChannel = null; // for sending "now playing" updates

    this._setupPlayerListeners();
  }

  _setupPlayerListeners() {
    this.audioPlayer.on(AudioPlayerStatus.Idle, () => {
      if (this.isLooping && this.currentSong) {
        // Re-play current song
        this._playSong(this.currentSong);
      } else {
        this._playNext();
      }
    });

    this.audioPlayer.on('error', (err) => {
      console.error(`[Player Error] ${err.message}`);
      this._playNext(); // Skip broken track
    });
  }

  /**
   * Connect to a voice channel.
   */
  async connect(voiceChannel) {
    const { joinVoiceChannel } = await import('@discordjs/voice');
    
    this.connection = joinVoiceChannel({
      channelId: voiceChannel.id,
      guildId: voiceChannel.guild.id,
      adapterCreator: voiceChannel.guild.voiceAdapterCreator,
    });

    try {
      await entersState(this.connection, VoiceConnectionStatus.Ready, 10_000);
    } catch {
      this.connection.destroy();
      throw new Error('Failed to join voice channel in time');
    }

    this.connection.subscribe(this.audioPlayer);

    this.connection.on(VoiceConnectionStatus.Disconnected, async () => {
      try {
        await Promise.race([
          entersState(this.connection, VoiceConnectionStatus.Signalling, 5_000),
          entersState(this.connection, VoiceConnectionStatus.Connecting, 5_000),
        ]);
      } catch {
        this.destroy();
      }
    });
  }

  /**
   * Add a song (or array of songs) to the queue.
   */
  addToQueue(songs) {
    const list = Array.isArray(songs) ? songs : [songs];
    this.queue.push(...list);
  }

  /**
   * Start playing from the queue (if not already playing).
   */
  async start() {
    if (this.audioPlayer.state.status === AudioPlayerStatus.Idle) {
      await this._playNext();
    }
  }

  async _playNext() {
    if (this.queue.length === 0) {
      this.currentSong = null;
      if (this.textChannel) {
        this.textChannel.send('✅ Queue finished. Add more songs with `/play`!');
      }
      return;
    }

    const song = this.queue.shift();
    await this._playSong(song);
  }

  async _playSong(song) {
    this.currentSong = song;
    const streamUrl = this.naviClient.getStreamUrl(song.id);

    const resource = createAudioResource(streamUrl, {
      inputType: StreamType.Arbitrary,
      inlineVolume: true,
    });

    resource.volume?.setVolume(this.volume);
    this.audioPlayer.play(resource);

    // Scrobble to keep Navidrome stats fresh
    this.naviClient.scrobble(song.id);

    // Send now playing embed
    if (this.textChannel) {
      this.textChannel.send({ embeds: [this.buildNowPlayingEmbed(song)] });
    }
  }

  pause() {
    return this.audioPlayer.pause();
  }

  resume() {
    return this.audioPlayer.unpause();
  }

  skip() {
    this.audioPlayer.stop(); // triggers Idle → _playNext
  }

  stop() {
    this.queue = [];
    this.currentSong = null;
    this.audioPlayer.stop();
  }

  setVolume(vol) {
    this.volume = Math.max(0, Math.min(1, vol / 100));
    const state = this.audioPlayer.state;
    if (state.status !== AudioPlayerStatus.Idle) {
      state.resource?.volume?.setVolume(this.volume);
    }
  }

  shuffle() {
    for (let i = this.queue.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [this.queue[i], this.queue[j]] = [this.queue[j], this.queue[i]];
    }
  }

  toggleLoop() {
    this.isLooping = !this.isLooping;
    return this.isLooping;
  }

  getStatus() {
    return this.audioPlayer.state.status;
  }

  isPlaying() {
    return this.audioPlayer.state.status === AudioPlayerStatus.Playing;
  }

  isPaused() {
    return this.audioPlayer.state.status === AudioPlayerStatus.Paused;
  }

  buildNowPlayingEmbed(song, isUpdate = false) {
    const coverUrl = this.naviClient.getCoverArtUrl(song.coverArt);
    const embed = new EmbedBuilder()
      .setColor(0x5865F2)
      .setTitle(isUpdate ? '🎵 Now Playing' : '▶️ Now Playing')
      .setDescription(`**${song.title}**\nby **${song.artist}**\n*${song.album}*`)
      .addFields(
        { name: '⏱ Duration', value: formatDuration(song.duration), inline: true },
        { name: '🔁 Loop', value: this.isLooping ? 'On' : 'Off', inline: true },
        { name: '🔊 Volume', value: `${Math.round(this.volume * 100)}%`, inline: true },
        { name: '📋 Queue', value: `${this.queue.length} song(s) up next`, inline: true },
      )
      .setFooter({ text: 'Powered by Navidrome 🎶' });

    if (coverUrl) embed.setThumbnail(coverUrl);
    return embed;
  }

  destroy() {
    this.audioPlayer.stop();
    this.connection?.destroy();
    this.connection = null;
  }
}

/**
 * Singleton store of per-guild queues.
 */
export const queues = new Map();

export function getOrCreateQueue(guildId, naviClient) {
  if (!queues.has(guildId)) {
    queues.set(guildId, new MusicQueue(guildId, naviClient));
  }
  return queues.get(guildId);
}

export function formatDuration(seconds) {
  if (!seconds) return '?:??';
  const m = Math.floor(seconds / 60);
  const s = String(seconds % 60).padStart(2, '0');
  return `${m}:${s}`;
}
