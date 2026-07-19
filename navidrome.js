import axios from 'axios';
import crypto from 'crypto';

const API_VERSION = '1.16.1';
const CLIENT_NAME = 'NaviBot';

/**
 * Generates Subsonic auth params.
 * Uses token-based auth (MD5 salt method) — more secure than plain password.
 */
function getAuthParams(user, password) {
  const salt = crypto.randomBytes(6).toString('hex');
  const token = crypto.createHash('md5').update(password + salt).digest('hex');
  return {
    u: user,
    t: token,
    s: salt,
    v: API_VERSION,
    c: CLIENT_NAME,
    f: 'json',
  };
}

export class NavidromeClient {
  constructor(baseUrl, user, password) {
    this.baseUrl = baseUrl.replace(/\/$/, ''); // strip trailing slash
    this.user = user;
    this.password = password;
  }

  /**
   * Makes a GET request to the Subsonic API.
   */
  async request(endpoint, extraParams = {}) {
    const params = {
      ...getAuthParams(this.user, this.password),
      ...extraParams,
    };

    const url = `${this.baseUrl}/rest/${endpoint}`;
    const res = await axios.get(url, { params });

    const data = res.data?.['subsonic-response'];
    if (!data) throw new Error('Invalid response from Navidrome');
    if (data.status !== 'ok') {
      throw new Error(`Navidrome API error: ${data.error?.message || 'Unknown error'}`);
    }
    return data;
  }

  /**
   * Search for songs, artists, albums.
   */
  async search(query, count = 10) {
    const data = await this.request('search3', {
      query,
      songCount: count,
      artistCount: 5,
      albumCount: 5,
    });
    return {
      songs: data.searchResult3?.song || [],
      artists: data.searchResult3?.artist || [],
      albums: data.searchResult3?.album || [],
    };
  }

  /**
   * Gets the stream URL for a song ID.
   * This URL is what gets fed into the voice channel.
   */
  getStreamUrl(songId) {
    const params = new URLSearchParams({
      ...getAuthParams(this.user, this.password),
      id: songId,
      format: 'raw', // stream original format
    });
    return `${this.baseUrl}/rest/stream?${params.toString()}`;
  }

  /**
   * Gets cover art URL for a song/album.
   */
  getCoverArtUrl(coverArtId, size = 300) {
    if (!coverArtId) return null;
    const params = new URLSearchParams({
      ...getAuthParams(this.user, this.password),
      id: coverArtId,
      size,
    });
    return `${this.baseUrl}/rest/getCoverArt?${params.toString()}`;
  }

  /**
   * Gets a random set of songs for shuffle/radio mode.
   */
  async getRandomSongs(count = 20, genre = null) {
    const extra = { size: count };
    if (genre) extra.genre = genre;
    const data = await this.request('getRandomSongs', extra);
    return data.randomSongs?.song || [];
  }

  /**
   * Gets song details by ID.
   */
  async getSong(songId) {
    const data = await this.request('getSong', { id: songId });
    return data.song;
  }

  /**
   * Gets all playlists.
   */
  async getPlaylists() {
    const data = await this.request('getPlaylists');
    return data.playlists?.playlist || [];
  }

  /**
   * Gets songs in a playlist.
   */
  async getPlaylist(playlistId) {
    const data = await this.request('getPlaylist', { id: playlistId });
    return data.playlist;
  }

  /**
   * Scrobble (mark as played) — keeps your Navidrome stats accurate.
   */
  async scrobble(songId) {
    try {
      await this.request('scrobble', { id: songId, submission: true });
    } catch {
      // Non-critical, don't crash if this fails
    }
  }

  /**
   * Ping to check if server is reachable.
   */
  async ping() {
    await this.request('ping');
    return true;
  }
}
