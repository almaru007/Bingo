import { useEffect, useMemo, useRef, useState } from 'react';
import { Disc3, Grid3X3, ListMusic, Palette, Radio } from 'lucide-react';
import { BingoCards } from './components/BingoCards';
import { ChristmasBackdrop } from './components/ChristmasBackdrop';
import { DuelView } from './components/DuelView';
import { HostTracker } from './components/HostTracker';
import { PlayerView } from './components/PlayerView';
import { PlaylistSetup } from './components/PlaylistSetup';
import { Ps2Backdrop } from './components/Ps2Backdrop';
import type { CategoryColumn, PlaylistResponse, SavedPlaylist, Track } from './types';
import { parsePlayerSessionFromUrl } from './utils/shareLink';
import {
  autoCategorizeTracks,
  DEFAULT_ROWS_PER_CATEGORY,
  getNumberedTracks,
  parseManualTrackList,
  selectUpTo60Tracks,
  shuffleArray,
} from './utils/categorize';

type Tab = 'setup' | 'tracker' | 'cards';
type Theme = 'vinyl' | '90s' | 'pro' | 'xmas';

const THEMES: { id: Theme; label: string; dot: string }[] = [
  { id: 'vinyl', label: 'Vinyl', dot: '#1ed760' },
  { id: '90s', label: '90s', dot: '#5b47fb' },
  { id: 'pro', label: 'Titanium', dot: '#d4d4d8' },
  { id: 'xmas', label: 'Xmas', dot: '#dc2626' },
];

const HOST_STORAGE_KEY = 'music-bingo-host-v1';
const SAVED_PLAYLISTS_KEY = 'music-bingo-saved-playlists-v1';

function loadSavedPlaylists(): SavedPlaylist[] {
  try {
    const raw = localStorage.getItem(SAVED_PLAYLISTS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

interface StoredHostState {
  playlistUrl: string;
  playlistName: string;
  allTracks: Track[];
  skippedUnplayable: number;
  selectionMode: 'first' | 'random';
  rowsPerCategory: 5 | 7 | 10;
  columns: CategoryColumn[];
  calledNumbers: number[];
  clueLabel?: string;
}

function loadHostState(): Partial<StoredHostState> {
  try {
    const raw = localStorage.getItem(HOST_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as StoredHostState) : {};
  } catch {
    return {};
  }
}

export function App() {
  const duelCode = useMemo(() => {
    const raw = new URLSearchParams(window.location.search).get('duel');
    return raw ? raw.trim() : null;
  }, []);
  const playerSession = useMemo(() => parsePlayerSessionFromUrl(), []);
  const savedHost = useMemo(() => loadHostState(), []);
  const [theme, setTheme] = useState<Theme>(playerSession?.theme ?? 'vinyl');
  const [activeTab, setActiveTab] = useState<Tab>('setup');
  const [cardMode, setCardMode] = useState<'duel' | 'solo' | 'print'>('duel');
  const [playlistUrl, setPlaylistUrl] = useState(savedHost.playlistUrl ?? '');
  const [playlistName, setPlaylistName] = useState(savedHost.playlistName ?? 'My Music Bingo');
  const [savedPlaylists, setSavedPlaylists] = useState<SavedPlaylist[]>(() => loadSavedPlaylists());
  const [allTracks, setAllTracks] = useState<Track[]>(savedHost.allTracks ?? []);
  const [skippedUnplayable, setSkippedUnplayable] = useState<number>(
    savedHost.skippedUnplayable ?? 0
  );
  const [selectionMode, setSelectionMode] = useState<'first' | 'random'>(
    savedHost.selectionMode ?? 'random'
  );
  const [rowsPerCategory, setRowsPerCategory] = useState<5 | 7 | 10>(
    savedHost.rowsPerCategory ?? DEFAULT_ROWS_PER_CATEGORY
  );
  const [columns, setColumns] = useState<CategoryColumn[]>(savedHost.columns ?? []);
  const [calledNumbers, setCalledNumbers] = useState<number[]>(savedHost.calledNumbers ?? []);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [clueLabel, setClueLabel] = useState(savedHost.clueLabel ?? '');
  const [cluesLoading, setCluesLoading] = useState(false);
  const [cluesError, setCluesError] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playingPreviewId, setPlayingPreviewId] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    if (playerSession) return;
    try {
      const payload: StoredHostState = {
        playlistUrl,
        playlistName,
        allTracks,
        skippedUnplayable,
        selectionMode,
        rowsPerCategory,
        columns,
        calledNumbers,
        clueLabel,
      };
      localStorage.setItem(HOST_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [
    playerSession,
    playlistUrl,
    playlistName,
    allTracks,
    skippedUnplayable,
    selectionMode,
    rowsPerCategory,
    columns,
    calledNumbers,
    clueLabel,
  ]);

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
    };
  }, []);

  const applyTracks = (
    tracks: Track[],
    mode: 'first' | 'random',
    rows: 5 | 7 | 10 = rowsPerCategory
  ) => {
    const selected = selectUpTo60Tracks(tracks, mode, rows * 5);
    setColumns(autoCategorizeTracks(selected, rows));
    setCalledNumbers([]);
  };

  const handleSelectionModeChange = (mode: 'first' | 'random') => {
    setSelectionMode(mode);
    if (allTracks.length > 0) {
      applyTracks(allTracks, mode, rowsPerCategory);
    }
  };

  const handleRowsPerCategoryChange = (rows: 5 | 7 | 10) => {
    setRowsPerCategory(rows);
    if (allTracks.length > 0) {
      applyTracks(allTracks, selectionMode, rows);
    }
  };

  useEffect(() => {
    try {
      localStorage.setItem(SAVED_PLAYLISTS_KEY, JSON.stringify(savedPlaylists));
    } catch {
      // Ignore storage quota errors
    }
  }, [savedPlaylists]);

  const handleRemoveSavedPlaylist = (id: string) => {
    setSavedPlaylists((prev) => prev.filter((p) => p.id !== id));
  };

  const syncPlaylistToUrl = (playlistId: string) => {
    if (playerSession) return;
    const url = new URL(window.location.href);
    url.searchParams.delete('play');
    url.searchParams.set('playlist', playlistId);
    window.history.replaceState({}, '', url.toString());
  };

  // If someone opens the home page URL with ?playlist=<id>, auto-load it
  useEffect(() => {
    if (playerSession) return;
    const params = new URLSearchParams(window.location.search);
    const sharedPlaylistId = params.get('playlist');
    if (sharedPlaylistId) {
      const targetUrl = `https://open.spotify.com/playlist/${sharedPlaylistId}`;
      setPlaylistUrl(targetUrl);
      handleFetchPlaylist(targetUrl);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleFetchPlaylist = async (urlOverride?: string) => {
    const target = (urlOverride ?? playlistUrl).trim();
    if (!target) {
      setError('Please enter a Spotify playlist URL or ID.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/playlist?url=${encodeURIComponent(target)}`);
      const data: PlaylistResponse & { error?: string } = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to fetch playlist.');
      }

      const name = data.name || 'Spotify Playlist';
      const canonicalUrl = `https://open.spotify.com/playlist/${data.id}`;
      setPlaylistName(name);
      setPlaylistUrl(canonicalUrl);
      setAllTracks(data.tracks);
      setSkippedUnplayable(data.skippedUnplayable ?? 0);
      applyTracks(data.tracks, selectionMode);
      syncPlaylistToUrl(data.id);

      setSavedPlaylists((prev) => {
        const filtered = prev.filter((p) => p.id !== data.id);
        return [{ id: data.id, name, url: canonicalUrl, trackCount: data.tracks.length }, ...filtered].slice(
          0,
          12
        );
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load playlist.');
    } finally {
      setLoading(false);
    }
  };

  const handleGeneratePlaylist = async (themePrompt: string) => {
    const trimmed = themePrompt.trim();
    if (!trimmed) {
      setError('Please enter a theme (e.g. "Locations", "Movies", "Countries").');
      return;
    }

    setLoading(true);
    setError(null);
    setCluesError(null);
    try {
      const res = await fetch('/api/generate-playlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ theme: trimmed }),
      });
      const data: PlaylistResponse & { error?: string } = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to generate playlist.');
      }

      setPlaylistName(data.name || `${trimmed} (AI Bingo)`);
      setAllTracks(data.tracks);
      setSkippedUnplayable(data.skippedUnplayable ?? 0);
      setClueLabel(data.clueLabel || trimmed);
      applyTracks(data.tracks, selectionMode);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate playlist.');
    } finally {
      setLoading(false);
    }
  };

  const handleImportManual = (text: string) => {
    const parsed = parseManualTrackList(text);
    if (parsed.length === 0) {
      setError('No songs found in the pasted text.');
      return;
    }
    setError(null);
    setPlaylistName('Custom Song List');
    setAllTracks(parsed);
    setSkippedUnplayable(0);
    applyTracks(parsed, 'first');
  };

  const handleRecategorize = () => {
    const currentTracks = columns.flatMap((c) => c.tracks);
    setColumns(autoCategorizeTracks(currentTracks, rowsPerCategory));
    setCalledNumbers([]);
  };

  const handleShuffleColumns = () => {
    const currentTracks = shuffleArray(columns.flatMap((c) => c.tracks));
    const total = currentTracks.length;
    const base = Math.floor(total / 5);
    const rem = total % 5;
    let offset = 0;
    const nextCols = columns.map((col, idx) => {
      const count = Math.min(rowsPerCategory, base + (idx < rem ? 1 : 0));
      const slice = currentTracks.slice(offset, offset + count);
      offset += count;
      return { ...col, tracks: slice };
    });
    setColumns(nextCols);
    setCalledNumbers([]);
  };

  const handleRenameCategory = (colIndex: number, name: string) => {
    setColumns((prev) =>
      prev.map((col, idx) => (idx === colIndex ? { ...col, name } : col))
    );
  };

  const handleMoveTrack = (fromCol: number, fromIdx: number, toCol: number) => {
    if (fromCol === toCol) return;
    setColumns((prev) => {
      const next = prev.map((c) => ({ ...c, tracks: [...c.tracks] }));
      const [moved] = next[fromCol].tracks.splice(fromIdx, 1);
      if (!moved) return prev;
      if (next[toCol].tracks.length >= rowsPerCategory) {
        const swapped = next[toCol].tracks.pop();
        if (swapped) next[fromCol].tracks.push(swapped);
      }
      next[toCol].tracks.push(moved);
      return next;
    });
  };

  const handleUpdateTrackClue = (colIdx: number, trackIdx: number, clue: string) => {
    setColumns((prev) =>
      prev.map((col, cI) =>
        cI !== colIdx
          ? col
          : {
              ...col,
              tracks: col.tracks.map((t, tI) => (tI !== trackIdx ? t : { ...t, clue })),
            }
      )
    );
  };

  const handleFillArtistClues = () => {
    setCluesError(null);
    setClueLabel('Artist');
    setColumns((prev) =>
      prev.map((col) => ({
        ...col,
        tracks: col.tracks.map((t) => ({ ...t, clue: t.artist })),
      }))
    );
  };

  const handleClearClues = () => {
    setCluesError(null);
    setClueLabel('');
    setColumns((prev) =>
      prev.map((col) => ({
        ...col,
        tracks: col.tracks.map((t) => ({ ...t, clue: undefined })),
      }))
    );
  };

  const handleGenerateClues = async (prompt: string) => {
    const flatTracks = columns.flatMap((col) =>
      col.tracks.map((t) => ({ id: t.id, title: t.title, artist: t.artist }))
    );
    if (flatTracks.length === 0) return;

    setCluesLoading(true);
    setCluesError(null);
    try {
      const res = await fetch('/api/clues', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, tracks: flatTracks }),
      });
      const data: { clues?: string[]; error?: string } = await res.json();
      if (!res.ok || !Array.isArray(data.clues)) {
        throw new Error(data.error || 'Failed to generate clues.');
      }

      let offset = 0;
      setColumns((prev) =>
        prev.map((col) => ({
          ...col,
          tracks: col.tracks.map((t) => ({
            ...t,
            clue: data.clues?.[offset++] || t.clue || '',
          })),
        }))
      );
      setClueLabel(prompt);
    } catch (err) {
      setCluesError(err instanceof Error ? err.message : 'Failed to generate clues.');
    } finally {
      setCluesLoading(false);
    }
  };

  const handleToggleCall = (num: number) => {
    setCalledNumbers((prev) =>
      prev.includes(num) ? prev.filter((n) => n !== num) : [...prev, num]
    );
  };

  const playTrackPreview = (track: Track) => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (!track.previewUrl) {
      setPlayingPreviewId(null);
      return;
    }
    const audio = new Audio(track.previewUrl);
    audio.onended = () => setPlayingPreviewId(null);
    audio.play().catch(() => setPlayingPreviewId(null));
    audioRef.current = audio;
    setPlayingPreviewId(track.id);
  };

  const handleCallRandom = () => {
    const numbered = getNumberedTracks(columns);
    const remaining = numbered.filter((t) => !calledNumbers.includes(t.number));
    if (remaining.length === 0) return;
    const pick = remaining[Math.floor(Math.random() * remaining.length)];
    setCalledNumbers((prev) => [...prev, pick.number]);
    playTrackPreview(pick);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'ArrowRight' || e.key === 'MediaTrackNext') {
        if (playerSession || activeTab === 'cards' || columns.length === 0) return;
        e.preventDefault();
        handleCallRandom();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleTogglePreview = (track: Track) => {
    if (!track.previewUrl) return;
    if (playingPreviewId === track.id) {
      audioRef.current?.pause();
      setPlayingPreviewId(null);
      return;
    }
    playTrackPreview(track);
  };

  return (
    <div className="relative min-h-screen">
      {theme === 'pro' && <Ps2Backdrop />}
      {theme === 'xmas' && <ChristmasBackdrop />}
      {/* Clean Streamlined Header */}
      <header
        className="no-print relative z-10 border-b"
        style={{
          borderColor: 'var(--border-color)',
          backgroundColor: 'var(--bg-surface)',
        }}
      >
        <div className="mx-auto max-w-6xl px-4 py-3 sm:px-6">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            {/* Brand + Compact Theme Switcher on Mobile */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div
                  className="studio-pill-shadow flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-contrast)',
                    borderColor: 'var(--border-strong)',
                  }}
                >
                  <Disc3 className="h-5 w-5" />
                </div>
                <h1 className="font-display text-lg font-bold tracking-tight sm:text-xl">
                  Music Bingo
                </h1>
              </div>

              {/* Mobile Theme Switcher */}
              <div
                className="flex items-center gap-1 rounded-xl border p-1 md:hidden"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-color)',
                }}
                title="Switch theme"
              >
                {THEMES.map((t) => {
                  const active = theme === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTheme(t.id)}
                      aria-label={`${t.label} theme`}
                      className="inline-flex items-center justify-center rounded-lg p-1.5 transition"
                      style={
                        active
                          ? {
                              backgroundColor: 'var(--bg-surface)',
                              border: '1px solid var(--border-color)',
                            }
                          : undefined
                      }
                    >
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: t.dot }} />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Plain-English 3-Step Navigation + Desktop Theme Switcher */}
            <div className="flex items-center justify-between gap-3">
              {!playerSession && !duelCode ? (
                <nav
                  className="grid w-full grid-cols-3 gap-1 rounded-xl border p-1 md:flex md:w-auto"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-color)',
                  }}
                >
                  {[
                    { id: 'setup' as const, label: '1. Music', icon: ListMusic },
                    { id: 'cards' as const, label: '2. Play', icon: Grid3X3 },
                    { id: 'tracker' as const, label: '3. Call Songs', icon: Radio },
                  ].map(({ id, label, icon: Icon }) => {
                    const active = activeTab === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setActiveTab(id)}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition"
                        style={
                          active
                            ? {
                                backgroundColor: 'var(--accent)',
                                color: 'var(--accent-contrast)',
                                boxShadow: 'var(--shadow-pop)',
                              }
                            : {
                                color: 'var(--text-secondary)',
                              }
                        }
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{label}</span>
                      </button>
                    );
                  })}
                </nav>
              ) : (
                <a
                  href={window.location.pathname}
                  className="rounded-xl border px-3 py-1.5 text-xs font-semibold transition hover:opacity-80"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-color)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  Create Your Own
                </a>
              )}

              {/* Desktop Theme Switcher */}
              <div
                className="hidden items-center gap-1 rounded-xl border p-1 md:flex"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-color)',
                }}
                title="Switch theme"
              >
                <Palette className="ml-1.5 h-3.5 w-3.5" style={{ color: 'var(--text-muted)' }} />
                {THEMES.map((t) => {
                  const active = theme === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTheme(t.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition"
                      style={
                        active
                          ? {
                              backgroundColor: 'var(--bg-surface)',
                              color: 'var(--text-primary)',
                              border: '1px solid var(--border-color)',
                            }
                          : { color: 'var(--text-muted)' }
                      }
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: t.dot }}
                      />
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 mx-auto max-w-6xl px-4 py-5 sm:px-6 sm:py-7">
        {duelCode ? (
          <DuelView
            roomCode={duelCode}
            isHost={false}
            onThemeSync={(t) => setTheme(t)}
          />
        ) : playerSession ? (
          <PlayerView session={playerSession} />
        ) : (
          <>
            {activeTab === 'setup' && (
          <PlaylistSetup
            playlistUrl={playlistUrl}
            setPlaylistUrl={setPlaylistUrl}
            playlistName={playlistName}
            allTracksCount={allTracks.length}
            skippedUnplayable={skippedUnplayable}
            selectionMode={selectionMode}
            setSelectionMode={handleSelectionModeChange}
            rowsPerCategory={rowsPerCategory}
            setRowsPerCategory={handleRowsPerCategoryChange}
            columns={columns}
            loading={loading}
            error={error}
            savedPlaylists={savedPlaylists}
            onRemoveSavedPlaylist={handleRemoveSavedPlaylist}
            onFetchPlaylist={handleFetchPlaylist}
            onGeneratePlaylist={handleGeneratePlaylist}
            onImportManual={handleImportManual}
            onRecategorize={handleRecategorize}
            onShuffleColumns={handleShuffleColumns}
            onRenameCategory={handleRenameCategory}
            onMoveTrack={handleMoveTrack}
            onUpdateTrackClue={handleUpdateTrackClue}
            onGenerateClues={handleGenerateClues}
            onFillArtistClues={handleFillArtistClues}
            onClearClues={handleClearClues}
            cluesLoading={cluesLoading}
            cluesError={cluesError}
            clueLabel={clueLabel}
            playingPreviewId={playingPreviewId}
            onTogglePreview={handleTogglePreview}
            onStartDuel={() => {
              setCardMode('duel');
              setActiveTab('cards');
            }}
            onStartSolo={() => {
              setCardMode('solo');
              setActiveTab('cards');
            }}
            onStartPrint={() => {
              setCardMode('print');
              setActiveTab('cards');
            }}
            onOpenCaller={() => setActiveTab('tracker')}
          />
        )}

        {activeTab === 'tracker' && (
          <HostTracker
            columns={columns}
            calledNumbers={calledNumbers}
            onToggleCall={handleToggleCall}
            onCallRandom={handleCallRandom}
            onUndoLast={() => setCalledNumbers((prev) => prev.slice(0, -1))}
            onResetCalls={() => setCalledNumbers([])}
            playingPreviewId={playingPreviewId}
            onTogglePreview={handleTogglePreview}
            onGoToMusic={() => setActiveTab('setup')}
          />
        )}

        {activeTab === 'cards' && (
          <BingoCards
            columns={columns}
            playlistName={playlistName}
            theme={theme}
            initialMode={cardMode}
            onGoToMusic={() => setActiveTab('setup')}
          />
        )}
          </>
        )}
      </main>
    </div>
  );
}

export default App;
