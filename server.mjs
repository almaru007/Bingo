import express from 'express';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Load .env if present (Node 22+)
try {
  if (fs.existsSync(path.join(__dirname, '.env'))) {
    process.loadEnvFile(path.join(__dirname, '.env'));
  }
} catch {
  // Ignore missing or unreadable .env
}

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(express.json({ limit: '1mb' }));

/**
 * Extract a Spotify playlist ID from a URL, URI, or raw ID.
 */
function extractPlaylistId(input) {
  if (!input || typeof input !== 'string') return null;
  const trimmed = input.trim();

  // spotify:playlist:ID
  const uriMatch = trimmed.match(/spotify:playlist:([a-zA-Z0-9]+)/);
  if (uriMatch) return uriMatch[1];

  // https://open.spotify.com/playlist/ID?...
  const urlMatch = trimmed.match(/open\.spotify\.com\/(?:embed\/)?playlist\/([a-zA-Z0-9]+)/);
  if (urlMatch) return urlMatch[1];

  // Raw 22-char base62 ID
  if (/^[a-zA-Z0-9]{15,30}$/.test(trimmed)) return trimmed;

  return null;
}

/**
 * Fetch playlist via official Spotify Web API (when SPOTIFY_CLIENT_ID & SECRET are configured).
 */
async function fetchViaSpotifyApi(playlistId, clientId, clientSecret) {
  const tokenRes = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Authorization: 'Basic ' + Buffer.from(`${clientId}:${clientSecret}`).toString('base64'),
    },
    body: 'grant_type=client_credentials',
  });

  if (!tokenRes.ok) {
    throw new Error(`Spotify auth failed (${tokenRes.status})`);
  }
  const { access_token: token } = await tokenRes.json();

  const metaRes = await fetch(`https://api.spotify.com/v1/playlists/${playlistId}?fields=name,images,tracks.total`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!metaRes.ok) {
    throw new Error(`Spotify playlist lookup failed (${metaRes.status})`);
  }
  const meta = await metaRes.json();

  const tracks = [];
  let nextUrl = `https://api.spotify.com/v1/playlists/${playlistId}/tracks?limit=100`;
  while (nextUrl && tracks.length < 100) {
    const pageRes = await fetch(nextUrl, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!pageRes.ok) {
      throw new Error(`Spotify tracks lookup failed (${pageRes.status})`);
    }
    const page = await pageRes.json();
    for (const item of page.items || []) {
      const t = item?.track || item?.item;
      if (!t || !t.name) continue;
      const releaseDate = t.album?.release_date || '';
      const releaseYear = /^\d{4}/.test(releaseDate) ? Number(releaseDate.slice(0, 4)) : undefined;
      tracks.push({
        id: t.id || t.uri || `${tracks.length}`,
        title: t.name,
        artist: (t.artists || []).map((a) => a.name).join(', ') || 'Unknown Artist',
        durationMs: t.duration_ms || 0,
        previewUrl: t.preview_url || null,
        uri: t.uri || null,
        isPlayable: t.is_playable !== false,
        releaseYear,
        albumArt: t.album?.images?.[1]?.url || t.album?.images?.[0]?.url || null,
      });
    }
    nextUrl = page.next;
  }

  return {
    id: playlistId,
    name: meta.name || 'Spotify Playlist',
    coverUrl: meta.images?.[0]?.url || null,
    totalTracks: meta.tracks?.total ?? tracks.length,
    tracks,
    source: 'spotify-api',
  };
}

/**
 * Fetch public playlist via Spotify's embed endpoint (zero API keys required).
 */
async function fetchViaEmbed(playlistId) {
  const res = await fetch(`https://open.spotify.com/embed/playlist/${playlistId}`, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
    },
  });

  if (!res.ok) {
    throw new Error(`Could not fetch Spotify playlist (${res.status}). Make sure the playlist is public.`);
  }

  const html = await res.text();
  const match = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/);
  if (!match) {
    throw new Error('Could not parse playlist data from Spotify. Try pasting the track list manually.');
  }

  const nextData = JSON.parse(match[1]);
  const entity = nextData?.props?.pageProps?.state?.data?.entity;
  if (!entity || !Array.isArray(entity.trackList)) {
    throw new Error('Playlist is empty, private, or unavailable.');
  }

  const tracks = entity.trackList
    .filter((t) => t && t.title)
    .map((t, idx) => ({
      id: t.uid || t.uri || `track-${idx}`,
      title: t.title,
      artist: t.subtitle || 'Unknown Artist',
      durationMs: t.duration || 0,
      previewUrl: t.audioPreview?.url || null,
      uri: t.uri || null,
      isPlayable: t.isPlayable !== false,
    }));

  return {
    id: playlistId,
    name: entity.name || 'Spotify Playlist',
    coverUrl: entity.coverArt?.sources?.[0]?.url || null,
    totalTracks: tracks.length,
    tracks,
    source: 'spotify-embed',
  };
}

/**
 * Safety check: keep only tracks that are marked playable, have a previewUrl,
 * and pass a fast HEAD check on the audio preview URL.
 */
async function filterPlayableTracks(tracks) {
  const candidates = tracks.filter((t) => t.isPlayable !== false && Boolean(t.previewUrl));
  const checks = await Promise.all(
    candidates.map(async (track) => {
      try {
        const res = await fetch(track.previewUrl, {
          method: 'HEAD',
          signal: AbortSignal.timeout(3000),
        });
        const len = Number(res.headers.get('content-length') || 0);
        const type = res.headers.get('content-type') || '';
        const ok = res.ok && (type.startsWith('audio/') || len > 1000);
        return ok ? track : null;
      } catch {
        return null;
      }
    })
  );
  const playable = checks.filter(Boolean);
  return {
    playable,
    skippedUnplayable: tracks.length - playable.length,
  };
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    hasSpotifyApi: Boolean(process.env.SPOTIFY_CLIENT_ID && process.env.SPOTIFY_CLIENT_SECRET),
    hasGeminiApi: Boolean(process.env.GEMINI_API_KEY),
  });
});

/**
 * Helper to call Gemini with automatic fallback across models on 404/429/503.
 */
async function callGeminiJson(apiKey, instruction, temperature = 0.3) {
  const models = ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-3.0-flash'];
  let geminiRes = null;
  let lastErrText = '';
  let lastStatus = 502;

  for (const model of models) {
    geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: instruction }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature,
          },
        }),
      }
    );

    if (geminiRes.ok) {
      break;
    }

    lastStatus = geminiRes.status;
    lastErrText = await geminiRes.text();
    if (![404, 429, 503].includes(lastStatus)) {
      break;
    }
    geminiRes = null;
  }

  if (!geminiRes || !geminiRes.ok) {
    const err = new Error(`Gemini API request failed (${lastStatus}). ${lastErrText.slice(0, 180)}`);
    err.status = 502;
    throw err;
  }

  const data = await geminiRes.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '[]';
  return JSON.parse(rawText);
}

/**
 * Get a Spotify Client Credentials access token.
 */
async function getSpotifyToken(clientId, clientSecret) {
  const tokenRes = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Authorization: 'Basic ' + Buffer.from(`${clientId}:${clientSecret}`).toString('base64'),
    },
    body: 'grant_type=client_credentials',
  });
  if (!tokenRes.ok) {
    throw new Error(`Spotify auth failed (${tokenRes.status})`);
  }
  const { access_token: token } = await tokenRes.json();
  return token;
}

/**
 * Look up a track's preview URL directly from Spotify's embed endpoint.
 */
async function fetchSpotifyEmbedTrackPreview(trackId) {
  try {
    const res = await fetch(`https://open.spotify.com/embed/track/${trackId}`, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
      },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return null;
    const html = await res.text();
    const match = html.match(
      /<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/
    );
    if (!match) return null;
    const entity = JSON.parse(match[1])?.props?.pageProps?.state?.data?.entity;
    if (!entity || entity.isPlayable === false || !entity.audioPreview?.url) return null;
    return entity.audioPreview.url;
  } catch {
    return null;
  }
}

/**
 * Search Spotify Web API for a song and resolve a playable Spotify preview URL.
 */
async function findSpotifyTrack(token, title, artist) {
  try {
    const q = `track:${title} artist:${artist}`;
    const res = await fetch(
      `https://api.spotify.com/v1/search?q=${encodeURIComponent(q)}&type=track&limit=1`,
      {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(4000),
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const item = data?.tracks?.items?.[0];
    if (!item?.id) return null;

    let previewUrl = item.preview_url || null;
    if (!previewUrl) {
      previewUrl = await fetchSpotifyEmbedTrackPreview(item.id);
    }
    if (!previewUrl) return null;

    const releaseDate = item.album?.release_date || '';
    const releaseYear = /^\d{4}/.test(releaseDate) ? Number(releaseDate.slice(0, 4)) : undefined;

    return {
      id: item.id,
      uri: item.uri || null,
      title: item.name || title,
      artist: (item.artists || []).map((a) => a.name).join(', ') || artist,
      durationMs: item.duration_ms || 0,
      previewUrl,
      releaseYear,
      albumArt: item.album?.images?.[1]?.url || item.album?.images?.[0]?.url || null,
    };
  } catch {
    return null;
  }
}

app.post('/api/generate-playlist', async (req, res) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(400).json({
      error: 'GEMINI_API_KEY is not set on the server. Add it in Render → Environment Variables.',
    });
  }

  const clientId = process.env.SPOTIFY_CLIENT_ID;
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return res.status(400).json({
      error:
        'SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET are required to search Spotify tracks.',
    });
  }

  const theme = String(req.body?.theme || '').trim();
  if (!theme) {
    return res.status(400).json({ error: 'Please enter a theme (e.g. "Locations", "Movies", "Countries").' });
  }

  const instruction = [
    `Create a list of 68 well-known, iconic, real songs connected to the Music Bingo theme: "${theme}".`,
    `For each song, include:`,
    `- "title": exact song title`,
    `- "artist": primary artist name`,
    `- "clue": a short 1 to 3 word bingo-card label representing the theme connection (e.g. for theme "Locations", "Axel F" -> "Beverly Hills", "Empire State of Mind" -> "New York", "London Calling" -> "London").`,
    `Every single "clue" MUST be completely unique across the entire list — do NOT repeat the same clue, city, country, or movie twice (for example, only ONE song for "Norway" and only ONE song for "New York").`,
    `Avoid duplicate songs or remixes of the same song. Prefer widely recognized tracks.`,
    `Return ONLY a JSON array of objects with keys "title", "artist", and "clue".`,
  ].join('\n');

  try {
    const [parsed, spotifyToken] = await Promise.all([
      callGeminiJson(apiKey, instruction, 0.45),
      getSpotifyToken(clientId, clientSecret),
    ]);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      throw new Error('Unexpected response format from Gemini API.');
    }

    // Deduplicate by first 4 words of title AND by unique normalized clue
    const seenTitles = new Set();
    const seenClues = new Set();
    const candidates = [];
    for (const item of parsed) {
      const title = String(item?.title || '').trim();
      const artist = String(item?.artist || '').trim();
      const clue = String(item?.clue || '').trim();
      if (!title || !artist) continue;
      const titleKey = title
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s]/gu, ' ')
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 4)
        .join(' ');
      const clueKey = clue
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s]/gu, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (titleKey && seenTitles.has(titleKey)) continue;
      if (clueKey && seenClues.has(clueKey)) continue;
      if (titleKey) seenTitles.add(titleKey);
      if (clueKey) seenClues.add(clueKey);
      candidates.push({ title, artist, clue });
    }

    // Resolve playable Spotify tracks & previews in polite batches of 8
    const playable = [];
    for (let i = 0; i < candidates.length && playable.length < 60; i += 8) {
      const batch = candidates.slice(i, i + 8);
      const resolved = await Promise.all(
        batch.map(async (c) => {
          const hit = await findSpotifyTrack(spotifyToken, c.title, c.artist);
          if (!hit) return null;
          return {
            ...hit,
            clue: c.clue,
          };
        })
      );
      for (const track of resolved) {
        if (track && playable.length < 60) {
          playable.push(track);
        }
      }
    }

    if (playable.length === 0) {
      return res.status(404).json({
        error: 'Could not find playable Spotify previews for the generated songs. Please try another theme.',
      });
    }

    res.json({
      id: `ai-${Date.now()}`,
      name: `${theme} (AI Bingo)`,
      totalTracks: candidates.length,
      skippedUnplayable: Math.max(0, candidates.length - playable.length),
      tracks: playable,
      clueLabel: theme,
      source: 'ai-generated',
    });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message || 'Failed to generate playlist.' });
  }
});

app.post('/api/clues', async (req, res) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(400).json({
      error:
        'GEMINI_API_KEY is not set on the server yet. Add it in Render → Environment Variables (or click Artist / edit clues manually).',
    });
  }

  const prompt = String(req.body?.prompt || '').trim();
  const tracks = Array.isArray(req.body?.tracks) ? req.body.tracks : [];

  if (!prompt) {
    return res.status(400).json({ error: 'Please enter a clue category (e.g. Movie, Country, TV Show).' });
  }
  if (tracks.length === 0) {
    return res.status(400).json({ error: 'No tracks provided.' });
  }

  const numberedList = tracks
    .map((t, i) => `${i + 1}. "${String(t.title || '')}" by ${String(t.artist || '')}`)
    .join('\n');

  const instruction = [
    `You are generating short bingo-card labels for a Music Bingo game in Categories Mode.`,
    `For each song below, provide the matching "${prompt}" as a short label (1 to 4 words max, no numbering, no extra explanation).`,
    `If you are unsure for a song, provide your best short guess.`,
    `Return ONLY a JSON array of exactly ${tracks.length} strings in the exact same order as the input list.`,
    ``,
    numberedList,
  ].join('\n');

  try {
    const parsed = await callGeminiJson(apiKey, instruction, 0.2);

    if (!Array.isArray(parsed)) {
      throw new Error('Unexpected response format from Gemini API.');
    }

    const clues = tracks.map((_, idx) => String(parsed[idx] ?? '').trim());
    res.json({ clues });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message || 'Failed to generate clues.' });
  }
});

app.get('/api/playlist', async (req, res) => {
  const rawUrl = String(req.query.url || '');
  const playlistId = extractPlaylistId(rawUrl);

  if (!playlistId) {
    return res.status(400).json({
      error: 'Invalid Spotify playlist URL. Example: https://open.spotify.com/playlist/49XoAoNA0ISh1JbRjDp0vA',
    });
  }

  try {
    const clientId = process.env.SPOTIFY_CLIENT_ID;
    const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;

    let data;
    if (clientId && clientSecret) {
      try {
        data = await fetchViaSpotifyApi(playlistId, clientId, clientSecret);
        if (!data.tracks.length) {
          throw new Error('Spotify API returned 0 tracks');
        }
      } catch (apiErr) {
        console.warn('Spotify API failed, falling back to embed:', apiErr.message);
        data = await fetchViaEmbed(playlistId);
      }
    } else {
      data = await fetchViaEmbed(playlistId);
    }

    if (!data.tracks.length) {
      return res.status(404).json({ error: 'No tracks found in this playlist.' });
    }

    const { playable, skippedUnplayable } = await filterPlayableTracks(data.tracks);
    if (!playable.length) {
      return res.status(404).json({
        error: 'No playable tracks with audio previews were found in this playlist.',
      });
    }

    res.json({
      ...data,
      tracks: playable,
      skippedUnplayable,
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to fetch playlist.' });
  }
});

// ---------- Live Duel Rooms (SSE real-time sync, zero database) ----------
const duelRooms = new Map();

function generateRoomCode() {
  for (let i = 0; i < 20; i++) {
    const code = String(Math.floor(1000 + Math.random() * 9000));
    if (!duelRooms.has(code)) return code;
  }
  return String(Math.floor(10000 + Math.random() * 90000));
}

function shuffleList(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildNumberedQueue(columns) {
  const all = [];
  let num = 1;
  columns.forEach((col, categoryIndex) => {
    (col.tracks || []).forEach((track) => {
      all.push({
        ...track,
        number: num++,
        categoryIndex,
        categoryName: col.name,
      });
    });
  });
  const playable = all.filter((t) => Boolean(t.previewUrl));
  return shuffleList(playable.length > 0 ? playable : all);
}

function serializeRoom(room) {
  const now = Date.now();
  const currentElapsedMs = room.isPlaying
    ? room.elapsedMs + Math.max(0, now - room.startedAt)
    : room.elapsedMs;
  const scores = Array.from(room.scores.entries())
    .map(([playerId, info]) => ({ playerId, name: info.name, points: info.points }))
    .sort((a, b) => b.points - a.points);
  const oneAwayPlayers = Array.from(room.oneAwayMap.entries())
    .filter(([pid]) => room.stageWinner?.playerId !== pid)
    .map(([, name]) => name);
  const playedNumbers =
    room.currentIndex >= 0
      ? room.queue.slice(0, room.currentIndex + 1).map((t) => t.number)
      : [];
  return {
    code: room.code,
    round: room.round,
    targetLines: room.targetLines,
    stageWinner: room.stageWinner,
    gameOver: room.gameOver,
    showOneAway: room.showOneAway,
    oneAwayPlayers,
    playedNumbers,
    lastMistake: room.lastMistake,
    messages: room.messages,
    playlistName: room.playlistName,
    columns: room.columns,
    theme: room.theme,
    includeFree: room.includeFree,
    showNumbers: room.showNumbers,
    showSongTitles: room.showSongTitles,
    showClues: room.showClues,
    showCategories: room.showCategories,
    queueLength: room.queue.length,
    currentIndex: room.currentIndex,
    currentTrack: room.currentIndex >= 0 ? room.queue[room.currentIndex] || null : null,
    isPlaying: room.isPlaying,
    startedAt: room.startedAt,
    elapsedMs: currentElapsedMs,
    revealNowPlaying: room.revealNowPlaying,
    autoPlayNext: room.autoPlayNext,
    players: Array.from(room.players.values()).map((p) => ({
      ...p,
      points: room.scores.get(p.id)?.points ?? 0,
    })),
    scores,
    winners: room.winners,
  };
}

function broadcastRoom(room) {
  const payload = JSON.stringify({
    type: 'state',
    room: serializeRoom(room),
    serverNow: Date.now(),
  });
  for (const clientRes of room.clients) {
    try {
      clientRes.write(`data: ${payload}\n\n`);
    } catch {
      room.clients.delete(clientRes);
    }
  }
}

// Clean up rooms older than 6 hours
setInterval(() => {
  const cutoff = Date.now() - 6 * 60 * 60 * 1000;
  for (const [code, room] of duelRooms.entries()) {
    if (room.createdAt < cutoff && room.clients.size === 0) {
      duelRooms.delete(code);
    }
  }
}, 30 * 60 * 1000).unref();

app.post('/api/rooms', (req, res) => {
  const {
    playlistName = 'Music Bingo',
    columns = [],
    theme = 'vinyl',
    includeFree = true,
    showNumbers = true,
    showSongTitles = true,
    showClues = false,
    showCategories = false,
  } = req.body || {};

  if (!Array.isArray(columns) || columns.length === 0) {
    return res.status(400).json({ error: 'Load a playlist before hosting a Duel room.' });
  }

  const code = generateRoomCode();
  const hostSecret = crypto.randomBytes(12).toString('hex');
  const queue = buildNumberedQueue(columns);

  const room = {
    code,
    hostSecret,
    round: 1,
    targetLines: 1,
    stageWinner: null,
    gameOver: false,
    createdAt: Date.now(),
    playlistName: String(playlistName),
    columns,
    theme,
    includeFree: Boolean(includeFree),
    showNumbers: Boolean(showNumbers),
    showSongTitles: Boolean(showSongTitles),
    showClues: Boolean(showClues),
    showCategories: Boolean(showCategories),
    queue,
    currentIndex: -1,
    isPlaying: false,
    startedAt: 0,
    elapsedMs: 0,
    revealNowPlaying: true,
    autoPlayNext: true,
    showOneAway: true,
    players: new Map(),
    scores: new Map(),
    oneAwayMap: new Map(),
    lastMistake: null,
    messages: [],
    winners: [],
    clients: new Set(),
  };

  duelRooms.set(code, room);
  res.json({
    code,
    hostSecret,
    room: serializeRoom(room),
    serverNow: Date.now(),
  });
});

app.get('/api/rooms/:code', (req, res) => {
  const room = duelRooms.get(String(req.params.code || '').trim());
  if (!room) {
    return res.status(404).json({ error: 'Duel room not found or has expired.' });
  }
  res.json({ room: serializeRoom(room), serverNow: Date.now() });
});

app.get('/api/rooms/:code/events', (req, res) => {
  const room = duelRooms.get(String(req.params.code || '').trim());
  if (!room) {
    return res.status(404).json({ error: 'Duel room not found or has expired.' });
  }

  const playerId = String(req.query.playerId || crypto.randomBytes(6).toString('hex'));
  const name = String(req.query.name || 'Player').trim().slice(0, 24) || 'Player';
  const isHost = req.query.isHost === '1';

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  room.clients.add(res);
  if (!room.scores.has(playerId)) {
    room.scores.set(playerId, { name, points: 0 });
  } else {
    room.scores.get(playerId).name = name;
  }
  room.players.set(playerId, {
    id: playerId,
    name,
    isHost,
    hasBingo: room.stageWinner?.playerId === playerId,
    oneAway: room.oneAwayMap.has(playerId),
  });

  // Broadcast updated player list and initial room state
  broadcastRoom(room);

  const heartbeat = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(heartbeat);
    }
  }, 20000);

  req.on('close', () => {
    clearInterval(heartbeat);
    room.clients.delete(res);
    room.players.delete(playerId);
    room.oneAwayMap.delete(playerId);
    broadcastRoom(room);
  });
});

app.post('/api/rooms/:code/control', (req, res) => {
  const room = duelRooms.get(String(req.params.code || '').trim());
  if (!room) {
    return res.status(404).json({ error: 'Duel room not found or has expired.' });
  }

  const { hostSecret, action, value } = req.body || {};
  if (!hostSecret || hostSecret !== room.hostSecret) {
    return res.status(403).json({ error: 'Only the host can control this Duel room.' });
  }

  const now = Date.now();
  if (action === 'play') {
    if (room.queue.length === 0) {
      return res.status(400).json({ error: 'No songs in queue.' });
    }
    if (room.currentIndex < 0) {
      room.currentIndex = 0;
      room.elapsedMs = 0;
    }
    if (!room.isPlaying) {
      room.isPlaying = true;
      room.startedAt = now;
    }
  } else if (action === 'pause') {
    if (room.isPlaying) {
      room.elapsedMs += Math.max(0, now - room.startedAt);
      room.isPlaying = false;
    }
  } else if (action === 'next') {
    const nextIdx = room.currentIndex + 1;
    if (nextIdx < room.queue.length) {
      room.currentIndex = nextIdx;
      room.elapsedMs = 0;
      room.startedAt = now;
      room.isPlaying = true;
    } else {
      room.isPlaying = false;
      room.elapsedMs = 0;
    }
  } else if (action === 'reveal') {
    room.revealNowPlaying = Boolean(value);
  } else if (action === 'autoplay') {
    room.autoPlayNext = Boolean(value);
  } else if (action === 'oneAway') {
    room.showOneAway = Boolean(value);
  } else if (action === 'display') {
    const { field, enabled } = req.body || {};
    if (field === 'showNumbers') room.showNumbers = Boolean(enabled);
    if (field === 'showCategories') room.showCategories = Boolean(enabled);
    if (field === 'showSongTitles') room.showSongTitles = Boolean(enabled);
    if (field === 'showClues') room.showClues = Boolean(enabled);
  } else if (action === 'nextStage') {
    if (room.targetLines < 5) {
      room.targetLines += 1;
      room.stageWinner = null;
      room.winners = [];
      room.oneAwayMap.clear();
      for (const [pid, p] of room.players.entries()) {
        room.players.set(pid, { ...p, hasBingo: false, oneAway: false });
      }
      if (room.currentIndex >= 0 && room.currentIndex < room.queue.length) {
        room.isPlaying = true;
        room.startedAt = now;
      }
    } else {
      room.gameOver = true;
      room.isPlaying = false;
    }
  } else if (action === 'endGame') {
    if (room.isPlaying) {
      room.elapsedMs += Math.max(0, now - room.startedAt);
    }
    room.isPlaying = false;
    room.gameOver = true;
  } else if (action === 'reset') {
    room.round += 1;
    room.targetLines = 1;
    room.stageWinner = null;
    room.gameOver = false;
    room.queue = buildNumberedQueue(room.columns);
    room.currentIndex = -1;
    room.isPlaying = false;
    room.startedAt = 0;
    room.elapsedMs = 0;
    room.winners = [];
    room.oneAwayMap.clear();
    room.lastMistake = null;
    for (const [pid, p] of room.players.entries()) {
      room.players.set(pid, { ...p, hasBingo: false, oneAway: false });
    }
  }

  broadcastRoom(room);
  res.json({ ok: true, room: serializeRoom(room), serverNow: now });
});

app.post('/api/rooms/:code/bingo', (req, res) => {
  const room = duelRooms.get(String(req.params.code || '').trim());
  if (!room) {
    return res.status(404).json({ error: 'Duel room not found or has expired.' });
  }

  const playerId = String(req.body?.playerId || '');
  const name = String(req.body?.name || 'Player').trim().slice(0, 24) || 'Player';
  const lines = Number(req.body?.lines ?? (req.body?.hasBingo ? 1 : 0));
  const oneAway = Boolean(req.body?.oneAway);

  if (playerId) {
    if (oneAway) {
      room.oneAwayMap.set(playerId, name);
    } else {
      room.oneAwayMap.delete(playerId);
    }
    if (room.players.has(playerId)) {
      const existing = room.players.get(playerId);
      room.players.set(playerId, { ...existing, name, oneAway });
    }
  }

  if (playerId && !room.stageWinner && !room.gameOver && lines >= room.targetLines) {
    const prev = room.scores.get(playerId) || { name, points: 0 };
    room.scores.set(playerId, { name, points: prev.points + 1 });

    room.stageWinner = {
      playerId,
      name,
      lines: room.targetLines,
      at: Date.now(),
    };
    room.winners = [{ playerId, name, at: Date.now() }];

    if (room.players.has(playerId)) {
      const existing = room.players.get(playerId);
      room.players.set(playerId, { ...existing, name, hasBingo: true });
    }

    // Pause audio so everyone sees the winner & decides to continue or end
    if (room.isPlaying) {
      room.elapsedMs += Math.max(0, Date.now() - room.startedAt);
      room.isPlaying = false;
    }

    // Stage 5 (5 lines / Full Bingo) concludes the game
    if (room.targetLines >= 5) {
      room.gameOver = true;
    }
  }

  broadcastRoom(room);
  res.json({ ok: true });
});

app.post('/api/rooms/:code/mistake', (req, res) => {
  const room = duelRooms.get(String(req.params.code || '').trim());
  if (!room) {
    return res.status(404).json({ error: 'Duel room not found or has expired.' });
  }

  const playerId = String(req.body?.playerId || '');
  const name = String(req.body?.name || 'Player').trim().slice(0, 24) || 'Player';
  room.lastMistake = {
    id: `err-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    playerId,
    name,
    at: Date.now(),
  };

  broadcastRoom(room);
  res.json({ ok: true });
});

app.post('/api/rooms/:code/chat', (req, res) => {
  const room = duelRooms.get(String(req.params.code || '').trim());
  if (!room) {
    return res.status(404).json({ error: 'Duel room not found or has expired.' });
  }

  const playerId = String(req.body?.playerId || '');
  const name = String(req.body?.name || 'Player').trim().slice(0, 24) || 'Player';
  const text = String(req.body?.text || '').trim().slice(0, 240);
  if (!text) {
    return res.status(400).json({ error: 'Message cannot be empty.' });
  }

  room.messages.push({
    id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    playerId,
    name,
    text,
    at: Date.now(),
  });
  if (room.messages.length > 50) {
    room.messages = room.messages.slice(-50);
  }

  broadcastRoom(room);
  res.json({ ok: true });
});

// Serve built frontend in production
const distDir = path.join(__dirname, 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`Music Bingo server listening on http://localhost:${PORT}`);
});
