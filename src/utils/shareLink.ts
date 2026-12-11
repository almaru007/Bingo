import type { BingoCard, CategoryColumn } from '../types';
import { generateBingoCard } from './bingo';

export interface PlayerSessionConfig {
  title: string;
  categories: string[];
  counts: number[];
  includeFree: boolean;
  showSongTitles: boolean;
  songs: string[];
  sessionKey: string;
}

/**
 * Build a shareable player URL encoding the session title, 5 category names,
 * song counts per column, free-space setting, and optional song titles.
 */
export function buildPlayerShareUrl(
  playlistName: string,
  columns: CategoryColumn[],
  includeFree: boolean,
  showSongTitles: boolean
): string {
  const url = new URL(window.location.href);
  url.search = '';
  url.searchParams.set('play', '1');
  url.searchParams.set('title', playlistName || 'Music Bingo');
  url.searchParams.set('cats', JSON.stringify(columns.map((c) => c.name)));
  url.searchParams.set('counts', JSON.stringify(columns.map((c) => c.tracks.length)));
  url.searchParams.set('free', includeFree ? '1' : '0');
  url.searchParams.set('titles', showSongTitles ? '1' : '0');

  if (showSongTitles) {
    const songTitles = columns.flatMap((c) => c.tracks.map((t) => t.title));
    url.searchParams.set('songs', JSON.stringify(songTitles));
  }

  return url.toString();
}

/**
 * Parse a player session from URL search params, or return null if not in player mode.
 */
export function parsePlayerSessionFromUrl(): PlayerSessionConfig | null {
  const params = new URLSearchParams(window.location.search);
  if (params.get('play') !== '1') return null;

  const title = params.get('title') || 'Music Bingo';
  const includeFree = params.get('free') !== '0';
  const showSongTitles = params.get('titles') === '1';

  let categories = ['Category 1', 'Category 2', 'Category 3', 'Category 4', 'Category 5'];
  let counts = [12, 12, 12, 12, 12];
  let songs: string[] = [];

  try {
    const rawCats = JSON.parse(params.get('cats') || '[]');
    if (Array.isArray(rawCats) && rawCats.length === 5) {
      categories = rawCats.map((c, idx) => String(c || `Category ${idx + 1}`));
    }
  } catch {
    // Use defaults
  }

  try {
    const rawCounts = JSON.parse(params.get('counts') || '[]');
    if (Array.isArray(rawCounts) && rawCounts.length === 5) {
      counts = rawCounts.map((n) => Math.max(0, Math.min(12, Number(n) || 0)));
    }
  } catch {
    // Use defaults
  }

  if (showSongTitles) {
    try {
      const rawSongs = JSON.parse(params.get('songs') || '[]');
      if (Array.isArray(rawSongs)) {
        songs = rawSongs.map((s) => String(s || ''));
      }
    } catch {
      songs = [];
    }
  }

  const sessionKey = `music-bingo-player:${title}:${categories.join('|')}:${counts.join(',')}:${includeFree}:${showSongTitles}`;

  return {
    title,
    categories,
    counts,
    includeFree,
    showSongTitles,
    songs,
    sessionKey,
  };
}

/**
 * Synthesize virtual CategoryColumns from counts (and optional song titles)
 * so generateBingoCard can pick valid 1..60 numbers for each column in Player-Only mode.
 */
export function generatePlayerCardFromSession(
  session: PlayerSessionConfig,
  cardNumber = 1
): BingoCard {
  let num = 1;
  const virtualColumns: CategoryColumn[] = session.categories.map((name, idx) => {
    const count = session.counts[idx] ?? 12;
    const tracks = Array.from({ length: count }, () => {
      const n = num++;
      return {
        id: `virtual-${n}`,
        title: session.songs[n - 1] || `Track #${n}`,
        artist: name,
      };
    });
    return {
      id: `cat-${idx + 1}`,
      name,
      tracks,
    };
  });

  return generateBingoCard(virtualColumns, cardNumber, session.includeFree);
}
