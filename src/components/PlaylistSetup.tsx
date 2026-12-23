import React, { useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  ChevronDown,
  ChevronUp,
  Disc3,
  GripVertical,
  Headphones,
  Loader2,
  Music2,
  Pause,
  Play,
  Printer,
  Radio,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  Users,
  Wand2,
  X,
} from 'lucide-react';
import type { CategoryColumn, SavedPlaylist, Track } from '../types';

interface PlaylistSetupProps {
  playlistUrl: string;
  setPlaylistUrl: (url: string) => void;
  playlistName: string;
  allTracksCount: number;
  skippedUnplayable?: number;
  selectionMode: 'first' | 'random';
  setSelectionMode: (mode: 'first' | 'random') => void;
  rowsPerCategory: 5 | 7 | 10;
  setRowsPerCategory: (rows: 5 | 7 | 10) => void;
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
  onStartPrint?: () => void;
  onOpenCaller?: () => void;
}

const PRESET_PLAYLISTS: { label: string; emoji: string; url: string }[] = [
  {
    label: "All Out 80's",
    emoji: '📼',
    url: 'https://open.spotify.com/playlist/37i9dQZF1DX4UtSsGT1Sbe?si=67021bd378b54f77',
  },
  {
    label: "90's Hits",
    emoji: '💿',
    url: 'https://open.spotify.com/playlist/37i9dQZF1DXbTxeAdrVG2l?si=842d8d6d4db146ee',
  },
  {
    label: "00's Hits",
    emoji: '🎧',
    url: 'https://open.spotify.com/playlist/37i9dQZF1DX4o1oenSJRJd?si=1fc523e3e03648e9',
  },
  {
    label: 'Movies',
    emoji: '🎬',
    url: 'https://open.spotify.com/playlist/49XoAoNA0ISh1JbRjDp0vA?si=ae0ee52ae80a4d4d',
  },
  {
    label: 'Christmas',
    emoji: '🎄',
    url: 'https://open.spotify.com/playlist/4XESnLs7GoiJZwJkMm4NN7?si=6db157f64f6a4846',
  },
];

type InputSourceTab = 'spotify' | 'ai' | 'paste';

export const PlaylistSetup: React.FC<PlaylistSetupProps> = ({
  playlistUrl,
  setPlaylistUrl,
  playlistName,
  allTracksCount,
  skippedUnplayable = 0,
  selectionMode,
  setSelectionMode,
  rowsPerCategory,
  setRowsPerCategory,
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
  onStartPrint,
  onOpenCaller,
}) => {
  const [sourceTab, setSourceTab] = useState<InputSourceTab>('spotify');
  const [manualText, setManualText] = useState('');
  const [aiTheme, setAiTheme] = useState('');
  const [cluePrompt, setCluePrompt] = useState('');
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [showClueInputs, setShowClueInputs] = useState(false);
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
    <div className="space-y-5">
      {/* STEP 1: Pick Your Music (Simple, Friendly, Zero Clutter) */}
      <section className="studio-card space-y-5 p-5 sm:p-6">
        <div>
          <p
            className="text-[11px] font-bold tracking-widest uppercase"
            style={{ color: 'var(--accent)' }}
          >
            Step 1 — Pick Your Music
          </p>
          <h2 className="font-display mt-0.5 text-xl font-bold sm:text-2xl">
            Choose a playlist to start
          </h2>
        </div>

        {/* Ready-to-Play Presets FIRST (1 tap for anyone!) */}
        <div className="space-y-2">
          <p
            className="text-[11px] font-bold tracking-wider uppercase"
            style={{ color: 'var(--text-muted)' }}
          >
            Ready-to-Play Playlists
          </p>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            {PRESET_PLAYLISTS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                disabled={loading}
                onClick={() => {
                  setPlaylistUrl(preset.url);
                  onFetchPlaylist(preset.url);
                }}
                className="inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold transition hover:opacity-85 disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-color)',
                  color: 'var(--text-primary)',
                }}
              >
                <span aria-hidden="true">{preset.emoji}</span>
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* Saved Playlists (if any) */}
        {savedPlaylists.length > 0 && (
          <div className="space-y-2">
            <p
              className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wider uppercase"
              style={{ color: 'var(--text-muted)' }}
            >
              <Bookmark className="h-3 w-3" />
              Your Recent Playlists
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
                    className="px-3 py-2 transition hover:opacity-80 disabled:opacity-50"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {saved.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveSavedPlaylist(saved.id)}
                    title={`Remove ${saved.name}`}
                    className="border-l px-2 py-2 transition hover:opacity-80"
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

        {/* Or Bring Your Own Music — Clean 3-Tab Switcher (No Stacked Forms!) */}
        <div className="space-y-3 border-t pt-4" style={{ borderColor: 'var(--border-color)' }}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className="text-[11px] font-bold tracking-wider uppercase"
              style={{ color: 'var(--text-muted)' }}
            >
              Or use your own
            </span>
            <div
              className="inline-flex rounded-xl border p-0.5 text-xs font-bold"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-color)',
              }}
            >
              {[
                { id: 'spotify' as const, label: 'Spotify Link', icon: Disc3 },
                { id: 'ai' as const, label: 'Make by Theme', icon: Wand2 },
                { id: 'paste' as const, label: 'Paste List', icon: Upload },
              ].map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSourceTab(id)}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition"
                  style={
                    sourceTab === id
                      ? { backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }
                      : { color: 'var(--text-secondary)' }
                  }
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              ))}
            </div>
          </div>

          {sourceTab === 'spotify' && (
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={playlistUrl}
                onChange={(e) => setPlaylistUrl(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && onFetchPlaylist()}
                placeholder="Paste any public Spotify playlist link..."
                className="flex-1 rounded-xl border px-4 py-2.5 text-sm focus:outline-none"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-color)',
                  color: 'var(--text-primary)',
                }}
              />
              <button
                type="button"
                onClick={() => onFetchPlaylist()}
                disabled={loading}
                className="studio-pill-shadow inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold transition hover:opacity-90 disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-contrast)',
                }}
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Disc3 className="h-4 w-4" />}
                {loading ? 'Loading...' : 'Load'}
              </button>
            </div>
          )}

          {sourceTab === 'ai' && (
            <div className="space-y-2.5">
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
                  placeholder='Type any theme (e.g. "Locations", "90s Movies", "Countries")'
                  className="flex-1 rounded-xl border px-4 py-2.5 text-sm focus:outline-none"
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
                  className="studio-pill-shadow inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold transition hover:opacity-90 disabled:opacity-50"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-contrast)',
                  }}
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4" />
                  )}
                  {loading ? 'Creating...' : 'Create Playlist'}
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span style={{ color: 'var(--text-muted)' }}>Ideas:</span>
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
          )}

          {sourceTab === 'paste' && (
            <div className="space-y-2.5">
              <textarea
                rows={4}
                value={manualText}
                onChange={(e) => setManualText(e.target.value)}
                placeholder={"Paste up to 60 songs, one per line:\nAfrica - TOTO\nTake On Me - a-ha"}
                className="w-full rounded-xl border p-3 text-sm focus:outline-none"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-color)',
                  color: 'var(--text-primary)',
                }}
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => onImportManual(manualText)}
                  className="studio-pill-shadow rounded-xl px-5 py-2 text-xs font-bold"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-contrast)',
                  }}
                >
                  Use These Songs
                </button>
              </div>
            </div>
          )}
        </div>

        {loading && (
          <div
            className="flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-semibold"
            style={{
              backgroundColor: 'var(--accent-soft)',
              borderColor: 'var(--accent)',
              color: 'var(--accent)',
            }}
          >
            <Loader2 className="h-4 w-4 animate-spin" />
            Checking songs and getting playable clips ready...
          </div>
        )}

        {error && (
          <div
            className="rounded-xl border px-4 py-2.5 text-sm font-medium"
            style={{
              backgroundColor: 'var(--accent-soft)',
              borderColor: 'var(--accent)',
              color: 'var(--text-primary)',
            }}
          >
            {error}
          </div>
        )}
      </section>

      {/* STEP 2: Ready to Play! (Lead with Clear Plain-English Game Modes) */}
      {totalAssigned > 0 && (
        <section className="studio-card space-y-4 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  color: 'var(--accent)',
                }}
              >
                <Music2 className="h-5 w-5" />
              </div>
              <div>
                <p
                  className="text-[11px] font-bold tracking-widest uppercase"
                  style={{ color: 'var(--accent)' }}
                >
                  Step 2 — Ready to Play
                </p>
                <h2 className="font-display text-xl font-bold leading-tight">{playlistName}</h2>
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  <strong className="font-mono-num">{totalAssigned}</strong> playable songs loaded
                  ({rowsPerCategory} per column)
                  {hasAnyClues && clueLabel ? ` • Clue mode: ${clueLabel}` : ''}
                  {skippedUnplayable > 0 ? ` • ${skippedUnplayable} unavailable skipped` : ''}
                </p>
              </div>
            </div>

            {/* Game Size Selector: 5, 7 (default), or 10 rows per column */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold uppercase" style={{ color: 'var(--text-muted)' }}>
                Songs / Col:
              </span>
              <div
                className="inline-flex rounded-xl border p-0.5 text-xs font-bold"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-color)',
                }}
              >
                {([5, 7, 10] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRowsPerCategory(r)}
                    className="rounded-lg px-2.5 py-1 transition"
                    style={
                      rowsPerCategory === r
                        ? { backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }
                        : { color: 'var(--text-secondary)' }
                    }
                  >
                    {r} ({r * 5})
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 3 Clear Ways to Play */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {onStartDuel && (
              <button
                type="button"
                onClick={onStartDuel}
                className="studio-pill-shadow flex flex-col justify-between gap-3 rounded-2xl border p-4 text-left transition hover:opacity-95"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-contrast)',
                  borderColor: 'var(--border-strong)',
                }}
              >
                <div className="flex items-center justify-between">
                  <Users className="h-5 w-5" />
                  <ArrowRight className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-base font-extrabold">Play Together (Live)</p>
                  <p className="mt-0.5 text-xs opacity-85">
                    Send one link so everyone plays &amp; hears the exact same song live.
                  </p>
                </div>
              </button>
            )}

            {onStartSolo && (
              <button
                type="button"
                onClick={onStartSolo}
                className="flex flex-col justify-between gap-3 rounded-2xl border p-4 text-left transition hover:opacity-90"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-color)',
                  color: 'var(--text-primary)',
                }}
              >
                <div className="flex items-center justify-between">
                  <Headphones className="h-5 w-5" style={{ color: 'var(--accent)' }} />
                  <ArrowRight className="h-4 w-4" style={{ color: 'var(--text-muted)' }} />
                </div>
                <div>
                  <p className="text-base font-extrabold">Play Solo</p>
                  <p className="mt-0.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
                    Play right now by yourself with auto-playing music clips.
                  </p>
                </div>
              </button>
            )}

            <div
              className="flex flex-col justify-between gap-3 rounded-2xl border p-4"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-color)',
                color: 'var(--text-primary)',
              }}
            >
              <div>
                <p className="text-base font-extrabold">Host In-Person</p>
                <p className="mt-0.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
                  Play in the same room using printed cards or a shared speaker.
                </p>
              </div>
              <div className="flex gap-2">
                {onOpenCaller && (
                  <button
                    type="button"
                    onClick={onOpenCaller}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition hover:opacity-80"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-color)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <Radio className="h-3.5 w-3.5" />
                    Call Songs
                  </button>
                )}
                {onStartPrint && (
                  <button
                    type="button"
                    onClick={onStartPrint}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition hover:opacity-80"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-color)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Print Cards
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* OPTIONAL WORKSHOP: Customize Songs, Categories & Clues (Tucked neatly away!) */}
      {totalAssigned > 0 && (
        <section className="studio-card p-4 sm:px-5">
          <button
            type="button"
            onClick={() => setCustomizeOpen((v) => !v)}
            className="flex w-full items-center justify-between gap-3 text-left"
          >
            <div className="flex flex-wrap items-center gap-2">
              <SlidersHorizontal className="h-4 w-4" style={{ color: 'var(--accent)' }} />
              <span className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                Customize Songs &amp; Clues
              </span>
              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                (Optional — add Movie/Country clues, shuffle, or edit song list)
              </span>
              {hasAnyClues && clueLabel && (
                <span
                  className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                >
                  Clues: {clueLabel}
                </span>
              )}
            </div>
            {customizeOpen ? (
              <ChevronUp className="h-4 w-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
            )}
          </button>

          {customizeOpen && (
            <div className="mt-4 space-y-5 border-t pt-4" style={{ borderColor: 'var(--border-color)' }}>
              {/* Deck Order Controls */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {allTracksCount > rowsPerCategory * 5 && (
                    <div
                      className="inline-flex rounded-xl border p-0.5 text-xs"
                      style={{
                        backgroundColor: 'var(--bg-subtle)',
                        borderColor: 'var(--border-color)',
                      }}
                    >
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
                        Random {rowsPerCategory * 5}
                      </button>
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
                        First {rowsPerCategory * 5}
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={onRecategorize}
                    className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition hover:opacity-80"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      borderColor: 'var(--border-color)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <Sparkles className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                    Auto-Sort
                  </button>

                  <button
                    type="button"
                    onClick={onShuffleColumns}
                    className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition hover:opacity-80"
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

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowClueInputs((v) => !v)}
                    className="rounded-xl border px-3 py-1.5 text-xs font-semibold"
                    style={{
                      backgroundColor: showClueInputs ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                      borderColor: showClueInputs ? 'var(--accent)' : 'var(--border-color)',
                      color: showClueInputs ? 'var(--accent)' : 'var(--text-primary)',
                    }}
                  >
                    {showClueInputs ? 'Hide Clue Boxes' : 'Edit Clues Manually'}
                  </button>
                  {hasAnyClues && (
                    <button
                      type="button"
                      onClick={() => {
                        onClearClues();
                        setShowClueInputs(false);
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold"
                      style={{
                        backgroundColor: 'var(--bg-subtle)',
                        borderColor: 'var(--border-color)',
                        color: 'var(--text-muted)',
                      }}
                    >
                      <X className="h-3 w-3" />
                      Clear Clues
                    </button>
                  )}
                </div>
              </div>

              {/* Quiz / Clue Generator */}
              <div
                className="space-y-2.5 rounded-xl border p-3.5"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-color)',
                }}
              >
                <p className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                  Want Quiz Bingo? Replace card titles with clues (Movie, Country, Artist...):
                </p>
                <div className="flex flex-col gap-2 sm:flex-row">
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
                    placeholder='e.g. "Movie", "Country", "TV Show", "Decade"'
                    className="flex-1 rounded-xl border px-3.5 py-2 text-xs focus:outline-none"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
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
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold disabled:opacity-50"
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
                    {cluesLoading ? 'Generating...' : 'Fill Clues (AI)'}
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
                    className="rounded-lg border px-2.5 py-1 font-semibold"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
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
                      className="rounded-lg border px-2.5 py-1 font-semibold disabled:opacity-50"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-color)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      {preset}
                    </button>
                  ))}
                </div>

                {cluesError && (
                  <div
                    className="rounded-xl border px-3 py-2 text-xs font-medium"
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

              {/* Mobile Column Filter Pills */}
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

              {/* 5-Column Song Board */}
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
                      <div className="h-1.5 w-full" style={{ backgroundColor: 'var(--cat-color)' }} />

                      <div
                        className="border-b p-3"
                        style={{ borderColor: 'var(--border-color)' }}
                      >
                        <div className="mb-1 flex items-center justify-between text-[10px] font-bold tracking-wider uppercase">
                          <span style={{ color: 'var(--cat-color)' }}>Column {colIdx + 1}</span>
                          <span
                            className="font-mono-num rounded-full px-2 py-0.5"
                            style={{
                              backgroundColor: 'var(--cat-bg)',
                              color: 'var(--cat-color)',
                            }}
                          >
                            {col.tracks.length > 0 ? `${startNum}–${endNum}` : 'Empty'} ({col.tracks.length}/{rowsPerCategory})
                          </span>
                        </div>
                        <input
                          type="text"
                          value={col.name}
                          onChange={(e) => onRenameCategory(colIdx, e.target.value)}
                          aria-label={`Category ${colIdx + 1} name`}
                          className="font-display w-full rounded-lg border border-transparent px-2 py-1 text-sm font-bold transition focus:outline-none"
                          style={{
                            backgroundColor: 'var(--bg-subtle)',
                            color: 'var(--text-primary)',
                          }}
                        />
                      </div>

                      <div className="flex-1 space-y-1.5 p-2">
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
                                    placeholder="Card clue..."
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
            </div>
          )}
        </section>
      )}
    </div>
  );
};
