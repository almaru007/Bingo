import type { BingoCard, CategoryColumn } from '../types';
import { generateBingoCard } from './bingo';

export interface PlayerSessionConfig {
  title: string;
  categories: string[];
  counts: number[];
  includeFree: boolean;
  showNumbers: boolean;
  showSongTitles: boolean;
  showClues: boolean;
  showCategories: boolean;
  theme?: 'vinyl' | '90s' | 'pro' | 'xmas';
  songs: string[];
  clues: string[];
  sessionKey: string;
}

/**
 * Build a shareable player URL encoding the session title, 5 category names,
 * song counts per column, free-space setting, theme, and display toggles.
 */
export function buildPlayerShareUrl(
  playlistName: string,
  columns: CategoryColumn[],
  includeFree: boolean,
  showNumbers: boolean,
  showSongTitles: boolean,
  showClues: boolean,
  showCategories: boolean,
  theme: 'vinyl' | '90s' | 'pro' | 'xmas'
): string {
  const url = new URL(window.location.href);
  url.search = '';
  url.searchParams.set('play', '1');
  url.searchParams.set('title', playlistName || 'Music Bingo');
  url.searchParams.set('cats', columns.map((c) => c.name.replace(/~/g, '-')).join('~'));
  url.searchParams.set('counts', columns.map((c) => c.tracks.length).join(','));
  url.searchParams.set('free', includeFree ? '1' : '0');
  url.searchParams.set('nums', showNumbers ? '1' : '0');
  url.searchParams.set('titles', showSongTitles ? '1' : '0');
  url.searchParams.set('clueMode', showClues ? '1' : '0');
  url.searchParams.set('showCats', showCategories ? '1' : '0');
  url.searchParams.set('theme', theme);

  const clueLabels = columns.flatMap((c) =>
    c.tracks.map((t) => (t.clue || '').replace(/~/g, '-'))
  );
  const hasAnyClues = clueLabels.some((c) => c.trim().length > 0);
  if (hasAnyClues) {
    url.searchParams.set('clues', clueLabels.join('~'));
  }

  // Only include raw song titles when clues aren't replacing them, keeping URLs short
  if (!showClues || !hasAnyClues) {
    const songTitles = columns.flatMap((c) =>
      c.tracks.map((t) => t.title.replace(/~/g, '-'))
    );
    if (songTitles.length > 0) {
      url.searchParams.set('songs', songTitles.join('~'));
    }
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
  const showNumbers = params.get('nums') !== '0';
  const showSongTitles = params.get('titles') !== '0';
  const showClues = params.get('clueMode') === '1';
  const showCategories = params.get('showCats') === '1';
  const rawTheme = params.get('theme');
  const theme =
    rawTheme === 'vinyl' || rawTheme === '90s' || rawTheme === 'pro' || rawTheme === 'xmas'
      ? rawTheme
      : undefined;

  let categories = ['Category 1', 'Category 2', 'Category 3', 'Category 4', 'Category 5'];
  const rawCats = params.get('cats') || '';
  if (rawCats.startsWith('[')) {
    try {
      const parsed = JSON.parse(rawCats);
      if (Array.isArray(parsed) && parsed.length === 5) {
        categories = parsed.map((c, idx) => String(c || `Category ${idx + 1}`));
      }
    } catch {
      // Use defaults
    }
  } else if (rawCats.includes('~')) {
    const split = rawCats.split('~');
    if (split.length === 5) {
      categories = split.map((c, idx) => c || `Category ${idx + 1}`);
    }
  }

  let counts = [12, 12, 12, 12, 12];
  const rawCounts = params.get('counts') || '';
  if (rawCounts.startsWith('[')) {
    try {
      const parsed = JSON.parse(rawCounts);
      if (Array.isArray(parsed) && parsed.length === 5) {
        counts = parsed.map((n) => Math.max(0, Math.min(12, Number(n) || 0)));
      }
    } catch {
      // Use defaults
    }
  } else if (rawCounts.includes(',')) {
    const split = rawCounts.split(',');
    if (split.length === 5) {
      counts = split.map((n) => Math.max(0, Math.min(12, Number(n) || 0)));
    }
  }

  let songs: string[] = [];
  const rawSongs = params.get('songs') || '';
  if (rawSongs) {
    if (rawSongs.startsWith('[')) {
      try {
        const parsed = JSON.parse(rawSongs);
        if (Array.isArray(parsed)) {
          songs = parsed.map((s) => String(s || ''));
        }
      } catch {
        songs = [];
      }
    } else {
      songs = rawSongs.split('~');
    }
  }

  const rawClues = params.get('clues') || '';
  const clues = rawClues ? rawClues.split('~') : [];

  const sessionKey = `music-bingo-player:${title}:${categories.join('|')}:${counts.join(',')}:${includeFree}:${showNumbers}:${showSongTitles}:${showClues}:${songs.length}:${clues.length}`;

  return {
    title,
    categories,
    counts,
    includeFree,
    showNumbers,
    showSongTitles,
    showClues,
    showCategories,
    theme,
    songs,
    clues,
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
        clue: session.clues[n - 1] || undefined,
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
