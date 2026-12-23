import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Check,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Headphones,
  Link2,
  Loader2,
  Menu,
  Music2,
  Pause,
  Play,
  Printer,
  RefreshCw,
  SkipForward,
  SlidersHorizontal,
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
import {
  JingleBellsSvg,
  LaughingSantaSvg,
  MistletoeSvg,
  ReindeerSvg,
  SnowflakeSvg,
} from './FestivePrintArt';

/**
 * Strip everything from " - ..." (remaster, single version, soundtrack notes, etc.)
 * while preserving hyphenated words like "Red-Nosed".
 */
function cleanPrintTitle(title: string): string {
  return title.replace(/\s[-–—].*$/, '').trim() || title;
}

interface BingoCardsProps {
  columns: CategoryColumn[];
  playlistName: string;
  theme: 'vinyl' | '90s' | 'pro' | 'xmas';
  initialMode?: 'duel' | 'solo' | 'print';
  onGoToMusic?: () => void;
}

const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

export const BingoCards: React.FC<BingoCardsProps> = ({
  columns,
  playlistName,
  theme,
  initialMode = 'duel',
  onGoToMusic,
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
  const [duelSettingsOpen, setDuelSettingsOpen] = useState(false);

  const [includeFree, setIncludeFree] = useState(true);
  const [showNumbers, setShowNumbers] = useState(true);
  const [showSongTitles, setShowSongTitles] = useState(true);
  const hasAnyClues = useMemo(
    () => columns.some((c) => c.tracks.some((t) => Boolean(t.clue?.trim()))),
    [columns]
  );
  const [showClues, setShowClues] = useState(hasAnyClues);
  const [showCategories, setShowCategories] = useState(false);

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
  const [soloOptionsOpen, setSoloOptionsOpen] = useState(false);

  // Solo mode state (using one persistent <audio> element for reliable mobile autoplay)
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

  const ensureSoloAudio = () => {
    if (!soloAudioRef.current) {
      const el = new Audio();
      el.preload = 'auto';
      el.setAttribute('playsinline', 'true');
      soloAudioRef.current = el;
    }
    return soloAudioRef.current;
  };

  const stopSoloAudio = () => {
    if (soloAudioRef.current) {
      soloAudioRef.current.pause();
      soloAudioRef.current.onended = null;
    }
    setSoloPlaying(false);
  };

  const playSoloTrackAt = (queue: NumberedTrack[], idx: number) => {
    const track = queue[idx];
    if (!track) {
      stopSoloAudio();
      return;
    }
    setSoloIndex(idx);
    if (!track.previewUrl) {
      stopSoloAudio();
      return;
    }
    const audio = ensureSoloAudio();
    audio.onended = () => {
      if (autoPlayNextRef.current && idx + 1 < soloQueueRef.current.length) {
        playSoloTrackAt(soloQueueRef.current, idx + 1);
      } else {
        setSoloPlaying(false);
      }
    };
    audio.src = track.previewUrl;
    audio.load();
    audio
      .play()
      .then(() => setSoloPlaying(true))
      .catch(() => setSoloPlaying(false));
  };

  const handleSoloPlayPause = () => {
    let queue = soloQueue;
    if (queue.length === 0) {
      queue = shuffleArray(playableQueueSource);
      setSoloQueue(queue);
    }
    if (soloIndex < 0) {
      // Unlock single persistent audio element inside user tap
      const el = ensureSoloAudio();
      if (!el.src) {
        el.src = SILENT_WAV_DATA_URI;
      }
      playSoloTrackAt(queue, 0);
      return;
    }
    if (soloPlaying) {
      soloAudioRef.current?.pause();
      setSoloPlaying(false);
    } else if (soloAudioRef.current && soloAudioRef.current.src) {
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

  useEffect(() => {
    stopSoloAudio();
    setSoloQueue(shuffleArray(playableQueueSource));
    setSoloIndex(-1);
  }, [playableQueueSource]);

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
      <div className="mx-auto max-w-md">
        <div className="studio-card space-y-4 p-8 text-center">
          <div
            className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
          >
            <Music2 className="h-6 w-6" />
          </div>
          <div>
            <h2 className="font-display text-xl font-bold">Pick your music first</h2>
            <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
              Choose a ready-made playlist or paste a Spotify link to start playing.
            </p>
          </div>
          {onGoToMusic && (
            <button
              type="button"
              onClick={onGoToMusic}
              className="studio-pill-shadow inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
            >
              Go to 1. Music
            </button>
          )}
        </div>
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
      window.prompt('Copy this card link:', shareUrl);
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
      if (!res.ok) throw new Error(data.error || 'Could not create game room.');
      setDuelRoom({ code: data.code, hostSecret: data.hostSecret });
    } catch (err) {
      setDuelError(err instanceof Error ? err.message : 'Could not create game room.');
    } finally {
      setCreatingDuel(false);
    }
  };

  const renderCardOptionCheckboxes = () => (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
      <label className="inline-flex cursor-pointer items-center gap-1.5">
        <input
          type="checkbox"
          checked={includeFree}
          onChange={(e) => setIncludeFree(e.target.checked)}
          className="h-4 w-4 rounded"
          style={{ accentColor: 'var(--accent)' }}
        />
        FREE Center
      </label>
      <label className="inline-flex cursor-pointer items-center gap-1.5">
        <input
          type="checkbox"
          checked={showNumbers}
          onChange={(e) => setShowNumbers(e.target.checked)}
          className="h-4 w-4 rounded"
          style={{ accentColor: 'var(--accent)' }}
        />
        Numbers
      </label>
      <label className="inline-flex cursor-pointer items-center gap-1.5">
        <input
          type="checkbox"
          checked={showSongTitles}
          onChange={(e) => setShowSongTitles(e.target.checked)}
          className="h-4 w-4 rounded"
          style={{ accentColor: 'var(--accent)' }}
        />
        Song Titles
      </label>
      {hasAnyClues && (
        <label className="inline-flex cursor-pointer items-center gap-1.5">
          <input
            type="checkbox"
            checked={showClues}
            onChange={(e) => setShowClues(e.target.checked)}
            className="h-4 w-4 rounded"
            style={{ accentColor: 'var(--accent)' }}
          />
          Clues
        </label>
      )}
      <label className="inline-flex cursor-pointer items-center gap-1.5">
        <input
          type="checkbox"
          checked={showCategories}
          onChange={(e) => setShowCategories(e.target.checked)}
          className="h-4 w-4 rounded"
          style={{ accentColor: 'var(--accent)' }}
        />
        Categories
      </label>
    </div>
  );

  // When inside an active Live Room, hide the mode switcher & redundant checkboxes completely!
  if (mode === 'duel' && duelRoom) {
    return (
      <DuelView
        roomCode={duelRoom.code}
        isHost
        hostSecret={duelRoom.hostSecret}
        initialName={hostNickname.trim() || 'Host'}
        onLeave={() => setDuelRoom(null)}
      />
    );
  }

  return (
    <div className="space-y-5">
      {/* Clean Mode Switcher (3 Plain-English Modes) */}
      <div className="no-print flex justify-center">
        <div
          className="grid w-full max-w-lg grid-cols-3 gap-1 rounded-2xl border p-1 text-xs font-bold"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-color)',
          }}
        >
          <button
            type="button"
            onClick={() => setMode('duel')}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 transition"
            style={
              mode === 'duel'
                ? { backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)', boxShadow: 'var(--shadow-pop)' }
                : { color: 'var(--text-secondary)' }
            }
          >
            <Users className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Play Together</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('solo')}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 transition"
            style={
              mode === 'solo'
                ? { backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)', boxShadow: 'var(--shadow-pop)' }
                : { color: 'var(--text-secondary)' }
            }
          >
            <Headphones className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Play Solo</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('print')}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 transition"
            style={
              mode === 'print'
                ? { backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)', boxShadow: 'var(--shadow-pop)' }
                : { color: 'var(--text-secondary)' }
            }
          >
            <Printer className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Print Cards</span>
          </button>
        </div>
      </div>

      {/* MODE 1: PLAY TOGETHER (Live Synced Room) */}
      {mode === 'duel' && (
        <div className="mx-auto max-w-md space-y-4">
          <form onSubmit={handleCreateDuel} className="studio-card space-y-4 p-5 sm:p-6">
            <div>
              <p
                className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-widest uppercase"
                style={{ color: 'var(--accent)' }}
              >
                <Users className="h-3.5 w-3.5" />
                Live Synced Game • {playlistName}
              </p>
              <h3 className="font-display mt-1 text-2xl font-bold">
                Start a Room for Everyone
              </h3>
              <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
                You&apos;ll get one invite link to text or share. Everyone gets their own card (including you) and hears each song at the same time.
              </p>
            </div>

            <div>
              <label
                className="mb-1.5 block text-xs font-bold uppercase"
                style={{ color: 'var(--text-muted)' }}
              >
                Your Name
              </label>
              <input
                type="text"
                value={hostNickname}
                onChange={(e) => setHostNickname(e.target.value)}
                placeholder="e.g. Grandpa, Dad, Alex..."
                maxLength={24}
                className="w-full rounded-xl border px-4 py-2.5 text-sm focus:outline-none"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-color)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>

            {/* Optional Card Settings Accordion */}
            <div className="rounded-xl border px-3.5 py-2.5" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}>
              <button
                type="button"
                onClick={() => setDuelSettingsOpen((v) => !v)}
                className="flex w-full items-center justify-between text-xs font-bold"
                style={{ color: 'var(--text-secondary)' }}
              >
                <span className="inline-flex items-center gap-1.5">
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  Card Display Settings (Optional)
                </span>
                {duelSettingsOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>
              {duelSettingsOpen && <div className="mt-3 border-t pt-3" style={{ borderColor: 'var(--border-color)' }}>{renderCardOptionCheckboxes()}</div>}
            </div>

            {duelError && (
              <div
                className="rounded-xl border px-3.5 py-2 text-xs font-medium"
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
              className="studio-pill-shadow inline-flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-sm font-bold transition hover:opacity-90 disabled:opacity-50"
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
              {creatingDuel ? 'Starting Room...' : 'Start Room & Get Invite Link'}
            </button>
          </form>
        </div>
      )}

      {/* MODE 2: PLAY SOLO */}
      {mode === 'solo' && (
        <div className="mx-auto max-w-xl space-y-3.5">
          {/* Solo Player Bar */}
          <section className="studio-card space-y-3 p-4 sm:p-5">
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
                      ? 'Ready to Play'
                      : `Song ${soloIndex + 1} of ${soloQueue.length}${
                          soloPlaying ? ' • Playing' : ' • Paused'
                        }`}
                  </p>
                  <p className="font-display truncate text-base font-bold sm:text-lg">
                    {!currentSoloTrack
                      ? 'Tap Start Playing below'
                      : revealNowPlaying
                      ? currentSoloTrack.title
                      : 'Mystery Song Playing...'}
                  </p>
                  <p className="truncate text-xs" style={{ color: 'var(--text-secondary)' }}>
                    {!currentSoloTrack
                      ? 'Tap matching squares on your card as you listen'
                      : revealNowPlaying
                      ? currentSoloTrack.artist
                      : 'Listen closely and tap it on your card'}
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

            {/* Compact Collapsible Options (Hamburger) */}
            <div className="border-t pt-2.5" style={{ borderColor: 'var(--border-color)' }}>
              <div className="flex items-center justify-between gap-2">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                  <input
                    type="checkbox"
                    checked={autoPlayNext}
                    onChange={(e) => setAutoPlayNext(e.target.checked)}
                    className="h-3.5 w-3.5 rounded"
                    style={{ accentColor: 'var(--accent)' }}
                  />
                  Auto-play next song
                </label>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleSoloReset}
                    className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      borderColor: 'var(--border-color)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <RefreshCw className="h-3 w-3" />
                    New Game
                  </button>
                  <button
                    type="button"
                    onClick={() => setSoloOptionsOpen((v) => !v)}
                    className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold"
                    style={{
                      backgroundColor: soloOptionsOpen ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                      borderColor: soloOptionsOpen ? 'var(--accent)' : 'var(--border-color)',
                      color: soloOptionsOpen ? 'var(--accent)' : 'var(--text-primary)',
                    }}
                  >
                    {soloOptionsOpen ? <X className="h-3.5 w-3.5" /> : <Menu className="h-3.5 w-3.5" />}
                    Options
                  </button>
                </div>
              </div>

              {soloOptionsOpen && (
                <div className="mt-3 border-t pt-3" style={{ borderColor: 'var(--border-color)' }}>
                  {renderCardOptionCheckboxes()}
                </div>
              )}
            </div>
          </section>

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

          {/* Solo 5x5 Card */}
          <div className="studio-card overflow-hidden p-3.5 sm:p-5">
            <div
              className="mb-3 flex items-end justify-between border-b pb-2.5"
              style={{ borderColor: 'var(--border-color)' }}
            >
              <div>
                <p
                  className="text-[10px] font-bold tracking-widest uppercase"
                  style={{ color: 'var(--accent)' }}
                >
                  Solo Card
                </p>
                <h3 className="font-display text-lg font-bold leading-tight sm:text-xl">
                  {playlistName}
                </h3>
              </div>
              <span
                className="font-mono-num rounded-full border px-2.5 py-0.5 text-xs font-bold"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-color)',
                  color: 'var(--text-secondary)',
                }}
              >
                #{String(interactiveCard.cardNumber).padStart(3, '0')}
              </span>
            </div>

            {showCategories && (
              <div className="mb-2 grid grid-cols-5 gap-1.5 sm:gap-2">
                {columns.map((col, idx) => (
                  <div
                    key={col.id}
                    className={`cat-accent-${idx} flex min-h-10 items-center justify-center rounded-xl px-1 py-1.5 text-center text-[10px] font-extrabold leading-tight`}
                    style={{ backgroundColor: 'var(--cat-color)', color: 'var(--cat-contrast)' }}
                  >
                    {col.name}
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
              {interactiveCard.grid.map((row, rIdx) =>
                row.map((cell, cIdx) => {
                  const isMarked = marked[rIdx][cIdx];
                  const cellText =
                    showClues && cell.track?.clue
                      ? cell.track.clue
                      : showSongTitles && cell.track
                      ? cell.track.title
                      : '';
                  const hasText = Boolean(cellText);

                  return (
                    <button
                      key={`${rIdx}-${cIdx}`}
                      type="button"
                      onClick={() => toggleCell(rIdx, cIdx)}
                      className={`cat-accent-${cIdx} relative flex aspect-square flex-col items-center justify-center overflow-hidden rounded-xl border p-1 transition hover:scale-[1.02] active:scale-[0.98]`}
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
                          <span className="text-[10px] font-black tracking-wider uppercase">
                            FREE
                          </span>
                        </div>
                      ) : (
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
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODE 3: PRINT & STATIC IN-PERSON CARDS */}
      {mode === 'print' && (
        <div className="space-y-5">
          <section className="no-print studio-card space-y-3.5 p-4 sm:px-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-bold">
                  In-Person Cards (Paper or Phones)
                </h3>
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  Print cards for everyone in the room, or share a card-only link while you play songs from <strong>3. Call Songs</strong>.
                </p>
              </div>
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
                  className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition hover:opacity-80"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-color)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <Sparkles className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                  Shuffle
                </button>
                <button
                  type="button"
                  onClick={handleCopyShareLink}
                  className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition hover:opacity-85"
                  style={{
                    backgroundColor: copiedLink ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                    borderColor: copiedLink ? 'var(--accent)' : 'var(--border-color)',
                    color: copiedLink ? 'var(--accent)' : 'var(--text-primary)',
                  }}
                >
                  {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
                  {copiedLink ? 'Link Copied!' : 'Copy Card-Only Link'}
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="studio-pill-shadow inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition hover:opacity-90"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-contrast)',
                  }}
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print / Save PDF
                </button>
              </div>
            </div>

            <div className="border-t pt-3" style={{ borderColor: 'var(--border-color)' }}>
              {renderCardOptionCheckboxes()}
            </div>
          </section>

          <div className="bingo-print-grid grid grid-cols-1 gap-6 md:grid-cols-2">
            {printDeck.map((card) => {
              const isXmas = theme === 'xmas';
              return (
              <div
                key={card.id}
                className={`bingo-print-card relative overflow-hidden rounded-2xl p-4 text-neutral-900 shadow-md ${
                  isXmas
                    ? 'border-[3px] border-[#b91c1c] bg-[#fffdf7]'
                    : 'border-2 border-neutral-900 bg-white'
                }`}
              >
                {isXmas && (
                  <div
                    className="mb-2.5 flex items-center justify-between rounded-xl px-3 py-1.5 text-white"
                    style={{
                      background: 'linear-gradient(90deg, #991b1b 0%, #b91c1c 50%, #166534 100%)',
                    }}
                  >
                    <div className="flex items-center gap-1.5">
                      <MistletoeSvg className="h-5 w-5" />
                      <JingleBellsSvg className="h-5 w-5" />
                    </div>
                    <span className="font-display text-xs font-extrabold tracking-wide uppercase">
                      Merry Christmas Bingo
                    </span>
                    <div className="flex items-center gap-1.5">
                      <ReindeerSvg className="h-5 w-5" />
                      <SnowflakeSvg className="h-4 w-4" />
                    </div>
                  </div>
                )}

                <div
                  className={`mb-3 flex items-end justify-between pb-2 ${
                    isXmas ? 'border-b-2 border-[#166534]' : 'border-b-2 border-neutral-900'
                  }`}
                >
                  <div className="min-w-0 pr-2">
                    <span
                      className={`text-[10px] font-extrabold tracking-widest uppercase ${
                        isXmas ? 'text-[#b91c1c]' : 'text-neutral-500'
                      }`}
                    >
                      Music Bingo
                    </span>
                    <h4 className="font-display truncate text-base font-bold text-neutral-900">
                      {cleanPrintTitle(playlistName)}
                    </h4>
                  </div>
                  <span
                    className={`font-mono-num shrink-0 rounded-md border px-2 py-0.5 text-xs font-bold ${
                      isXmas
                        ? 'border-[#b91c1c]/40 bg-[#fef2f2] text-[#991b1b]'
                        : 'border-neutral-300 bg-neutral-100 text-neutral-800'
                    }`}
                  >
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
                    row.map((cell, cIdx) => {
                      const rawText =
                        showClues && cell.track?.clue
                          ? cell.track.clue
                          : showSongTitles && cell.track
                          ? cleanPrintTitle(cell.track.title)
                          : '';
                      const hasText = Boolean(rawText);
                      return (
                        <div
                          key={`${rIdx}-${cIdx}`}
                          className={`cat-accent-${cIdx} flex aspect-square flex-col items-center justify-center rounded border p-1 ${
                            cell.isFree
                              ? isXmas
                                ? 'border-2 border-[#b91c1c] bg-[#fef2f2] font-black text-[#991b1b]'
                                : 'border-neutral-900 bg-amber-100 font-black text-neutral-900'
                              : isXmas
                              ? 'border-[#bbf7d0] bg-white text-neutral-900'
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
                            <div className="flex flex-col items-center justify-center gap-0.5">
                              <LaughingSantaSvg className="h-9 w-9 sm:h-10 sm:w-10" />
                              <span
                                className={`rounded px-1.5 py-0.2 text-[8px] font-black tracking-wider uppercase ${
                                  isXmas ? 'bg-[#b91c1c] text-white' : 'text-neutral-900'
                                }`}
                              >
                                FREE
                              </span>
                            </div>
                          ) : (
                            <>
                              {showNumbers && (
                                <span
                                  className={`font-mono-num font-extrabold leading-none ${
                                    hasText
                                      ? 'mb-0.5 text-[10px] opacity-75'
                                      : 'text-xl'
                                  }`}
                                >
                                  {cell.number ?? '—'}
                                </span>
                              )}
                              {hasText && (
                                <span
                                  className={`w-full break-words text-center leading-[1.14] text-neutral-900 ${
                                    showNumbers
                                      ? 'line-clamp-3 text-[10px] font-semibold'
                                      : 'line-clamp-4 text-[11.5px] font-bold'
                                  }`}
                                >
                                  {rawText}
                                </span>
                              )}
                            </>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>

                {isXmas && (
                  <div className="mt-2.5 flex items-center justify-between border-t border-[#166534]/30 pt-1.5 text-[9px] font-bold text-[#166534]">
                    <span className="inline-flex items-center gap-1">
                      <SnowflakeSvg className="h-3.5 w-3.5" />
                      Ho Ho Ho!
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <MistletoeSvg className="h-4 w-4" />
                      <JingleBellsSvg className="h-4 w-4" />
                      <ReindeerSvg className="h-4 w-4" />
                    </span>
                  </div>
                )}
              </div>
            );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
