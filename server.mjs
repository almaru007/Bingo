import express from 'express';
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
  });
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
