import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Check,
  Eye,
  EyeOff,
  Link2,
  Loader2,
  LogOut,
  Menu,
  MessageCircle,
  Pause,
  Play,
  RefreshCw,
  Send,
  Share2,
  SkipForward,
  Star,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { BingoCard, CategoryColumn, NumberedTrack } from '../types';
import { countBingoLines, generateBingoCard, isOneAwayFromTarget } from '../utils/bingo';
import { LaughingSantaSvg } from './FestivePrintArt';

interface DuelPlayer {
  id: string;
  name: string;
  isHost: boolean;
  hasBingo: boolean;
  oneAway?: boolean;
  points: number;
}

interface DuelScore {
  playerId: string;
  name: string;
  points: number;
}

interface DuelStageWinner {
  playerId: string;
  name: string;
  lines: number;
  at: number;
}

interface DuelWinner {
  playerId: string;
  name: string;
  at: number;
}

interface DuelChatMessage {
  id: string;
  playerId: string;
  name: string;
  text: string;
  at: number;
}

interface DuelMistake {
  id: string;
  playerId: string;
  name: string;
  at: number;
}

export interface DuelRoomState {
  code: string;
  round: number;
  targetLines: number;
  stageWinner: DuelStageWinner | null;
  gameOver: boolean;
  playlistName: string;
  columns: CategoryColumn[];
  theme: 'vinyl' | '90s' | 'pro' | 'xmas';
  includeFree: boolean;
  showNumbers: boolean;
  showSongTitles: boolean;
  showClues: boolean;
  showCategories: boolean;
  queueLength: number;
  currentIndex: number;
  currentTrack: NumberedTrack | null;
  playedNumbers: number[];
  lastMistake: DuelMistake | null;
  isPlaying: boolean;
  startedAt: number;
  elapsedMs: number;
  revealNowPlaying: boolean;
  autoPlayNext: boolean;
  showOneAway: boolean;
  oneAwayPlayers: string[];
  messages?: DuelChatMessage[];
  players: DuelPlayer[];
  scores: DuelScore[];
  winners: DuelWinner[];
}

interface DuelViewProps {
  roomCode: string;
  isHost: boolean;
  hostSecret?: string;
  initialName?: string;
  onThemeSync?: (theme: 'vinyl' | '90s' | 'pro' | 'xmas') => void;
  onLeave?: () => void;
}

const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

function getOrCreatePlayerId(): string {
  const key = 'music-bingo-duel-player-id';
  try {
    const existing = localStorage.getItem(key);
    if (existing) return existing;
    const created = `p-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(key, created);
    return created;
  } catch {
    return `p-${Math.random().toString(36).slice(2, 10)}`;
  }
}

function createInitialMarked(includeFree: boolean): boolean[][] {
  return Array.from({ length: 5 }, (_, r) =>
    Array.from({ length: 5 }, (__, c) => includeFree && r === 2 && c === 2)
  );
}

export const DuelView: React.FC<DuelViewProps> = ({
  roomCode,
  isHost,
  hostSecret,
  initialName = '',
  onThemeSync,
  onLeave,
}) => {
  const playerId = useMemo(() => getOrCreatePlayerId(), []);
  const [nicknameInput, setNicknameInput] = useState(() => {
    if (initialName) return initialName;
    try {
      return localStorage.getItem('music-bingo-duel-name') || '';
    } catch {
      return '';
    }
  });
  const [joinedName, setJoinedName] = useState<string | null>(
    isHost ? (initialName || 'Host') : null
  );
  const [audioUnlocked, setAudioUnlocked] = useState(isHost);
  const [muted, setMuted] = useState(false);

  const [room, setRoom] = useState<DuelRoomState | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [cardOptionsOpen, setCardOptionsOpen] = useState(false);
  const [mistakeCellKey, setMistakeCellKey] = useState<string | null>(null);
  const [visibleMistake, setVisibleMistake] = useState<DuelMistake | null>(null);
  const lastMistakeReportAtRef = useRef<number>(0);
  const mistakeCellTimerRef = useRef<number | null>(null);
  const [chatInput, setChatInput] = useState('');
  const [sendingChat, setSendingChat] = useState(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Synced card & marks per room+round
  const [card, setCard] = useState<BingoCard | null>(null);
  const [marked, setMarked] = useState<boolean[][]>(() => createInitialMarked(true));
  const lastRoundRef = useRef<number | null>(null);

  // Audio playback refs
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const playingTrackIdRef = useRef<string | null>(null);
  const serverOffsetRef = useRef<number>(0);
  const lastReportedBingoRef = useRef<boolean>(false);
  const roomRef = useRef<DuelRoomState | null>(null);
  roomRef.current = room;

  // Sync theme once on room load
  const themeSyncedRef = useRef(false);
  useEffect(() => {
    if (!room) return;
    if (!themeSyncedRef.current) {
      themeSyncedRef.current = true;
      onThemeSync?.(room.theme);
    }

    const storageKey = `music-bingo-duel-card:${room.code}:r${room.round}:${playerId}`;
    if (lastRoundRef.current === room.round && card) return;
    lastRoundRef.current = room.round;

    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved) as { card: BingoCard; marked: boolean[][] };
        if (parsed?.card?.grid?.length === 5 && parsed?.marked?.length === 5) {
          setCard(parsed.card);
          setMarked(parsed.marked);
          return;
        }
      }
    } catch {
      // Ignore corrupt cache
    }

    const freshCard = generateBingoCard(
      room.columns,
      Math.floor(Math.random() * 900) + 100,
      room.includeFree
    );
    const freshMarked = createInitialMarked(room.includeFree);
    setCard(freshCard);
    setMarked(freshMarked);
    lastReportedBingoRef.current = false;
  }, [room, playerId, onThemeSync]); // eslint-disable-line react-hooks/exhaustive-deps

  // Persist card & marks
  useEffect(() => {
    if (!room || !card) return;
    const storageKey = `music-bingo-duel-card:${room.code}:r${room.round}:${playerId}`;
    try {
      localStorage.setItem(storageKey, JSON.stringify({ card, marked }));
    } catch {
      // Ignore quota errors
    }
  }, [room, card, marked, playerId]);

  const sendControl = async (
    action: string,
    value?: boolean,
    extra?: { field?: string; enabled?: boolean }
  ) => {
    if (!isHost || !hostSecret) return;
    try {
      await fetch(`/api/rooms/${encodeURIComponent(roomCode)}/control`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hostSecret, action, value, ...extra }),
      });
    } catch {
      // Ignore transient network errors
    }
  };

  const ensureAudioElement = () => {
    if (!audioRef.current) {
      const el = new Audio();
      el.preload = 'auto';
      el.setAttribute('playsinline', 'true');
      audioRef.current = el;
    }
    return audioRef.current;
  };

  const unlockPersistentAudio = () => {
    const el = ensureAudioElement();
    try {
      if (!el.src) {
        el.src = SILENT_WAV_DATA_URI;
      }
      el.play()
        .then(() => {
          if (el.src === SILENT_WAV_DATA_URI) {
            el.pause();
          }
        })
        .catch(() => {});
    } catch {
      // Ignore
    }
    setAudioUnlocked(true);
  };

  // Connect to SSE stream once player has joined
  useEffect(() => {
    if (!joinedName) return;

    const url = `/api/rooms/${encodeURIComponent(roomCode)}/events?playerId=${encodeURIComponent(
      playerId
    )}&name=${encodeURIComponent(joinedName)}&isHost=${isHost ? '1' : '0'}`;

    const es = new EventSource(url);
    es.onopen = () => {
      setConnected(true);
      setLoadError(null);
      lastReportedStatusRef.current = '';
    };
    es.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data);
        if (msg?.type === 'state' && msg.room) {
          if (typeof msg.serverNow === 'number') {
            serverOffsetRef.current = msg.serverNow - Date.now();
          }
          setRoom(msg.room as DuelRoomState);
          setConnected(true);
        }
      } catch {
        // Ignore malformed event
      }
    };
    es.onerror = () => {
      setConnected(false);
    };

    return () => {
      es.close();
    };
  }, [joinedName, roomCode, playerId, isHost]);

  // Initial snapshot fetch (so guest sees room title even before typing nickname)
  useEffect(() => {
    fetch(`/api/rooms/${encodeURIComponent(roomCode)}`)
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error || 'Duel room not found.');
        if (typeof data.serverNow === 'number') {
          serverOffsetRef.current = data.serverNow - Date.now();
        }
        setRoom(data.room as DuelRoomState);
      })
      .catch((err) => {
        setLoadError(err instanceof Error ? err.message : 'Duel room not found.');
      });
  }, [roomCode]);

  // Sync audio playback using ONE persistent <audio> element (keeps mobile audio unlocked!)
  useEffect(() => {
    if (!room || !joinedName) return;

    const track = room.currentTrack;
    if (!room.isPlaying || !track?.previewUrl || !audioUnlocked || muted) {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      if (!track?.previewUrl) {
        playingTrackIdRef.current = null;
      }
      return;
    }

    const audio = ensureAudioElement();
    const targetSec = Math.max(0, room.elapsedMs / 1000);
    const sameTrack = playingTrackIdRef.current === track.id && audio.src === track.previewUrl;

    if (!sameTrack) {
      audio.onloadedmetadata = () => {
        if (targetSec > 0.6 && targetSec < (audio.duration || 30) - 0.5) {
          audio.currentTime = targetSec;
        }
      };
      audio.onended = () => {
        if (isHost && roomRef.current?.autoPlayNext) {
          sendControl('next');
        }
      };
      audio.src = track.previewUrl;
      audio.load();
      audio.play().catch(() => {
        setAudioUnlocked(false);
      });
      playingTrackIdRef.current = track.id;
    } else {
      const drift = Math.abs((audio.currentTime || 0) - targetSec);
      if (drift > 2.2 && targetSec < (audio.duration || 30) - 0.5) {
        audio.currentTime = targetSec;
      }
      if (audio.paused) {
        audio.play().catch(() => setAudioUnlocked(false));
      }
    }
  }, [room, joinedName, audioUnlocked, muted, isHost]); // eslint-disable-line react-hooks/exhaustive-deps

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const completedLines = useMemo(() => countBingoLines(marked), [marked]);
  const targetLines = room?.targetLines || 1;
  const isOneAway = useMemo(
    () => isOneAwayFromTarget(marked, targetLines),
    [marked, targetLines]
  );
  const lastReportedStatusRef = useRef<string>('');

  // Report both win status and "1 away" status when either changes
  useEffect(() => {
    if (!joinedName || !room || room.stageWinner || room.gameOver) return;
    const isWin = completedLines >= targetLines;
    const statusKey = `${room.round}:${targetLines}:${isWin ? 1 : 0}:${isOneAway ? 1 : 0}`;
    if (lastReportedStatusRef.current === statusKey) return;
    lastReportedStatusRef.current = statusKey;

    fetch(`/api/rooms/${encodeURIComponent(roomCode)}/bingo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        playerId,
        name: joinedName,
        lines: completedLines,
        oneAway: isOneAway,
      }),
    }).catch(() => {});
  }, [completedLines, isOneAway, targetLines, joinedName, room, roomCode, playerId]);

  const handleRegenerateCard = () => {
    if (!room) return;
    const freshCard = generateBingoCard(
      room.columns,
      (card?.cardNumber ?? 100) + 1,
      room.includeFree
    );
    const freshMarked = createInitialMarked(room.includeFree);
    setCard(freshCard);
    setMarked(freshMarked);
    lastReportedStatusRef.current = '';
  };

  // Scroll chat to newest message when open
  useEffect(() => {
    if (chatOpen) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [room?.messages?.length, chatOpen]);

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text || !joinedName || sendingChat) return;
    setSendingChat(true);
    setChatInput('');
    try {
      await fetch(`/api/rooms/${encodeURIComponent(roomCode)}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId, name: joinedName, text }),
      });
    } finally {
      setSendingChat(false);
    }
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = nicknameInput.trim().slice(0, 24) || 'Player';
    try {
      localStorage.setItem('music-bingo-duel-name', clean);
    } catch {
      // Ignore
    }
    unlockPersistentAudio();
    setJoinedName(clean);
  };

  const getJoinLink = () => {
    const url = new URL(window.location.href);
    url.search = '';
    url.searchParams.set('duel', roomCode);
    return url.toString();
  };

  const handleCopyJoinLink = async () => {
    const link = getJoinLink();
    try {
      await navigator.clipboard.writeText(link);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      window.prompt('Share this game link:', link);
    }
  };

  const handleNativeShare = async () => {
    const link = getJoinLink();
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `Join Music Bingo: ${room?.playlistName || 'Live Game'}`,
          text: `Tap to join my live Music Bingo game!`,
          url: link,
        });
        return;
      } catch {
        // User cancelled or share failed; fall back to copy
      }
    }
    await handleCopyJoinLink();
  };

  // Show incoming "drink once" mistake banner for 7 seconds
  useEffect(() => {
    const m = room?.lastMistake;
    if (!m) {
      setVisibleMistake(null);
      return;
    }
    setVisibleMistake(m);
    const timer = window.setTimeout(() => {
      setVisibleMistake((curr) => (curr?.id === m.id ? null : curr));
    }, 7000);
    return () => window.clearTimeout(timer);
  }, [room?.lastMistake]);

  const playedSet = useMemo(() => new Set(room?.playedNumbers ?? []), [room?.playedNumbers]);

  const toggleCell = (r: number, c: number) => {
    const cell = card?.grid?.[r]?.[c];
    if (!cell) return;
    const isAlreadyMarked = marked[r]?.[c] ?? false;

    // Allow toggling FREE space or unmarking an already marked tile
    if (cell.isFree || isAlreadyMarked) {
      setMarked((prev) =>
        prev.map((row, rIdx) =>
          row.map((val, cIdx) => (rIdx === r && cIdx === c ? !val : val))
        )
      );
      return;
    }

    // Wrong tile check: song has NOT been played yet in this round
    if (!cell.number || !playedSet.has(cell.number)) {
      const key = `${r}-${c}`;
      setMistakeCellKey(key);
      if (mistakeCellTimerRef.current) {
        window.clearTimeout(mistakeCellTimerRef.current);
      }
      mistakeCellTimerRef.current = window.setTimeout(() => {
        setMistakeCellKey((curr) => (curr === key ? null : curr));
      }, 1500);

      const now = Date.now();
      if (joinedName && now - lastMistakeReportAtRef.current > 800) {
        lastMistakeReportAtRef.current = now;
        fetch(`/api/rooms/${encodeURIComponent(roomCode)}/mistake`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ playerId, name: joinedName }),
        }).catch(() => {});
      }
      return;
    }

    setMarked((prev) =>
      prev.map((row, rIdx) =>
        row.map((val, cIdx) => (rIdx === r && cIdx === c ? true : val))
      )
    );
  };

  if (loadError) {
    return (
      <div className="mx-auto max-w-md">
        <div className="studio-card p-6 text-center">
          <h2 className="font-display text-xl font-bold">Duel Room Unavailable</h2>
          <p className="mt-2 text-sm" style={{ color: 'var(--text-secondary)' }}>
            {loadError}
          </p>
          <a
            href={window.location.pathname}
            className="studio-pill-shadow mt-4 inline-flex items-center justify-center rounded-xl px-5 py-2.5 text-sm font-bold"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
          >
            Back to Home
          </a>
        </div>
      </div>
    );
  }

  if (!room) {
    return (
      <div className="mx-auto flex max-w-md items-center justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin" style={{ color: 'var(--accent)' }} />
      </div>
    );
  }

  // Guest join screen (asks for nickname + 1-tap audio unlock)
  if (!joinedName) {
    return (
      <div className="mx-auto max-w-md">
        <form onSubmit={handleJoinSubmit} className="studio-card space-y-5 p-6">
          <div>
            <p
              className="text-[11px] font-bold tracking-widest uppercase"
              style={{ color: 'var(--accent)' }}
            >
              You&apos;re Invited • Room #{room.code}
            </p>
            <h2 className="font-display mt-1 text-2xl font-bold">{room.playlistName}</h2>
            <p className="mt-1.5 text-sm" style={{ color: 'var(--text-secondary)' }}>
              {room.players.length} {room.players.length === 1 ? 'player is' : 'players are'} already here.
              Enter your name below to get your bingo card and hear the music live.
            </p>
          </div>

          <div>
            <label
              className="mb-1.5 block text-xs font-bold uppercase"
              style={{ color: 'var(--text-muted)' }}
            >
              What&apos;s your name?
            </label>
            <input
              type="text"
              value={nicknameInput}
              onChange={(e) => setNicknameInput(e.target.value)}
              placeholder="e.g. Grandpa, Dad, Alex..."
              maxLength={24}
              autoFocus
              className="w-full rounded-xl border px-4 py-3 text-base focus:outline-none"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-color)',
                color: 'var(--text-primary)',
              }}
            />
          </div>

          <button
            type="submit"
            className="studio-pill-shadow inline-flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-base font-bold transition hover:opacity-90"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
          >
            <Volume2 className="h-5 w-5" />
            Join Game &amp; Turn On Sound
          </button>
        </form>
      </div>
    );
  }

  const currentTrack = room.currentTrack;

  return (
    <div className="mx-auto max-w-xl space-y-3.5">
      {/* Unmissable Invite Card for Host Before First Song Starts */}
      {isHost && room.currentIndex < 0 && (
        <section
          className="studio-card space-y-3 p-4 sm:p-5"
          style={{
            borderColor: 'var(--accent)',
            backgroundColor: 'var(--bg-surface)',
          }}
        >
          <div>
            <p className="text-[11px] font-bold tracking-widest uppercase" style={{ color: 'var(--accent)' }}>
              Step 1 — Invite Your Players
            </p>
            <p className="mt-0.5 text-sm" style={{ color: 'var(--text-secondary)' }}>
              Send this link to everyone playing. Once their names appear below, tap <strong>Start Playing</strong>!
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleNativeShare}
              className="studio-pill-shadow inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
            >
              <Share2 className="h-4 w-4" />
              Share Link
            </button>
            <button
              type="button"
              onClick={handleCopyJoinLink}
              className="inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold"
              style={{
                backgroundColor: copiedLink ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                borderColor: copiedLink ? 'var(--accent)' : 'var(--border-color)',
                color: copiedLink ? 'var(--accent)' : 'var(--text-primary)',
              }}
            >
              {copiedLink ? <Check className="h-4 w-4" /> : <Link2 className="h-4 w-4" />}
              {copiedLink ? 'Copied!' : 'Copy Link'}
            </button>
          </div>
        </section>
      )}

      {/* Live Room Header & Playback Sync Bar */}
      <section className="studio-card space-y-3 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3" style={{ borderColor: 'var(--border-color)' }}>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: connected ? '#22c55e' : '#f59e0b' }}
              title={connected ? 'Live synced' : 'Reconnecting...'}
            />
            <span className="font-mono-num text-xs font-bold uppercase" style={{ color: 'var(--accent)' }}>
              Room #{room.code}
            </span>
            <span
              className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
            >
              {room.gameOver
                ? 'Game Over'
                : room.targetLines >= 5
                ? 'Target: 5 Lines (Full!)'
                : `Target: ${room.targetLines} ${room.targetLines === 1 ? 'Line' : 'Lines'}`}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleCopyJoinLink}
              title="Copy invite link"
              className="inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition"
              style={{
                backgroundColor: copiedLink ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                borderColor: copiedLink ? 'var(--accent)' : 'var(--border-color)',
                color: copiedLink ? 'var(--accent)' : 'var(--text-primary)',
              }}
            >
              {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
              {copiedLink ? 'Copied!' : 'Invite'}
            </button>

            <button
              type="button"
              onClick={() => {
                setAudioUnlocked(true);
                setMuted((m) => !m);
              }}
              title={muted ? 'Unmute audio' : 'Mute audio'}
              className="rounded-xl border p-1.5 transition"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-color)',
                color: muted ? 'var(--accent)' : 'var(--text-secondary)',
              }}
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>

            {isHost && onLeave && (
              <button
                type="button"
                onClick={onLeave}
                title="End / Leave room view"
                className="rounded-xl border p-1.5 transition"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-color)',
                  color: 'var(--text-muted)',
                }}
              >
                <LogOut className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Connected Players Strip with Tally Points */}
        <div className="flex flex-wrap gap-1.5">
          {room.players.map((p) => (
            <span
              key={p.id}
              className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
              style={{
                backgroundColor: p.hasBingo ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                borderColor: p.hasBingo ? 'var(--accent)' : 'var(--border-color)',
                color: p.hasBingo ? 'var(--accent)' : 'var(--text-primary)',
              }}
            >
              {p.hasBingo && '🏆 '}
              {p.name}
              {p.isHost ? ' (Host)' : ''}
              <span
                className="font-mono-num rounded-full px-1.5 py-0.2 text-[10px] font-extrabold"
                style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--text-secondary)' }}
              >
                {p.points} pt{p.points === 1 ? '' : 's'}
              </span>
            </span>
          ))}
        </div>

        {/* Mobile audio unlock prompt if browser blocked autoplay */}
        {!audioUnlocked && !muted && (
          <button
            type="button"
            onClick={unlockPersistentAudio}
            className="studio-pill-shadow inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
          >
            <Volume2 className="h-4 w-4" />
            Tap Once to Enable Live Audio
          </button>
        )}

        {/* Now Playing Bar */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div
              className={`font-mono-num flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border text-lg font-extrabold ${
                room.revealNowPlaying && currentTrack
                  ? `cat-accent-${currentTrack.categoryIndex}`
                  : ''
              }`}
              style={
                room.revealNowPlaying && currentTrack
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
              {room.revealNowPlaying && currentTrack
                ? String(currentTrack.number).padStart(2, '0')
                : '?'}
            </div>

            <div className="min-w-0">
              <p className="text-[10px] font-bold tracking-widest uppercase" style={{ color: 'var(--accent)' }}>
                {room.currentIndex < 0
                  ? isHost
                    ? 'Press Start Playing when everyone is in'
                    : 'Waiting for host to start...'
                  : `Track ${room.currentIndex + 1} of ${room.queueLength}${
                      room.isPlaying ? ' • Live' : ' • Paused'
                    }`}
              </p>
              <p className="font-display truncate text-base font-bold sm:text-lg">
                {!currentTrack
                  ? room.playlistName
                  : room.revealNowPlaying
                  ? currentTrack.title
                  : 'Mystery Song Playing...'}
              </p>
              <p className="truncate text-xs" style={{ color: 'var(--text-secondary)' }}>
                {!currentTrack
                  ? 'Synced across all players in real time'
                  : room.revealNowPlaying
                  ? currentTrack.artist
                  : 'Listen closely and mark it on your card'}
              </p>
              {room.revealNowPlaying && room.showClues && currentTrack?.clue?.trim() && (
                <p
                  className="mt-1 inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-bold"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                >
                  Clue: {currentTrack.clue}
                </p>
              )}
            </div>
          </div>

          {isHost && (
            <button
              type="button"
              onClick={() => sendControl('reveal', !room.revealNowPlaying)}
              title={room.revealNowPlaying ? 'Hide song & number' : 'Show song & number'}
              className="inline-flex shrink-0 items-center gap-1 rounded-xl border px-3 py-2 text-xs font-semibold"
              style={{
                backgroundColor: room.revealNowPlaying ? 'var(--bg-subtle)' : 'var(--accent-soft)',
                borderColor: room.revealNowPlaying ? 'var(--border-color)' : 'var(--accent)',
                color: room.revealNowPlaying ? 'var(--text-primary)' : 'var(--accent)',
              }}
            >
              {room.revealNowPlaying ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            </button>
          )}
        </div>

        {/* Host Playback Controls */}
        {isHost && (
          <div className="space-y-2.5 border-t pt-3" style={{ borderColor: 'var(--border-color)' }}>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  unlockPersistentAudio();
                  sendControl(room.isPlaying ? 'pause' : 'play');
                }}
                className="studio-pill-shadow inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
              >
                {room.isPlaying ? (
                  <>
                    <Pause className="h-4 w-4" /> Pause All
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" /> {room.currentIndex < 0 ? 'Start Playing' : 'Resume All'}
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => sendControl('next')}
                disabled={room.currentIndex + 1 >= room.queueLength}
                className="inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold disabled:opacity-40"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-color)',
                  color: 'var(--text-primary)',
                }}
              >
                <SkipForward className="h-4 w-4" /> Next Song
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex cursor-pointer items-center gap-2 font-semibold">
                  <input
                    type="checkbox"
                    checked={room.autoPlayNext}
                    onChange={(e) => sendControl('autoplay', e.target.checked)}
                    className="h-3.5 w-3.5 rounded"
                    style={{ accentColor: 'var(--accent)' }}
                  />
                  Auto-play next song
                </label>

                <label className="inline-flex cursor-pointer items-center gap-2 font-semibold">
                  <input
                    type="checkbox"
                    checked={room.showOneAway}
                    onChange={(e) => sendControl('oneAway', e.target.checked)}
                    className="h-3.5 w-3.5 rounded"
                    style={{ accentColor: 'var(--accent)' }}
                  />
                  1-away alerts
                </label>
              </div>

              <button
                type="button"
                onClick={() => sendControl('reset')}
                className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-semibold"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-color)',
                  color: 'var(--text-primary)',
                }}
              >
                <RefreshCw className="h-3 w-3" />
                New Round
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Drink Once Mistake Alert Banner */}
      {visibleMistake && (
        <div
          className="daub-stamped rounded-2xl border px-4 py-2.5 text-center text-xs font-extrabold sm:text-sm"
          style={{
            backgroundColor: 'rgba(239, 68, 68, 0.16)',
            borderColor: '#ef4444',
            color: 'var(--text-primary)',
          }}
        >
          🍺 {visibleMistake.name} drink once!{' '}
          <span className="font-normal opacity-80">(wrong tile tapped)</span>
        </div>
      )}

      {/* One Away Notification Banner */}
      {room.showOneAway &&
        !room.stageWinner &&
        !room.gameOver &&
        room.oneAwayPlayers &&
        room.oneAwayPlayers.length > 0 && (
          <div
            className="daub-stamped rounded-2xl border px-4 py-2.5 text-center text-xs font-extrabold sm:text-sm"
            style={{
              backgroundColor: 'rgba(245, 158, 11, 0.16)',
              borderColor: '#f59e0b',
              color: 'var(--text-primary)',
            }}
          >
            🔥 {room.oneAwayPlayers.join(', ')}{' '}
            {room.oneAwayPlayers.length === 1 ? 'is' : 'are'} one away from Bingo!
          </div>
        )}

      {/* Stage Winner / Game Over Banner */}
      {(room.stageWinner || room.gameOver) && (
        <div
          className="daub-stamped studio-pill-shadow space-y-3 rounded-2xl border p-4 text-center"
          style={{
            backgroundColor: 'var(--accent-soft)',
            borderColor: 'var(--accent)',
            color: 'var(--text-primary)',
          }}
        >
          <div className="flex items-center justify-center gap-2 text-base font-extrabold" style={{ color: 'var(--accent)' }}>
            <Award className="h-5 w-5" />
            {room.gameOver && room.stageWinner && room.stageWinner.lines >= 5
              ? `FULL BINGO! ${room.stageWinner.name} wins 5 Lines! (+1 pt)`
              : room.gameOver
              ? 'Game Over — Final Standings'
              : `BINGO! ${room.stageWinner?.name} completed ${room.stageWinner?.lines} ${
                  room.stageWinner?.lines === 1 ? 'line' : 'lines'
                }! (+1 pt)`}
          </div>

          {room.scores && room.scores.length > 0 && (
            <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-bold">
              {room.scores.map((s, idx) => (
                <span
                  key={s.playerId}
                  className="font-mono-num rounded-full border px-3 py-1"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: idx === 0 && s.points > 0 ? 'var(--accent)' : 'var(--border-color)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {idx === 0 && s.points > 0 ? '🏆 ' : ''}
                  {s.name}: {s.points} pt{s.points === 1 ? '' : 's'}
                </span>
              ))}
            </div>
          )}

          {isHost && (
            <div className="flex flex-wrap items-center justify-center gap-2">
              {!room.gameOver && room.targetLines < 5 && (
                <button
                  type="button"
                  onClick={() => sendControl('nextStage')}
                  className="studio-pill-shadow inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                >
                  Continue → {room.targetLines + 1} Lines
                  {room.targetLines + 1 === 5 ? ' (Full Bingo)' : ''}
                </button>
              )}
              {!room.gameOver && (
                <button
                  type="button"
                  onClick={() => sendControl('endGame')}
                  className="inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-bold"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-color)',
                    color: 'var(--text-primary)',
                  }}
                >
                  End Game
                </button>
              )}
              {room.gameOver && (
                <button
                  type="button"
                  onClick={() => sendControl('reset')}
                  className="studio-pill-shadow inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  New Round (Keep Scores)
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Playable 5x5 Card (for BOTH Host and Guests!) */}
      {card && (
        <div className="studio-card overflow-hidden p-3.5 sm:p-5">
          <div className="mb-3 flex items-end justify-between border-b pb-2.5" style={{ borderColor: 'var(--border-color)' }}>
            <div>
              <p className="text-[10px] font-bold tracking-widest uppercase" style={{ color: 'var(--accent)' }}>
                {joinedName}&apos;s Card • Round {room.round}
              </p>
              <h3 className="font-display text-lg font-bold leading-tight sm:text-xl">
                {room.playlistName}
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
              #{String(card.cardNumber).padStart(3, '0')}
            </span>
          </div>

          {room.showCategories && (
            <div className="mb-2 grid grid-cols-5 gap-1.5 sm:gap-2">
              {room.columns.map((col, idx) => (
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
            {card.grid.map((row, rIdx) =>
              row.map((cell, cIdx) => {
                const isMarked = marked[rIdx]?.[cIdx] ?? false;
                const isMistake = mistakeCellKey === `${rIdx}-${cIdx}`;
                const cellText =
                  room.showClues && cell.track?.clue
                    ? cell.track.clue
                    : room.showSongTitles && cell.track
                    ? cell.track.title
                    : '';
                const hasText = Boolean(cellText);
                return (
                  <button
                    key={`${rIdx}-${cIdx}`}
                    type="button"
                    onClick={() => toggleCell(rIdx, cIdx)}
                    className={`cat-accent-${cIdx} relative flex aspect-square flex-col items-center justify-center overflow-hidden rounded-xl border p-1 transition hover:scale-[1.02] active:scale-[0.97] ${
                      isMistake ? 'tile-mistake' : ''
                    }`}
                    style={{
                      ...(isMistake
                        ? {
                            backgroundColor: 'rgba(239, 68, 68, 0.22)',
                            borderColor: '#ef4444',
                            color: '#ef4444',
                          }
                        : cell.isFree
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
                      ...(rIdx === 0 && !isMistake
                        ? { borderTopWidth: '3px', borderTopColor: 'var(--cat-color)' }
                        : {}),
                      ...(rIdx === 4 && !isMistake
                        ? { borderBottomWidth: '3px', borderBottomColor: 'var(--cat-color)' }
                        : {}),
                    }}
                  >
                    {isMistake ? (
                      <div className="flex flex-col items-center gap-0.5">
                        <span className="text-base font-black leading-none sm:text-lg">✕</span>
                        <span className="text-[9px] font-extrabold uppercase leading-none">
                          Not played
                        </span>
                      </div>
                    ) : cell.isFree ? (
                      room.theme === 'xmas' ? (
                        <LaughingSantaSvg className="h-11 w-11 sm:h-12 sm:w-12" />
                      ) : (
                        <div
                          className="flex h-10 w-10 items-center justify-center rounded-full border-2 sm:h-11 sm:w-11"
                          style={{ borderColor: 'var(--accent)' }}
                        >
                          <Star className="h-5 w-5 fill-current" />
                        </div>
                      )
                    ) : (
                      <>
                        {room.showNumbers && (
                          <span
                            className={`font-mono-num relative z-10 font-extrabold leading-none ${
                              hasText
                                ? 'mb-0.5 text-[10px] opacity-70 sm:text-xs'
                                : 'text-lg sm:text-2xl'
                            }`}
                          >
                            {cell.number ?? '—'}
                          </span>
                        )}
                        {hasText && (
                          <span
                            className={`relative z-10 w-full break-words text-center leading-[1.15] ${
                              room.showNumbers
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

          <div
            className="mt-3.5 border-t pt-3"
            style={{ borderColor: 'var(--border-color)' }}
          >
            <div className="flex items-center justify-between gap-2">
              {isHost ? (
                <button
                  type="button"
                  onClick={() => setCardOptionsOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition hover:opacity-80"
                  style={{
                    backgroundColor: cardOptionsOpen ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                    borderColor: cardOptionsOpen ? 'var(--accent)' : 'var(--border-color)',
                    color: cardOptionsOpen ? 'var(--accent)' : 'var(--text-secondary)',
                  }}
                >
                  {cardOptionsOpen ? <X className="h-3.5 w-3.5" /> : <Menu className="h-3.5 w-3.5" />}
                  Host Display
                </button>
              ) : (
                <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Tap matching songs as they play
                </span>
              )}

              <button
                type="button"
                onClick={handleRegenerateCard}
                className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition hover:opacity-80"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-color)',
                  color: 'var(--text-primary)',
                }}
              >
                <RefreshCw className="h-3 w-3" />
                New Card
              </button>
            </div>

            {isHost && cardOptionsOpen && (
              <div
                className="mt-2.5 flex flex-wrap items-center gap-3 border-t pt-2.5 text-xs font-semibold"
                style={{ borderColor: 'var(--border-color)', color: 'var(--text-secondary)' }}
              >
                <label className="inline-flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={room.showNumbers}
                    onChange={(e) =>
                      sendControl('display', undefined, {
                        field: 'showNumbers',
                        enabled: e.target.checked,
                      })
                    }
                    className="h-3.5 w-3.5 rounded"
                    style={{ accentColor: 'var(--accent)' }}
                  />
                  Numbers
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={room.showSongTitles}
                    onChange={(e) =>
                      sendControl('display', undefined, {
                        field: 'showSongTitles',
                        enabled: e.target.checked,
                      })
                    }
                    className="h-3.5 w-3.5 rounded"
                    style={{ accentColor: 'var(--accent)' }}
                  />
                  Titles
                </label>
                {room.columns.some((c) => c.tracks.some((t) => Boolean(t.clue?.trim()))) && (
                  <label className="inline-flex cursor-pointer items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={room.showClues}
                      onChange={(e) =>
                        sendControl('display', undefined, {
                          field: 'showClues',
                          enabled: e.target.checked,
                        })
                      }
                      className="h-3.5 w-3.5 rounded"
                      style={{ accentColor: 'var(--accent)' }}
                    />
                    Clues
                  </label>
                )}
                <label className="inline-flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={room.showCategories}
                    onChange={(e) =>
                      sendControl('display', undefined, {
                        field: 'showCategories',
                        enabled: e.target.checked,
                      })
                    }
                    className="h-3.5 w-3.5 rounded"
                    style={{ accentColor: 'var(--accent)' }}
                  />
                  Categories
                </label>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Simple Live Room Chat */}
      <section className="studio-card overflow-hidden p-3.5 sm:p-4">
        <button
          type="button"
          onClick={() => setChatOpen((v) => !v)}
          className="flex w-full items-center justify-between text-left"
        >
          <span className="inline-flex items-center gap-2 text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
            <MessageCircle className="h-4 w-4" style={{ color: 'var(--accent)' }} />
            Room Chat
            {(room.messages?.length || 0) > 0 && (
              <span
                className="font-mono-num rounded-full px-2 py-0.5 text-[10px] font-bold"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
              >
                {room.messages?.length}
              </span>
            )}
          </span>
          <span className="text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
            {chatOpen ? 'Hide' : 'Open'}
          </span>
        </button>

        {chatOpen && (
          <div className="mt-3 space-y-2.5 border-t pt-3" style={{ borderColor: 'var(--border-color)' }}>
            <div
              className="max-h-48 space-y-1.5 overflow-y-auto rounded-xl border p-2.5"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-color)',
              }}
            >
              {!room.messages || room.messages.length === 0 ? (
                <p className="py-3 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
                  No messages yet — say hi!
                </p>
              ) : (
                room.messages.map((m) => {
                  const isMine = m.playerId === playerId;
                  return (
                    <div
                      key={m.id}
                      className={`rounded-lg px-2.5 py-1.5 text-xs ${isMine ? 'ml-6' : 'mr-6'}`}
                      style={{
                        backgroundColor: isMine ? 'var(--accent-soft)' : 'var(--bg-surface)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <span className="font-bold" style={{ color: 'var(--accent)' }}>
                        {m.name}:{' '}
                      </span>
                      <span>{m.text}</span>
                    </div>
                  );
                })
              )}
              <div ref={chatEndRef} />
            </div>

            <form onSubmit={handleSendChat} className="flex gap-2">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Write a message..."
                maxLength={240}
                className="flex-1 rounded-xl border px-3 py-2 text-xs focus:outline-none"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-color)',
                  color: 'var(--text-primary)',
                }}
              />
              <button
                type="submit"
                disabled={!chatInput.trim() || sendingChat}
                className="inline-flex items-center justify-center rounded-xl px-3.5 py-2 text-xs font-bold disabled:opacity-40"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-contrast)',
                }}
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          </div>
        )}
      </section>
    </div>
  );
};
