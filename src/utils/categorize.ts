import type { CategoryColumn, NumberedTrack, Track } from '../types';

export const MAX_SONGS = 50;
export const NUM_CATEGORIES = 5;
export const SONGS_PER_CATEGORY = 10;
export const DEFAULT_ROWS_PER_CATEGORY = 7;

export function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Normalize a song title and extract its first 4 words as a deduplication key.
 */
function getFirstFourWordsKey(title: string): string {
  const words = title
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return words.slice(0, 4).join(' ');
}

/**
 * Remove duplicate songs whose first 4 words in the title match an earlier song.
 */
export function deduplicateTracks(tracks: Track[]): Track[] {
  const seen = new Set<string>();
  const unique: Track[] = [];
  for (const track of tracks) {
    const key = getFirstFourWordsKey(track.title);
    if (!key || !seen.has(key)) {
      if (key) seen.add(key);
      unique.push(track);
    }
  }
  return unique;
}

/**
 * Pick up to maxSongs unique tracks from a playlist (either first N or random N).
 */
export function selectUpTo60Tracks(
  tracks: Track[],
  mode: 'first' | 'random',
  maxSongs = DEFAULT_ROWS_PER_CATEGORY * NUM_CATEGORIES
): Track[] {
  const unique = deduplicateTracks(tracks);
  if (unique.length <= maxSongs) return unique;
  if (mode === 'random') {
    return shuffleArray(unique).slice(0, maxSongs);
  }
  return unique.slice(0, maxSongs);
}

/**
 * Auto-categorize tracks into 5 balanced columns (up to rowsPerCategory per column).
 */
export function autoCategorizeTracks(
  tracks: Track[],
  rowsPerCategory = DEFAULT_ROWS_PER_CATEGORY
): CategoryColumn[] {
  const maxTotal = rowsPerCategory * NUM_CATEGORIES;
  const pool = tracks.slice(0, maxTotal);
  const total = pool.length;

  // Target sizes per column so total is distributed as evenly as possible
  const baseSize = Math.floor(total / NUM_CATEGORIES);
  const remainder = total % NUM_CATEGORIES;
  const targets = Array.from({ length: NUM_CATEGORIES }, (_, i) =>
    Math.min(rowsPerCategory, baseSize + (i < remainder ? 1 : 0))
  );

  // Check if we have release years for most tracks (from official Spotify API)
  const withYears = pool.filter((t) => typeof t.releaseYear === 'number');
  const useDecades = withYears.length >= Math.max(10, Math.floor(total * 0.6));

  let buckets: { name: string; tracks: Track[] }[];

  if (useDecades) {
    buckets = [
      { name: 'Throwbacks (Pre-1990)', tracks: [] },
      { name: '90s Classics', tracks: [] },
      { name: '2000s Hits', tracks: [] },
      { name: '2010s Favorites', tracks: [] },
      { name: '2020s & Fresh', tracks: [] },
    ];
    for (const t of pool) {
      const y = t.releaseYear ?? 2010;
      if (y < 1990) buckets[0].tracks.push(t);
      else if (y < 2000) buckets[1].tracks.push(t);
      else if (y < 2010) buckets[2].tracks.push(t);
      else if (y < 2020) buckets[3].tracks.push(t);
      else buckets[4].tracks.push(t);
    }
  } else {
    buckets = [
      { name: 'Quick Hits', tracks: [] },
      { name: 'Core Anthems', tracks: [] },
      { name: 'Collabs & Duets', tracks: [] },
      { name: 'Remasters & Mixes', tracks: [] },
      { name: 'Long Play Epics', tracks: [] },
    ];

    for (const t of pool) {
      const titleLower = t.title.toLowerCase();
      const artistLower = t.artist.toLowerCase();
      const dur = t.durationMs || 0;

      const isCollab =
        /\b(feat\.?|ft\.?|with|vs\.?)\b/i.test(titleLower) ||
        artistLower.includes(',') ||
        artistLower.includes('&');
      const isSpecialEdition =
        /\b(remaster|remastered|version|edit|remix|live|acoustic|deluxe|radio|mono|stereo)\b/i.test(
          titleLower
        );

      if (isCollab) {
        buckets[2].tracks.push(t);
      } else if (isSpecialEdition) {
        buckets[3].tracks.push(t);
      } else if (dur > 0 && dur < 205_000) {
        buckets[0].tracks.push(t);
      } else if (dur >= 260_000) {
        buckets[4].tracks.push(t);
      } else {
        buckets[1].tracks.push(t);
      }
    }
  }

  // Balance buckets to match exact target counts (e.g., 12 per column when 60 songs)
  const overflow: Track[] = [];
  for (let i = 0; i < NUM_CATEGORIES; i++) {
    while (buckets[i].tracks.length > targets[i]) {
      const popped = buckets[i].tracks.pop();
      if (popped) overflow.push(popped);
    }
  }

  for (let i = 0; i < NUM_CATEGORIES; i++) {
    while (buckets[i].tracks.length < targets[i] && overflow.length > 0) {
      const next = overflow.shift();
      if (next) buckets[i].tracks.push(next);
    }
  }

  return buckets.map((b, idx) => ({
    id: `cat-${idx + 1}`,
    name: b.name,
    tracks: b.tracks,
  }));
}

/**
 * Flatten the 5 columns into sequentially numbered tracks (1..60).
 */
export function getNumberedTracks(columns: CategoryColumn[]): NumberedTrack[] {
  const result: NumberedTrack[] = [];
  let num = 1;
  columns.forEach((col, categoryIndex) => {
    col.tracks.forEach((track) => {
      result.push({
        ...track,
        number: num++,
        categoryIndex,
        categoryName: col.name,
      });
    });
  });
  return result;
}

/**
 * Parse a pasted text/CSV track list ("Song Title - Artist" or "Song Title").
 */
export function parseManualTrackList(text: string): Track[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  return lines.slice(0, MAX_SONGS).map((line, idx) => {
    // Strip optional leading numbering like "1. " or "12) "
    const cleaned = line.replace(/^\d+[.)]\s*/, '');
    const dashParts = cleaned.split(/\s+[-–—]\s+/);
    if (dashParts.length >= 2) {
      return {
        id: `manual-${idx}-${Date.now()}`,
        title: dashParts[0].trim(),
        artist: dashParts.slice(1).join(' - ').trim(),
      };
    }
    return {
      id: `manual-${idx}-${Date.now()}`,
      title: cleaned,
      artist: 'Custom Track',
    };
  });
}
