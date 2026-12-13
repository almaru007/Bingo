import React, { useState } from 'react';
import {
  ArrowRight,
  ArrowRightLeft,
  Bookmark,
  Disc3,
  GripVertical,
  Headphones,
  Loader2,
  Music2,
  Pause,
  Play,
  Radio,
  Shuffle,
  Sparkles,
  Trash2,
  Upload,
  Users,
  Wand2,
  X,
} from 'lucide-react';
import type { CategoryColumn, SavedPlaylist, Track } from '../types';
import { SONGS_PER_CATEGORY } from '../utils/categorize';

interface PlaylistSetupProps {
  playlistUrl: string;
  setPlaylistUrl: (url: string) => void;
  playlistName: string;
  allTracksCount: number;
  skippedUnplayable?: number;
  selectionMode: 'first' | 'random';
  setSelectionMode: (mode: 'first' | 'random') => void;
  columns: CategoryColumn[];
  loading: boolean;
  error: string | null;
  savedPlaylists: SavedPlaylist[];
  onRemoveSavedPlaylist: (id: string) => void;
  onFetchPlaylist: (urlOverride?: string) => void;
  onGeneratePlaylist: (theme: string) => void;
  onImportManual: (text: string) => void;
  onRecategorize: () => void;
  onShuffleColumns: () => void;
  onRenameCategory: (colIndex: number, name: string) => void;
  onMoveTrack: (fromCol: number, fromIdx: number, toCol: number) => void;
  onUpdateTrackClue: (colIdx: number, trackIdx: number, clue: string) => void;
  onGenerateClues: (prompt: string) => void;
  onFillArtistClues: () => void;
  onClearClues: () => void;
  cluesLoading: boolean;
  cluesError: string | null;
  clueLabel: string;
  playingPreviewId: string | null;
  onTogglePreview: (track: Track) => void;
  onStartDuel?: () => void;
  onStartSolo?: () => void;
  onOpenCaller?: () => void;
}

const PRESET_PLAYLISTS: { label: string; url: string }[] = [
  {
    label: "All Out 80's",
    url: 'https://open.spotify.com/playlist/37i9dQZF1DX4UtSsGT1Sbe?si=67021bd378b54f77',
  },
  {
    label: "90's",
    url: 'https://open.spotify.com/playlist/37i9dQZF1DXbTxeAdrVG2l?si=842d8d6d4db146ee',
  },
  {
    label: "00's",
    url: 'https://open.spotify.com/playlist/37i9dQZF1DX4o1oenSJRJd?si=1fc523e3e03648e9',
  },
  {
    label: 'Movies',
    url: 'https://open.spotify.com/playlist/49XoAoNA0ISh1JbRjDp0vA?si=ae0ee52ae80a4d4d',
  },
  {
    label: 'Christmas',
    url: 'https://open.spotify.com/playlist/4XESnLs7GoiJZwJkMm4NN7?si=6db157f64f6a4846',
  },
];

export const PlaylistSetup: React.FC<PlaylistSetupProps> = ({
  playlistUrl,
  setPlaylistUrl,
  playlistName,
  allTracksCount,
  skippedUnplayable = 0,
  selectionMode,
  setSelectionMode,
  columns,
  loading,
  error,
  savedPlaylists,
  onRemoveSavedPlaylist,
  onFetchPlaylist,
  onGeneratePlaylist,
  onImportManual,
  onRecategorize,
  onShuffleColumns,
  onRenameCategory,
  onMoveTrack,
  onUpdateTrackClue,
  onGenerateClues,
  onFillArtistClues,
  onClearClues,
  cluesLoading,
  cluesError,
  clueLabel,
  playingPreviewId,
  onTogglePreview,
  onStartDuel,
  onStartSolo,
  onOpenCaller,
}) => {
  const [showManual, setShowManual] = useState(false);
  const [manualText, setManualText] = useState('');
  const [aiTheme, setAiTheme] = useState('');
  const [cluePrompt, setCluePrompt] = useState('');
  const [showClueInputs, setShowClueInputs] = useState(false);
  const [cluesPanelOpen, setCluesPanelOpen] = useState(false);
  const [mobileColFilter, setMobileColFilter] = useState<number | 'all'>('all');
  const [dragInfo, setDragInfo] = useState<{ colIdx: number; trackIdx: number } | null>(null);

  const totalAssigned = columns.reduce((acc, c) => acc + c.tracks.length, 0);
  const hasAnyClues = columns.some((c) => c.tracks.some((t) => Boolean(t.clue?.trim())));

  let runningNumber = 1;
  const colStartNumbers = columns.map((col) => {
    const start = runningNumber;
    runningNumber += col.tracks.length;
    return start;
  });

  return (
    <div className="space-y-6">
      {/* Playlist Importer */}
      <section className="studio-card p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end">
          <div className="flex-1">
            <label
              className="mb-2 block text-[11px] font-bold tracking-widest uppercase"
              style={{ color: 'var(--accent)' }}
            >
              Step 1 — Import Spotify Playlist
            </label>
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <input
                type="text"
                value={playlistUrl}
                onChange={(e) => setPlaylistUrl(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && onFetchPlaylist()}
                placeholder="https://open.spotify.com/playlist/..."
                className="flex-1 rounded-xl border px-4 py-2.5 text-sm focus:outline-none"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-color)',
                  color: 'var(--text-primary)',
                }}
              />
              <button
                onClick={() => onFetchPlaylist()}
                disabled={loading}
                className="studio-pill-shadow inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold transition hover:opacity-90 disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-contrast)',
                }}
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Disc3 className="h-4 w-4" />}
                {loading ? 'Importing...' : 'Load Playlist'}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowManual((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition hover:opacity-80"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-color)',
                color: 'var(--text-primary)',
              }}
            >
              <Upload className="h-3.5 w-3.5" />
              Paste Songs
            </button>
          </div>
        </div>

        {/* Create Playlist from Theme (AI + Spotify previews) */}
        <div
          className="mt-4 space-y-2.5 border-t pt-3.5"
          style={{ borderColor: 'var(--border-color)' }}
        >
          <p
            className="inline-flex items-center gap-1.5 text-[10px] font-bold tracking-wider uppercase"
            style={{ color: 'var(--accent)' }}
          >
            <Wand2 className="h-3.5 w-3.5" />
            Or Create a Playable Playlist from a Theme (AI)
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={aiTheme}
              onChange={(e) => setAiTheme(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && aiTheme.trim() && !loading) {
                  onGeneratePlaylist(aiTheme.trim());
                }
              }}
              placeholder='e.g. "Locations", "90s Movies", "Countries", "Colors"'
              className="flex-1 rounded-xl border px-3.5 py-2 text-sm focus:outline-none"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-color)',
                color: 'var(--text-primary)',
              }}
            />
            <button
              type="button"
              disabled={loading || !aiTheme.trim()}
              onClick={() => onGeneratePlaylist(aiTheme.trim())}
              className="inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold transition hover:opacity-90 disabled:opacity-50"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--accent)',
                color: 'var(--accent)',
              }}
            >
              {loading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              Create Playlist (AI)
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span style={{ color: 'var(--text-muted)' }}>Try:</span>
            {['Locations', 'Countries', 'Movies', 'Colors', 'Food'].map((chip) => (
              <button
                key={chip}
                type="button"
                disabled={loading}
                onClick={() => {
                  setAiTheme(chip);
                  onGeneratePlaylist(chip);
                }}
                className="rounded-lg border px-2.5 py-1 font-semibold transition hover:opacity-80 disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-color)',
                  color: 'var(--text-secondary)',
                }}
              >
                {chip}
              </button>
            ))}
          </div>
        </div>

        {/* Built-in Preset Playlists */}
        <div className="mt-4 space-y-2 border-t pt-3.5" style={{ borderColor: 'var(--border-color)' }}>
          <p
            className="text-[10px] font-bold tracking-wider uppercase"
            style={{ color: 'var(--text-muted)' }}
          >
            Quick-Load Playlists
          </p>
          <div className="flex flex-wrap gap-2">
            {PRESET_PLAYLISTS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                disabled={loading}
                onClick={() => {
                  setPlaylistUrl(preset.url);
                  onFetchPlaylist(preset.url);
                }}
                className="rounded-xl border px-3 py-1.5 text-xs font-semibold transition hover:opacity-85 disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-color)',
                  color: 'var(--text-primary)',
                }}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* User's Saved Playlists */}
        {savedPlaylists.length > 0 && (
          <div className="mt-3 space-y-2 border-t pt-3" style={{ borderColor: 'var(--border-color)' }}>
            <p
              className="inline-flex items-center gap-1.5 text-[10px] font-bold tracking-wider uppercase"
              style={{ color: 'var(--text-muted)' }}
            >
              <Bookmark className="h-3 w-3" />
              Your Saved Playlists
            </p>
            <div className="flex flex-wrap gap-2">
              {savedPlaylists.map((saved) => (
                <div
                  key={saved.id}
                  className="inline-flex items-center overflow-hidden rounded-xl border text-xs font-semibold"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-color)',
                  }}
                >
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => {
                      setPlaylistUrl(saved.url);
                      onFetchPlaylist(saved.url);
                    }}
                    className="px-3 py-1.5 transition hover:opacity-80 disabled:opacity-50"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {saved.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveSavedPlaylist(saved.id)}
                    title={`Remove ${saved.name}`}
                    className="border-l px-2 py-1.5 transition hover:opacity-80"
                    style={{
                      borderColor: 'var(--border-color)',
                      color: 'var(--text-muted)',
                    }}
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {error && (
          <div
            className="mt-3 rounded-xl border px-4 py-2.5 text-sm font-medium"
            style={{
              backgroundColor: 'var(--accent-soft)',
              borderColor: 'var(--accent)',
              color: 'var(--text-primary)',
            }}
          >
            {error}
          </div>
        )}

        {showManual && (
          <div
            className="mt-4 rounded-xl border p-4"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-color)',
            }}
          >
            <p className="mb-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
              Paste up to 60 songs, one per line (<code>Song Title - Artist</code>):
            </p>
            <textarea
              rows={5}
              value={manualText}
              onChange={(e) => setManualText(e.target.value)}
              placeholder={"Don't You (Forget About Me) - Simple Minds\nAfrica - TOTO\nTake On Me - a-ha"}
              className="w-full rounded-lg border p-3 text-sm focus:outline-none"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-color)',
                color: 'var(--text-primary)',
              }}
            />
            <div className="mt-2.5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowManual(false)}
                className="rounded-lg px-3 py-1.5 text-xs font-medium"
                style={{ color: 'var(--text-secondary)' }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onImportManual(manualText);
                  setShowManual(false);
                }}
                className="rounded-lg px-4 py-1.5 text-xs font-bold"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-contrast)',
                }}
              >
                Import Tracks
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Editorial Deck Summary Bar + Direct Launch Actions */}
      {totalAssigned > 0 && (
        <section className="studio-card space-y-4 px-5 py-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div
                className="flex h-10 w-10 items-center justify-center rounded-xl"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  color: 'var(--accent)',
                }}
              >
                <Music2 className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold leading-tight">{playlistName}</h2>
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  <span className="font-mono-num font-bold" style={{ color: 'var(--accent)' }}>
                    {totalAssigned}
                  </span>{' '}
                  of {allTracksCount} playable tracks arranged in 5 categories (numbered 1–{totalAssigned})
                  {skippedUnplayable > 0 && (
                    <span style={{ color: 'var(--text-muted)' }}>
                      {' '}• {skippedUnplayable} unplayable skipped
                    </span>
                  )}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {allTracksCount > 60 && (
                <div
                  className="inline-flex rounded-xl border p-0.5 text-xs"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-color)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setSelectionMode('first')}
                    className="rounded-lg px-3 py-1.5 font-semibold transition"
                    style={
                      selectionMode === 'first'
                        ? { backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }
                        : { color: 'var(--text-secondary)' }
                    }
                  >
                    First 60
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectionMode('random')}
                    className="rounded-lg px-3 py-1.5 font-semibold transition"
                    style={
                      selectionMode === 'random'
                        ? { backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }
                        : { color: 'var(--text-secondary)' }
                    }
                  >
                    Random 60
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={onRecategorize}
                className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition hover:opacity-80"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-color)',
                  color: 'var(--text-primary)',
                }}
              >
                <Sparkles className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                Auto-Categorize
              </button>

              <button
                type="button"
                onClick={onShuffleColumns}
                className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition hover:opacity-80"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-color)',
                  color: 'var(--text-primary)',
                }}
              >
                <Shuffle className="h-3.5 w-3.5" style={{ color: 'var(--text-secondary)' }} />
                Shuffle All
              </button>
            </div>
          </div>

          {/* Step 2: Obvious One-Click Launch Bar */}
          {(onStartDuel || onStartSolo || onOpenCaller) && (
            <div
              className="flex flex-col gap-2.5 border-t pt-3.5 sm:flex-row sm:items-center sm:justify-between"
              style={{ borderColor: 'var(--border-color)' }}
            >
              <span
                className="text-[11px] font-bold tracking-wider uppercase"
                style={{ color: 'var(--text-muted)' }}
              >
                Step 2 — Ready to Play?
              </span>
              <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center">
                {onStartDuel && (
                  <button
                    type="button"
                    onClick={onStartDuel}
                    className="studio-pill-shadow inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition hover:opacity-90"
                    style={{
                      backgroundColor: 'var(--accent)',
                      color: 'var(--accent-contrast)',
                    }}
                  >
                    <Users className="h-3.5 w-3.5" />
                    Host Live Duel
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
                {onStartSolo && (
                  <button
                    type="button"
                    onClick={onStartSolo}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold transition hover:opacity-85"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      borderColor: 'var(--border-color)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <Headphones className="h-3.5 w-3.5" />
                    Play Solo
                  </button>
                )}
                {onOpenCaller && (
                  <button
                    type="button"
                    onClick={onOpenCaller}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold transition hover:opacity-85"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      borderColor: 'var(--border-color)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <Radio className="h-3.5 w-3.5" />
                    Caller Board
                  </button>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Categories Mode (Card Clues) — Collapsible for clean first-time flow */}
      {totalAssigned > 0 && (
        <section className="studio-card p-4 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setCluesPanelOpen((v) => !v)}
              className="flex items-center gap-2 text-left"
            >
              <Wand2 className="h-4 w-4" style={{ color: 'var(--accent)' }} />
              <span
                className="text-[11px] font-bold tracking-widest uppercase"
                style={{ color: 'var(--accent)' }}
              >
                Optional: Categories Mode (Custom Card Clues)
              </span>
              {hasAnyClues && clueLabel && (
                <span
                  className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                >
                  {clueLabel}
                </span>
              )}
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCluesPanelOpen((v) => !v)}
                className="rounded-xl border px-3 py-1.5 text-xs font-semibold transition hover:opacity-80"
                style={{
                  backgroundColor:
                    cluesPanelOpen || hasAnyClues ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                  borderColor:
                    cluesPanelOpen || hasAnyClues ? 'var(--accent)' : 'var(--border-color)',
                  color:
                    cluesPanelOpen || hasAnyClues ? 'var(--accent)' : 'var(--text-primary)',
                }}
              >
                {cluesPanelOpen ? 'Hide' : hasAnyClues ? 'Edit Clues' : 'Add Clues'}
              </button>
              {hasAnyClues && (
                <button
                  type="button"
                  onClick={() => {
                    onClearClues();
                    setShowClueInputs(false);
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition hover:opacity-80"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-color)',
                    color: 'var(--text-muted)',
                  }}
                >
                  <X className="h-3 w-3" />
                  Clear
                </button>
              )}
            </div>
          </div>

          {(cluesPanelOpen || hasAnyClues) && (
            <div className="mt-3 space-y-3 border-t pt-3" style={{ borderColor: 'var(--border-color)' }}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  Put a <strong>Movie</strong>, <strong>Country</strong>, <strong>Artist</strong>, or custom clue on each bingo square while keeping the real song title for the Caller Board.
                </p>
                <button
                  type="button"
                  onClick={() => setShowClueInputs((v) => !v)}
                  className="rounded-lg border px-2.5 py-1 text-[11px] font-semibold"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-color)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {showClueInputs ? 'Hide Boxes' : 'Edit Boxes'}
                </button>
              </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              type="text"
              value={cluePrompt}
              onChange={(e) => setCluePrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && cluePrompt.trim()) {
                  onGenerateClues(cluePrompt.trim());
                  setShowClueInputs(true);
                }
              }}
              placeholder='Clue theme (e.g. "Movie", "Country", "TV Show", "Decade")'
              className="flex-1 rounded-xl border px-3.5 py-2 text-xs focus:outline-none"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-color)',
                color: 'var(--text-primary)',
              }}
            />
            <button
              type="button"
              disabled={cluesLoading || !cluePrompt.trim()}
              onClick={() => {
                onGenerateClues(cluePrompt.trim());
                setShowClueInputs(true);
              }}
              className="studio-pill-shadow inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition hover:opacity-90 disabled:opacity-50"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-contrast)',
              }}
            >
              {cluesLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Wand2 className="h-3.5 w-3.5" />
              )}
              {cluesLoading ? 'Generating...' : 'Generate Clues (AI)'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span style={{ color: 'var(--text-muted)' }}>Quick fill:</span>
            <button
              type="button"
              onClick={() => {
                onFillArtistClues();
                setShowClueInputs(true);
              }}
              className="rounded-lg border px-2.5 py-1 font-semibold transition hover:opacity-80"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-color)',
                color: 'var(--text-primary)',
              }}
            >
              Artist (Instant)
            </button>
            {['Movie', 'Country', 'Decade', 'TV Show'].map((preset) => (
              <button
                key={preset}
                type="button"
                disabled={cluesLoading}
                onClick={() => {
                  setCluePrompt(preset);
                  onGenerateClues(preset);
                  setShowClueInputs(true);
                }}
                className="rounded-lg border px-2.5 py-1 font-semibold transition hover:opacity-80 disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-color)',
                  color: 'var(--text-primary)',
                }}
              >
                {preset}
              </button>
            ))}
            {hasAnyClues && clueLabel && (
              <span className="ml-auto font-semibold" style={{ color: 'var(--accent)' }}>
                Active clue: {clueLabel}
              </span>
            )}
          </div>

          {cluesError && (
            <div
              className="rounded-xl border px-3.5 py-2 text-xs font-medium"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--accent)',
                color: 'var(--text-primary)',
              }}
            >
              {cluesError}
            </div>
          )}
            </div>
          )}
        </section>
      )}

      {/* 5-Column Category Grid */}
      {totalAssigned > 0 ? (
        <>
          <div className="flex gap-1.5 overflow-x-auto pb-1 xl:hidden">
            <button
              type="button"
              onClick={() => setMobileColFilter('all')}
              className="shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold transition"
              style={
                mobileColFilter === 'all'
                  ? {
                      backgroundColor: 'var(--accent)',
                      color: 'var(--accent-contrast)',
                      borderColor: 'var(--accent)',
                    }
                  : {
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--text-secondary)',
                      borderColor: 'var(--border-color)',
                    }
              }
            >
              All ({totalAssigned})
            </button>
            {columns.map((col, idx) => (
              <button
                key={col.id}
                type="button"
                onClick={() => setMobileColFilter(idx)}
                className={`cat-accent-${idx} shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold transition`}
                style={
                  mobileColFilter === idx
                    ? {
                        backgroundColor: 'var(--cat-color)',
                        color: 'var(--cat-contrast)',
                        borderColor: 'var(--cat-color)',
                      }
                    : {
                        backgroundColor: 'var(--bg-surface)',
                        color: 'var(--text-secondary)',
                        borderColor: 'var(--border-color)',
                      }
                }
              >
                {col.name}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-5">
          {columns.map((col, colIdx) => {
            const startNum = colStartNumbers[colIdx];
            const endNum = startNum + col.tracks.length - 1;
            const hiddenOnMobile = mobileColFilter !== 'all' && mobileColFilter !== colIdx;

            return (
              <div
                key={col.id}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragInfo && dragInfo.colIdx !== colIdx) {
                    onMoveTrack(dragInfo.colIdx, dragInfo.trackIdx, colIdx);
                  }
                  setDragInfo(null);
                }}
                className={`studio-card cat-accent-${colIdx} flex flex-col overflow-hidden ${
                  hiddenOnMobile ? 'hidden xl:flex' : ''
                }`}
              >
                {/* Top Color Accent Rule */}
                <div className="h-1.5 w-full" style={{ backgroundColor: 'var(--cat-color)' }} />

                <div
                  className="border-b p-3.5"
                  style={{ borderColor: 'var(--border-color)' }}
                >
                  <div className="mb-1.5 flex items-center justify-between text-[10px] font-bold tracking-wider uppercase">
                    <span style={{ color: 'var(--cat-color)' }}>Column {colIdx + 1}</span>
                    <span
                      className="font-mono-num rounded-full px-2 py-0.5"
                      style={{
                        backgroundColor: 'var(--cat-bg)',
                        color: 'var(--cat-color)',
                      }}
                    >
                      {col.tracks.length > 0 ? `${startNum}–${endNum}` : 'Empty'} ({col.tracks.length}/{SONGS_PER_CATEGORY})
                    </span>
                  </div>
                  <input
                    type="text"
                    value={col.name}
                    onChange={(e) => onRenameCategory(colIdx, e.target.value)}
                    aria-label={`Category ${colIdx + 1} name`}
                    className="font-display w-full rounded-lg border border-transparent px-2 py-1 text-base font-bold transition focus:outline-none"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </div>

                <div className="flex-1 space-y-1.5 p-2.5">
                  {col.tracks.map((track, trackIdx) => {
                    const songNumber = startNum + trackIdx;
                    const isPlaying = playingPreviewId === track.id;

                    return (
                      <div
                        key={track.id}
                        draggable
                        onDragStart={() => setDragInfo({ colIdx, trackIdx })}
                        onDragEnd={() => setDragInfo(null)}
                        className="group flex items-start gap-2 rounded-xl border p-2 text-xs transition"
                        style={{
                          backgroundColor: 'var(--bg-subtle)',
                          borderColor: 'var(--border-color)',
                        }}
                      >
                        <div className="mt-0.5 flex items-center gap-1">
                          <GripVertical
                            className="h-3.5 w-3.5 cursor-grab opacity-40 group-hover:opacity-90"
                            style={{ color: 'var(--text-muted)' }}
                          />
                          <span
                            className="font-mono-num inline-flex h-5 w-6 items-center justify-center rounded text-[11px] font-bold"
                            style={{
                              backgroundColor: 'var(--cat-bg)',
                              color: 'var(--cat-color)',
                            }}
                          >
                            {String(songNumber).padStart(2, '0')}
                          </span>
                        </div>

                        <div className="min-w-0 flex-1">
                          <p
                            className="truncate font-semibold"
                            style={{ color: 'var(--text-primary)' }}
                            title={track.title}
                          >
                            {track.title}
                          </p>
                          <p
                            className="truncate text-[11px]"
                            style={{ color: 'var(--text-secondary)' }}
                            title={track.artist}
                          >
                            {track.artist}
                          </p>
                          {(showClueInputs || track.clue) && (
                            <input
                              type="text"
                              value={track.clue ?? ''}
                              onChange={(e) =>
                                onUpdateTrackClue(colIdx, trackIdx, e.target.value)
                              }
                              placeholder="Card clue (e.g. Movie / Country)"
                              className="mt-1 w-full rounded-md border px-2 py-0.5 text-[11px] font-medium focus:outline-none"
                              style={{
                                backgroundColor: 'var(--bg-surface)',
                                borderColor: 'var(--cat-color)',
                                color: 'var(--text-primary)',
                              }}
                            />
                          )}
                        </div>

                        <div className="flex shrink-0 items-center gap-0.5">
                          {track.previewUrl && (
                            <button
                              type="button"
                              onClick={() => onTogglePreview(track)}
                              title={isPlaying ? 'Pause 30s preview' : 'Play 30s preview'}
                              className="rounded-lg p-1 transition"
                              style={
                                isPlaying
                                  ? {
                                      backgroundColor: 'var(--cat-color)',
                                      color: 'var(--cat-contrast)',
                                    }
                                  : { color: 'var(--text-muted)' }
                              }
                            >
                              {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                            </button>
                          )}
                          <select
                            aria-label={`Move ${track.title} to category`}
                            value={colIdx}
                            onChange={(e) => onMoveTrack(colIdx, trackIdx, Number(e.target.value))}
                            title="Move to another category"
                            className="w-5 cursor-pointer appearance-none rounded bg-transparent text-center text-[11px] focus:outline-none"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            {columns.map((targetCol, targetIdx) => (
                              <option key={targetCol.id} value={targetIdx}>
                                → {targetCol.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
        </>
      ) : (
        <div
          className="studio-card flex flex-col items-center justify-center border-dashed py-16 text-center"
          style={{ borderColor: 'var(--border-color)' }}
        >
          <div
            className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
          >
            <Disc3 className="h-7 w-7" />
          </div>
          <h3 className="font-display text-xl font-bold">Ready for your playlist</h3>
          <p className="mt-1.5 max-w-md text-sm" style={{ color: 'var(--text-secondary)' }}>
            Paste any public Spotify playlist URL above, or pick one of the{' '}
            <span className="font-semibold" style={{ color: 'var(--accent)' }}>
              Quick-Load Playlists
            </span>{' '}
            to auto-build your 5×12 Music Bingo board.
          </p>
          <p
            className="mt-3 flex items-center gap-1.5 text-xs"
            style={{ color: 'var(--text-muted)' }}
          >
            <ArrowRightLeft className="h-3.5 w-3.5" />
            Rename any column or drag songs between categories once loaded.
          </p>
        </div>
      )}
    </div>
  );
};
