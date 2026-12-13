export interface Track {
  id: string;
  title: string;
  artist: string;
  clue?: string;
  durationMs?: number;
  previewUrl?: string | null;
  uri?: string | null;
  releaseYear?: number;
  albumArt?: string | null;
}

export interface CategoryColumn {
  id: string;
  name: string;
  tracks: Track[];
}

export interface NumberedTrack extends Track {
  number: number; // 1..60
  categoryIndex: number; // 0..4
  categoryName: string;
}

export interface PlaylistResponse {
  id: string;
  name: string;
  coverUrl?: string | null;
  totalTracks: number;
  skippedUnplayable?: number;
  clueLabel?: string;
  tracks: Track[];
  source: 'spotify-api' | 'spotify-embed' | 'manual' | 'ai-generated';
}

export interface SavedPlaylist {
  id: string;
  name: string;
  url: string;
  trackCount?: number;
}

export interface BingoCell {
  number: number | null; // null when FREE space
  isFree?: boolean;
  track?: NumberedTrack;
}

export interface BingoCard {
  id: string;
  cardNumber: number;
  /** 5 rows x 5 columns */
  grid: BingoCell[][];
}
