import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Check,
  Eye,
  EyeOff,
  Headphones,
  Link2,
  Loader2,
  Menu,
  Pause,
  Play,
  Printer,
  RefreshCw,
  SkipForward,
  Sparkles,
  Star,
  Users,
  X,
} from 'lucide-react';
import type { BingoCard, CategoryColumn, NumberedTrack } from '../types';
import { generateBingoCard, generateBingoDeck, hasBingoWin } from '../utils/bingo';
import { getNumberedTracks, shuffleArray } from '../utils/categorize';
import { buildPlayerShareUrl } from '../utils/shareLink';
import { DuelView } from './DuelView';

interface BingoCardsProps {
  columns: CategoryColumn[];
  playlistName: string;
  theme: 'vinyl' | '90s' | 'pro' | 'xmas';
  initialMode?: 'duel' | 'solo' | 'print';
}

export const BingoCards: React.FC<BingoCardsProps> = ({
  columns,
  playlistName,
  theme,
  initialMode = 'duel',
}) => {
  const [mode, setMode] = useState<'duel' | 'solo' | 'print'>(initialMode);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);
  const [hostNickname, setHostNickname] = useState(() => {
    try {
      return localStorage.getItem('music-bingo-duel-name') || '';
    } catch {
      return '';
    }
  });
  const [duelRoom, setDuelRoom] = useState<{ code: string; hostSecret: string } | null>(null);
  const [creatingDuel, setCreatingDuel] = useState(false);
  const [duelError, setDuelError] = useState<string | null>(null);
  const [includeFree, setIncludeFree] = useState(true);
  const [showNumbers, setShowNumbers] = useState(true);
  const [showSongTitles, setShowSongTitles] = useState(true);
  const hasAnyClues = useMemo(
    () => columns.some((c) => c.tracks.some((t) => Boolean(t.clue?.trim()))),
    [columns]
  );
  const [showClues, setShowClues] = useState(hasAnyClues);
  const [showCategories, setShowCategories] = useState(false);

  // Auto-switch to Show Clues when clues are generated/added
  useEffect(() => {
    if (hasAnyClues) {
      setShowClues(true);
      setShowSongTitles(false);
    } else {
      setShowClues(false);
    }
  }, [hasAnyClues]);
  const [deckCount, setDeckCount] = useState(8);
  const [copiedLink, setCopiedLink] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Solo mode state (all self-contained on the bingo card page)
  const numberedTracks = useMemo(() => getNumberedTracks(columns), [columns]);
  const playableQueueSource = useMemo(() => {
    const withPreview = numberedTracks.filter((t) => Boolean(t.previewUrl));
    return withPreview.length > 0 ? withPreview : numberedTracks;
  }, [numberedTracks]);
  const [soloQueue, setSoloQueue] = useState<NumberedTrack[]>([]);
  const [soloIndex, setSoloIndex] = useState<number>(-1);
  const [soloPlaying, setSoloPlaying] = useState(false);
  const [autoPlayNext, setAutoPlayNext] = useState(true);
  const [revealNowPlaying, setRevealNowPlaying] = useState(true);
  const soloAudioRef = useRef<HTMLAudioElement | null>(null);
  const autoPlayNextRef = useRef(autoPlayNext);
  autoPlayNextRef.current = autoPlayNext;
  const soloQueueRef = useRef(soloQueue);
  soloQueueRef.current = soloQueue;
  const soloIndexRef = useRef(soloIndex);
  soloIndexRef.current = soloIndex;

  const [interactiveCard, setInteractiveCard] = useState<BingoCard>(() =>
    generateBingoCard(columns, 1, includeFree)
  );
  const [marked, setMarked] = useState<boolean[][]>(() =>
    Array.from({ length: 5 }, (_, r) =>
      Array.from({ length: 5 }, (__, c) => includeFree && r === 2 && c === 2)
    )
  );
  const [printDeck, setPrintDeck] = useState<BingoCard[]>(() =>
    generateBingoDeck(columns, deckCount, includeFree)
  );

  const totalSongs = columns.reduce((sum, c) => sum + c.tracks.length, 0);

  const stopSoloAudio = () => {
    if (soloAudioRef.current) {
      soloAudioRef.current.pause();
      soloAudioRef.current.onended = null;
      soloAudioRef.current = null;
    }
    setSoloPlaying(false);
  };

  const playSoloTrackAt = (queue: NumberedTrack[], idx: number) => {
    if (soloAudioRef.current) {
      soloAudioRef.current.pause();
      soloAudioRef.current.onended = null;
      soloAudioRef.current = null;
    }
    const track = queue[idx];
    if (!track) {
      setSoloPlaying(false);
      return;
    }
    setSoloIndex(idx);
    if (!track.previewUrl) {
      setSoloPlaying(false);
      return;
    }
    const audio = new Audio(track.previewUrl);
    audio.onended = () => {
      if (autoPlayNextRef.current && idx + 1 < soloQueueRef.current.length) {
        playSoloTrackAt(soloQueueRef.current, idx + 1);
      } else {
        setSoloPlaying(false);
      }
    };
    audio
      .play()
      .then(() => setSoloPlaying(true))
      .catch(() => setSoloPlaying(false));
    soloAudioRef.current = audio;
  };

  const handleSoloPlayPause = () => {
    let queue = soloQueue;
    if (queue.length === 0) {
      queue = shuffleArray(playableQueueSource);
      setSoloQueue(queue);
    }
    if (soloIndex < 0) {
      playSoloTrackAt(queue, 0);
      return;
    }
    if (soloPlaying) {
      soloAudioRef.current?.pause();
      setSoloPlaying(false);
    } else if (soloAudioRef.current) {
      soloAudioRef.current
        .play()
        .then(() => setSoloPlaying(true))
        .catch(() => setSoloPlaying(false));
    } else {
      playSoloTrackAt(queue, soloIndex);
    }
  };

  const handleSoloNext = () => {
    let queue = soloQueue;
    if (queue.length === 0) {
      queue = shuffleArray(playableQueueSource);
      setSoloQueue(queue);
      playSoloTrackAt(queue, 0);
      return;
    }
    const nextIdx = soloIndex + 1;
    if (nextIdx >= queue.length) {
      stopSoloAudio();
      return;
    }
    playSoloTrackAt(queue, nextIdx);
  };

  const handleSoloReset = () => {
    stopSoloAudio();
    const freshQueue = shuffleArray(playableQueueSource);
    setSoloQueue(freshQueue);
    setSoloIndex(-1);
    setInteractiveCard(generateBingoCard(columns, interactiveCard.cardNumber + 1, includeFree));
    setMarked(
      Array.from({ length: 5 }, (_, r) =>
        Array.from({ length: 5 }, (__, c) => includeFree && r === 2 && c === 2)
      )
    );
  };

  // Stop solo audio if leaving solo mode or unmounting
  useEffect(() => {
    if (mode !== 'solo') {
      stopSoloAudio();
    }
  }, [mode]);

  useEffect(() => {
    return () => {
      if (soloAudioRef.current) {
        soloAudioRef.current.pause();
      }
    };
  }, []);

  // Reset solo queue when playlist changes
  useEffect(() => {
    stopSoloAudio();
    setSoloQueue(shuffleArray(playableQueueSource));
    setSoloIndex(-1);
  }, [playableQueueSource]);

  // Allow Right Arrow / Media Next key to skip to next song in Solo Mode
  useEffect(() => {
    if (mode !== 'solo') return;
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
        e.preventDefault();
        handleSoloNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const currentSoloTrack = soloIndex >= 0 ? soloQueue[soloIndex] : undefined;

  useEffect(() => {
    if (totalSongs === 0) return;
    setInteractiveCard(generateBingoCard(columns, 1, includeFree));
    setMarked(
      Array.from({ length: 5 }, (_, r) =>
        Array.from({ length: 5 }, (__, c) => includeFree && r === 2 && c === 2)
      )
    );
    setPrintDeck(generateBingoDeck(columns, deckCount, includeFree));
  }, [columns, includeFree, deckCount, totalSongs]);

  const isBingo = useMemo(() => hasBingoWin(marked), [marked]);

  if (totalSongs === 0) {
    return (
      <div className="studio-card border-dashed py-16 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
        Load a playlist in <span className="font-bold" style={{ color: 'var(--accent)' }}>01. Categories</span> first.
      </div>
    );
  }

  const toggleCell = (r: number, c: number) => {
    const wasMarked = marked[r][c];
    const cell = interactiveCard.grid[r][c];
    setMarked((prev) =>
      prev.map((row, rIdx) =>
        row.map((val, cIdx) => (rIdx === r && cIdx === c ? !val : val))
      )
    );
    if (mode === 'solo' && autoPlayNext && !wasMarked && !cell?.isFree) {
      handleSoloNext();
    }
  };

  const regenerateInteractive = () => {
    setInteractiveCard(generateBingoCard(columns, interactiveCard.cardNumber + 1, includeFree));
    setMarked(
      Array.from({ length: 5 }, (_, r) =>
        Array.from({ length: 5 }, (__, c) => includeFree && r === 2 && c === 2)
      )
    );
  };

  const handleCopyShareLink = async () => {
    const shareUrl = buildPlayerShareUrl(
      playlistName,
      columns,
      includeFree,
      showNumbers,
      showSongTitles,
      showClues && hasAnyClues,
      showCategories,
      theme
    );
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      window.prompt('Copy this player link:', shareUrl);
    }
  };

  const handleCreateDuel = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = hostNickname.trim().slice(0, 24) || 'Host';
    try {
      localStorage.setItem('music-bingo-duel-name', cleanName);
    } catch {
      // Ignore
    }
    setCreatingDuel(true);
    setDuelError(null);
    try {
      const res = await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playlistName,
          columns,
          theme,
          includeFree,
          showNumbers,
          showSongTitles,
          showClues: showClues && hasAnyClues,
          showCategories,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not create Duel room.');
      setDuelRoom({ code: data.code, hostSecret: data.hostSecret });
    } catch (err) {
      setDuelError(err instanceof Error ? err.message : 'Could not create Duel room.');
    } finally {
      setCreatingDuel(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Controls (collapsible hamburger drawer on mobile) */}
      <section className="no-print studio-card p-3 sm:px-5 sm:py-4">
        {/* Mobile compact hamburger bar */}
        <div className="flex items-center justify-between sm:hidden">
          <span className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
            {mode === 'duel'
              ? 'Duel Mode'
              : mode === 'solo'
              ? 'Solo Mode'
              : 'Batch Print'}
          </span>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle card options"
            className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-color)',
              color: 'var(--text-primary)',
            }}
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            {mobileMenuOpen ? 'Close' : 'Options'}
          </button>
        </div>

        <div
          className={`${
            mobileMenuOpen ? 'mt-3 flex border-t pt-3' : 'hidden'
          } flex-col gap-3 sm:mt-0 sm:flex sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:border-t-0 sm:pt-0`}
          style={{ borderColor: 'var(--border-color)' }}
        >
        <div
          className="inline-flex rounded-xl border p-1 text-xs font-bold"
          style={{
            backgroundColor: 'var(--bg-subtle)',
            borderColor: 'var(--border-color)',
          }}
        >
          <button
            type="button"
            onClick={() => setMode('duel')}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition sm:px-3.5"
            style={
              mode === 'duel'
                ? { backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }
                : { color: 'var(--text-secondary)' }
            }
          >
            <Users className="h-3.5 w-3.5" />
            Duel Mode
          </button>
          <button
            type="button"
            onClick={() => setMode('solo')}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition sm:px-3.5"
            style={
              mode === 'solo'
                ? { backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }
                : { color: 'var(--text-secondary)' }
            }
          >
            <Headphones className="h-3.5 w-3.5" />
            Solo Mode
          </button>
          <button
            type="button"
            onClick={() => setMode('print')}
            className="rounded-lg px-3 py-1.5 transition sm:px-3.5"
            style={
              mode === 'print'
                ? { backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }
                : { color: 'var(--text-secondary)' }
            }
          >
            Batch Print
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={includeFree}
              onChange={(e) => setIncludeFree(e.target.checked)}
              className="h-4 w-4 rounded"
              style={{ accentColor: 'var(--accent)' }}
            />
            Center FREE Space
          </label>

          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={showNumbers}
              onChange={(e) => setShowNumbers(e.target.checked)}
              className="h-4 w-4 rounded"
              style={{ accentColor: 'var(--accent)' }}
            />
            Show Numbers
          </label>

          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={showSongTitles}
              onChange={(e) => setShowSongTitles(e.target.checked)}
              className="h-4 w-4 rounded"
              style={{ accentColor: 'var(--accent)' }}
            />
            Show Song Titles
          </label>

          {hasAnyClues && (
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={showClues}
                onChange={(e) => setShowClues(e.target.checked)}
                className="h-4 w-4 rounded"
                style={{ accentColor: 'var(--accent)' }}
              />
              Show Clues
            </label>
          )}

          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={showCategories}
              onChange={(e) => setShowCategories(e.target.checked)}
              className="h-4 w-4 rounded"
              style={{ accentColor: 'var(--accent)' }}
            />
            Show Categories
          </label>

          <button
            type="button"
            onClick={handleCopyShareLink}
            className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 font-bold transition hover:opacity-85"
            style={{
              backgroundColor: copiedLink ? 'var(--accent-soft)' : 'var(--bg-subtle)',
              borderColor: copiedLink ? 'var(--accent)' : 'var(--border-color)',
              color: copiedLink ? 'var(--accent)' : 'var(--text-primary)',
            }}
          >
            {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
            {copiedLink ? 'Player Link Copied!' : 'Copy Player Link'}
          </button>

          {mode === 'duel' ? null : mode === 'solo' ? (
            <button
              type="button"
              onClick={handleSoloReset}
              className="studio-pill-shadow inline-flex items-center gap-1.5 rounded-xl px-4 py-2 font-bold transition hover:opacity-90"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-contrast)',
              }}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              New Solo Game
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={deckCount}
                onChange={(e) => setDeckCount(Number(e.target.value))}
                className="rounded-xl border px-3 py-2 text-xs font-semibold focus:outline-none"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-color)',
                  color: 'var(--text-primary)',
                }}
              >
                <option value={4}>4 Cards</option>
                <option value={8}>8 Cards</option>
                <option value={12}>12 Cards</option>
                <option value={24}>24 Cards</option>
              </select>
              <button
                type="button"
                onClick={() => setPrintDeck(generateBingoDeck(columns, deckCount, includeFree))}
                className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 font-semibold transition hover:opacity-80"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-color)',
                  color: 'var(--text-primary)',
                }}
              >
                <Sparkles className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                Regenerate
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="studio-pill-shadow inline-flex items-center gap-1.5 rounded-xl px-4 py-2 font-bold transition hover:opacity-90"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-contrast)',
                }}
              >
                <Printer className="h-3.5 w-3.5" />
                Print / Save PDF
              </button>
            </div>
          )}
        </div>
        </div>
      </section>

      {/* Live Remote Duel Mode */}
      {mode === 'duel' && (
        duelRoom ? (
          <DuelView
            roomCode={duelRoom.code}
            isHost
            hostSecret={duelRoom.hostSecret}
            initialName={hostNickname.trim() || 'Host'}
            onLeave={() => setDuelRoom(null)}
          />
        ) : (
          <div className="mx-auto max-w-md space-y-4">
            <form onSubmit={handleCreateDuel} className="studio-card space-y-4 p-5 sm:p-6">
              <div>
                <p
                  className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-widest uppercase"
                  style={{ color: 'var(--accent)' }}
                >
                  <Users className="h-3.5 w-3.5" />
                  Live Remote Duel Mode
                </p>
                <h3 className="font-display mt-1 text-xl font-bold sm:text-2xl">
                  Host a Synced Game
                </h3>
                <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  Play head-to-head with anyone in another location. Everyone gets their own random
                  5×5 bingo card (including you!) and hears the exact same song at the exact same
                  time.
                </p>
              </div>

              <div>
                <label
                  className="mb-1.5 block text-[11px] font-bold uppercase"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Your Nickname
                </label>
                <input
                  type="text"
                  value={hostNickname}
                  onChange={(e) => setHostNickname(e.target.value)}
                  placeholder="e.g. Alex, Host..."
                  maxLength={24}
                  className="w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-color)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>

              {duelError && (
                <div
                  className="rounded-xl border px-3 py-2 text-xs font-medium"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    borderColor: 'var(--accent)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {duelError}
                </div>
              )}

              <button
                type="submit"
                disabled={creatingDuel}
                className="studio-pill-shadow inline-flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold transition hover:opacity-90 disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-contrast)',
                }}
              >
                {creatingDuel ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Users className="h-4 w-4" />
                )}
                {creatingDuel ? 'Creating Room...' : 'Create Duel Room'}
              </button>
            </form>
          </div>
        )
      )}

      {/* Solo Mode */}
      {mode === 'solo' && (
        <div className="mx-auto max-w-xl space-y-4">
          {mode === 'solo' && (
            <section className="studio-card space-y-3.5 p-4 sm:p-5">
              {/* Now Playing Row */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    className={`font-mono-num flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border text-lg font-extrabold ${
                      revealNowPlaying && currentSoloTrack
                        ? `cat-accent-${currentSoloTrack.categoryIndex}`
                        : ''
                    }`}
                    style={
                      revealNowPlaying && currentSoloTrack
                        ? {
                            backgroundColor: 'var(--cat-color)',
                            color: 'var(--cat-contrast)',
                            borderColor: 'var(--border-strong)',
                          }
                        : {
                            backgroundColor: 'var(--bg-muted)',
                            color: 'var(--text-muted)',
                            borderColor: 'var(--border-color)',
                          }
                    }
                  >
                    {revealNowPlaying && currentSoloTrack
                      ? String(currentSoloTrack.number).padStart(2, '0')
                      : '?'}
                  </div>

                  <div className="min-w-0">
                    <p
                      className="text-[10px] font-bold tracking-widest uppercase"
                      style={{ color: 'var(--accent)' }}
                    >
                      {soloIndex < 0
                        ? 'Solo Mode Ready'
                        : `Track ${soloIndex + 1} of ${soloQueue.length}${
                            soloPlaying ? ' • Playing' : ' • Paused'
                          }`}
                    </p>
                    <p className="font-display truncate text-base font-bold sm:text-lg">
                      {!currentSoloTrack
                        ? 'Press Play to start'
                        : revealNowPlaying
                        ? currentSoloTrack.title
                        : 'Mystery Song (hidden)'}
                    </p>
                    <p className="truncate text-xs" style={{ color: 'var(--text-secondary)' }}>
                      {!currentSoloTrack
                        ? autoPlayNext
                          ? 'Auto-plays the next song when each clip ends'
                          : 'Tap Next to advance songs manually'
                        : revealNowPlaying
                        ? currentSoloTrack.artist
                        : 'Listen closely and mark it on your card'}
                    </p>
                    {revealNowPlaying && showClues && currentSoloTrack?.clue?.trim() && (
                      <p
                        className="mt-1 inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-bold"
                        style={{
                          backgroundColor: 'var(--accent-soft)',
                          color: 'var(--accent)',
                        }}
                      >
                        Clue: {currentSoloTrack.clue}
                      </p>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setRevealNowPlaying((v) => !v)}
                  title={revealNowPlaying ? 'Hide song & number' : 'Show song & number'}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition"
                  style={{
                    backgroundColor: revealNowPlaying ? 'var(--bg-subtle)' : 'var(--accent-soft)',
                    borderColor: revealNowPlaying ? 'var(--border-color)' : 'var(--accent)',
                    color: revealNowPlaying ? 'var(--text-primary)' : 'var(--accent)',
                  }}
                >
                  {revealNowPlaying ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Hide</span>
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Show</span>
                    </>
                  )}
                </button>
              </div>

              {/* Mobile-Friendly Playback Controls */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleSoloPlayPause}
                  className="studio-pill-shadow inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold transition hover:opacity-90"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-contrast)',
                  }}
                >
                  {soloPlaying ? (
                    <>
                      <Pause className="h-4 w-4" /> Pause
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4" /> {soloIndex < 0 ? 'Start Playing' : 'Resume'}
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleSoloNext}
                  disabled={soloQueue.length === 0 || soloIndex + 1 >= soloQueue.length}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-bold transition hover:opacity-85 disabled:opacity-40"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-color)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <SkipForward className="h-4 w-4" /> Next Song
                </button>
              </div>

              {/* Auto-play & Reveal Toggles */}
              <div
                className="flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs"
                style={{ borderColor: 'var(--border-color)', color: 'var(--text-secondary)' }}
              >
                <label className="inline-flex cursor-pointer items-center gap-2 font-semibold">
                  <input
                    type="checkbox"
                    checked={autoPlayNext}
                    onChange={(e) => setAutoPlayNext(e.target.checked)}
                    className="h-4 w-4 rounded"
                    style={{ accentColor: 'var(--accent)' }}
                  />
                  Auto-play next song
                </label>

                <label className="inline-flex cursor-pointer items-center gap-2 font-semibold">
                  <input
                    type="checkbox"
                    checked={revealNowPlaying}
                    onChange={(e) => setRevealNowPlaying(e.target.checked)}
                    className="h-4 w-4 rounded"
                    style={{ accentColor: 'var(--accent)' }}
                  />
                  Show current song & #
                </label>
              </div>
            </section>
          )}

          {isBingo && (
            <div
              className="daub-stamped studio-pill-shadow flex items-center justify-center gap-2.5 rounded-2xl border px-5 py-3.5 text-center text-base font-extrabold"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-contrast)',
                borderColor: 'var(--border-strong)',
              }}
            >
              <Award className="h-5 w-5" />
              BINGO! You completed a winning line!
            </div>
          )}

          <div className="studio-card overflow-hidden p-3.5 sm:p-6">
            <div
              className="mb-3 flex items-end justify-between border-b pb-2.5 sm:mb-5 sm:pb-4"
              style={{ borderColor: 'var(--border-color)' }}
            >
              <div>
                <p
                  className="text-[11px] font-bold tracking-widest uppercase"
                  style={{ color: 'var(--accent)' }}
                >
                  Music Bingo • Official Card
                </p>
                <h3 className="font-display text-2xl font-bold leading-tight">{playlistName}</h3>
              </div>
              <span
                className="font-mono-num rounded-full border px-3 py-1 text-xs font-bold"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-color)',
                  color: 'var(--text-secondary)',
                }}
              >
                #{String(interactiveCard.cardNumber).padStart(3, '0')}
              </span>
            </div>

            {/* Category Headers */}
            {showCategories && (
              <div className="mb-2.5 grid grid-cols-5 gap-2">
                {columns.map((col, idx) => (
                  <div
                    key={col.id}
                    className={`cat-accent-${idx} flex min-h-11 items-center justify-center rounded-xl px-1.5 py-1.5 text-center text-[11px] font-extrabold leading-tight`}
                    style={{ backgroundColor: 'var(--cat-color)', color: 'var(--cat-contrast)' }}
                  >
                    {col.name}
                  </div>
                ))}
              </div>
            )}

            {/* 5x5 Tactile Grid */}
            <div className="grid grid-cols-5 gap-2">
              {interactiveCard.grid.map((row, rIdx) =>
                row.map((cell, cIdx) => {
                  const isMarked = marked[rIdx][cIdx];
                  return (
                    <button
                      key={`${rIdx}-${cIdx}`}
                      type="button"
                      onClick={() => toggleCell(rIdx, cIdx)}
                      className={`cat-accent-${cIdx} relative flex aspect-square flex-col items-center justify-center overflow-hidden rounded-xl border p-1.5 transition hover:scale-[1.02] active:scale-[0.98]`}
                      style={{
                        ...(cell.isFree
                          ? {
                              backgroundColor: 'var(--accent-soft)',
                              borderColor: 'var(--accent)',
                              color: 'var(--accent)',
                            }
                          : isMarked
                          ? {
                              backgroundColor: 'var(--cat-color)',
                              borderColor: 'var(--border-strong)',
                              color: 'var(--cat-contrast)',
                            }
                          : {
                              backgroundColor: 'var(--bg-subtle)',
                              borderColor: 'var(--border-color)',
                              color: 'var(--text-primary)',
                            }),
                        ...(rIdx === 0
                          ? { borderTopWidth: '3px', borderTopColor: 'var(--cat-color)' }
                          : {}),
                        ...(rIdx === 4
                          ? { borderBottomWidth: '3px', borderBottomColor: 'var(--cat-color)' }
                          : {}),
                      }}
                    >
                      {cell.isFree ? (
                        <div className="flex flex-col items-center gap-0.5">
                          <Star className="h-4 w-4 fill-current" />
                          <span className="text-[11px] font-black tracking-wider uppercase">
                            FREE
                          </span>
                        </div>
                      ) : (
                        <>
                          {(() => {
                            const cellText =
                              showClues && cell.track?.clue
                                ? cell.track.clue
                                : showSongTitles && cell.track
                                ? cell.track.title
                                : '';
                            const hasText = Boolean(cellText);
                            return (
                              <>
                                {showNumbers && (
                                  <span
                                    className={`font-mono-num relative z-10 font-extrabold leading-none ${
                                      hasText
                                        ? 'mb-0.5 text-[10px] opacity-70 sm:text-xs'
                                        : 'text-xl sm:text-2xl'
                                    }`}
                                  >
                                    {cell.number ?? '—'}
                                  </span>
                                )}
                                {hasText && (
                                  <span
                                    className={`relative z-10 w-full break-words text-center leading-[1.15] ${
                                      showNumbers
                                        ? 'line-clamp-3 text-[8.5px] font-medium sm:text-[10px]'
                                        : 'line-clamp-4 text-[10px] font-semibold sm:text-xs'
                                    } ${isMarked ? 'opacity-90' : ''}`}
                                    style={!isMarked ? { color: 'var(--text-secondary)' } : undefined}
                                  >
                                    {cellText}
                                  </span>
                                )}
                              </>
                            );
                          })()}
                        </>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Batch Printable Deck */}
      {mode === 'print' && (
        <div className="bingo-print-grid grid grid-cols-1 gap-6 md:grid-cols-2">
          {printDeck.map((card) => (
            <div
              key={card.id}
              className="bingo-print-card rounded-2xl border-2 border-neutral-900 bg-white p-4 text-neutral-900 shadow-md"
            >
              <div className="mb-3 flex items-end justify-between border-b-2 border-neutral-900 pb-2">
                <div>
                  <span className="text-[10px] font-extrabold tracking-widest text-neutral-500 uppercase">
                    Music Bingo
                  </span>
                  <h4 className="font-display text-base font-bold text-neutral-900">
                    {playlistName}
                  </h4>
                </div>
                <span className="font-mono-num rounded-md border border-neutral-300 bg-neutral-100 px-2 py-0.5 text-xs font-bold text-neutral-800">
                  #{String(card.cardNumber).padStart(3, '0')}
                </span>
              </div>

              {showCategories && (
                <div className="mb-1.5 grid grid-cols-5 gap-1">
                  {columns.map((col, idx) => (
                    <div
                      key={col.id}
                      className={`cat-accent-${idx} flex min-h-8 items-center justify-center rounded px-1 py-1 text-center text-[10px] font-extrabold leading-tight`}
                      style={{ backgroundColor: 'var(--cat-color)', color: 'var(--cat-contrast)' }}
                    >
                      {col.name}
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-5 gap-1">
                {card.grid.map((row, rIdx) =>
                  row.map((cell, cIdx) => (
                    <div
                      key={`${rIdx}-${cIdx}`}
                      className={`cat-accent-${cIdx} flex aspect-square flex-col items-center justify-center rounded border p-1 ${
                        cell.isFree
                          ? 'border-neutral-900 bg-amber-100 font-black text-neutral-900'
                          : 'border-neutral-300 bg-neutral-50 text-neutral-900'
                      }`}
                      style={{
                        ...(rIdx === 0
                          ? { borderTopWidth: '3px', borderTopColor: 'var(--cat-color)' }
                          : {}),
                        ...(rIdx === 4
                          ? { borderBottomWidth: '3px', borderBottomColor: 'var(--cat-color)' }
                          : {}),
                      }}
                    >
                      {cell.isFree ? (
                        <span className="text-[11px] font-black tracking-wider uppercase">
                          FREE
                        </span>
                      ) : (
                        <>
                          {(() => {
                            const cellText =
                              showClues && cell.track?.clue
                                ? cell.track.clue
                                : showSongTitles && cell.track
                                ? cell.track.title
                                : '';
                            const hasText = Boolean(cellText);
                            return (
                              <>
                                {showNumbers && (
                                  <span
                                    className={`font-mono-num font-extrabold leading-none ${
                                      hasText ? 'mb-0.5 text-[9px] opacity-70' : 'text-lg'
                                    }`}
                                  >
                                    {cell.number ?? '—'}
                                  </span>
                                )}
                                {hasText && (
                                  <span
                                    className={`w-full break-words text-center leading-[1.15] text-neutral-700 ${
                                      showNumbers
                                        ? 'line-clamp-3 text-[8px] font-medium'
                                        : 'line-clamp-4 text-[10px] font-semibold'
                                    }`}
                                  >
                                    {cellText}
                                  </span>
                                )}
                              </>
                            );
                          })()}
                        </>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
