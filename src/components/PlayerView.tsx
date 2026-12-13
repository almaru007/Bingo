import React, { useEffect, useMemo, useState } from 'react';
import { Award, Menu, RefreshCw, RotateCcw, Star, X } from 'lucide-react';
import type { BingoCard } from '../types';
import { hasBingoWin } from '../utils/bingo';
import {
  generatePlayerCardFromSession,
  type PlayerSessionConfig,
} from '../utils/shareLink';

interface PlayerViewProps {
  session: PlayerSessionConfig;
}

interface StoredPlayerState {
  card: BingoCard;
  marked: boolean[][];
}

function createInitialMarked(includeFree: boolean): boolean[][] {
  return Array.from({ length: 5 }, (_, r) =>
    Array.from({ length: 5 }, (__, c) => includeFree && r === 2 && c === 2)
  );
}

export const PlayerView: React.FC<PlayerViewProps> = ({ session }) => {
  const [showNumbers, setShowNumbers] = useState(session.showNumbers);
  const [showTitles, setShowTitles] = useState(session.showSongTitles);
  const [showClues, setShowClues] = useState(session.showClues);
  const [showCategories, setShowCategories] = useState(session.showCategories);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [state, setState] = useState<StoredPlayerState>(() => {
    try {
      const raw = localStorage.getItem(session.sessionKey);
      if (raw) {
        const parsed = JSON.parse(raw) as StoredPlayerState;
        if (parsed?.card?.grid?.length === 5 && parsed?.marked?.length === 5) {
          return parsed;
        }
      }
    } catch {
      // Ignore corrupt storage
    }
    return {
      card: generatePlayerCardFromSession(session, Math.floor(Math.random() * 900) + 100),
      marked: createInitialMarked(session.includeFree),
    };
  });

  useEffect(() => {
    try {
      localStorage.setItem(session.sessionKey, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [session.sessionKey, state]);

  const isBingo = useMemo(() => hasBingoWin(state.marked), [state.marked]);

  const toggleCell = (r: number, c: number) => {
    setState((prev) => ({
      ...prev,
      marked: prev.marked.map((row, rIdx) =>
        row.map((val, cIdx) => (rIdx === r && cIdx === c ? !val : val))
      ),
    }));
  };

  const handleNewCard = () => {
    setState({
      card: generatePlayerCardFromSession(session, state.card.cardNumber + 1),
      marked: createInitialMarked(session.includeFree),
    });
  };

  const handleClearMarks = () => {
    setState((prev) => ({
      ...prev,
      marked: createInitialMarked(session.includeFree),
    }));
  };

  return (
    <div className="mx-auto max-w-xl space-y-4">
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

      <div className="studio-card overflow-hidden p-4 sm:p-6">
        <div
          className="mb-4 flex items-end justify-between border-b pb-3.5"
          style={{ borderColor: 'var(--border-color)' }}
        >
          <div>
            <p
              className="text-[11px] font-bold tracking-widest uppercase"
              style={{ color: 'var(--accent)' }}
            >
              Music Bingo • Player Card
            </p>
            <h2 className="font-display text-xl font-bold leading-tight sm:text-2xl">
              {session.title}
            </h2>
          </div>
          <span
            className="font-mono-num rounded-full border px-3 py-1 text-xs font-bold"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-color)',
              color: 'var(--text-secondary)',
            }}
          >
            #{String(state.card.cardNumber).padStart(3, '0')}
          </span>
        </div>

        {/* Category Headers */}
        {showCategories && (
          <div className="mb-2 grid grid-cols-5 gap-1.5 sm:gap-2">
            {session.categories.map((catName, idx) => (
              <div
                key={`${catName}-${idx}`}
                className={`cat-accent-${idx} flex min-h-10 items-center justify-center rounded-xl px-1 py-1.5 text-center text-[10px] font-extrabold leading-tight sm:min-h-11 sm:text-[11px]`}
                style={{ backgroundColor: 'var(--cat-color)', color: 'var(--cat-contrast)' }}
              >
                {catName}
              </div>
            ))}
          </div>
        )}

        {/* 5x5 Interactive Grid */}
        <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
          {state.card.grid.map((row, rIdx) =>
            row.map((cell, cIdx) => {
              const isMarked = state.marked[rIdx][cIdx];
              return (
                <button
                  key={`${rIdx}-${cIdx}`}
                  type="button"
                  onClick={() => toggleCell(rIdx, cIdx)}
                  className={`cat-accent-${cIdx} relative flex aspect-square flex-col items-center justify-center overflow-hidden rounded-xl border p-1 transition hover:scale-[1.02] active:scale-[0.97]`}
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
                      <span className="text-[10px] font-black tracking-wider uppercase sm:text-[11px]">
                        FREE
                      </span>
                    </div>
                  ) : (
                    <>
                      {(() => {
                        const cellText =
                          showClues && cell.number && session.clues[cell.number - 1]
                            ? session.clues[cell.number - 1]
                            : showTitles && cell.number
                            ? session.songs[cell.number - 1] || cell.track?.title || ''
                            : '';
                        const hasText = Boolean(cellText);
                        return (
                          <>
                            {showNumbers && (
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

        {/* Clean Footer Actions + Collapsible Display Options */}
        <div
          className="mt-4 border-t pt-3.5 text-xs"
          style={{ borderColor: 'var(--border-color)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setOptionsOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 font-bold transition hover:opacity-80"
              style={{
                backgroundColor: optionsOpen ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                borderColor: optionsOpen ? 'var(--accent)' : 'var(--border-color)',
                color: optionsOpen ? 'var(--accent)' : 'var(--text-secondary)',
              }}
            >
              {optionsOpen ? <X className="h-3.5 w-3.5" /> : <Menu className="h-3.5 w-3.5" />}
              Options
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleClearMarks}
                className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 font-semibold transition hover:opacity-80"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-color)',
                  color: 'var(--text-secondary)',
                }}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Clear
              </button>
              <button
                type="button"
                onClick={handleNewCard}
                className="studio-pill-shadow inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 font-bold transition hover:opacity-90"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-contrast)',
                }}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                New Card
              </button>
            </div>
          </div>

          {optionsOpen && (
            <div
              className="mt-3 flex flex-wrap items-center gap-3 border-t pt-3"
              style={{ borderColor: 'var(--border-color)' }}
            >
              <label
                className="inline-flex cursor-pointer items-center gap-1.5 font-semibold"
                style={{ color: 'var(--text-primary)' }}
              >
                <input
                  type="checkbox"
                  checked={showCategories}
                  onChange={(e) => setShowCategories(e.target.checked)}
                  className="h-3.5 w-3.5 rounded"
                  style={{ accentColor: 'var(--accent)' }}
                />
                Categories
              </label>
              <label
                className="inline-flex cursor-pointer items-center gap-1.5 font-semibold"
                style={{ color: 'var(--text-primary)' }}
              >
                <input
                  type="checkbox"
                  checked={showNumbers}
                  onChange={(e) => setShowNumbers(e.target.checked)}
                  className="h-3.5 w-3.5 rounded"
                  style={{ accentColor: 'var(--accent)' }}
                />
                Numbers
              </label>
              {session.clues.length > 0 && (
                <label
                  className="inline-flex cursor-pointer items-center gap-1.5 font-semibold"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <input
                    type="checkbox"
                    checked={showClues}
                    onChange={(e) => setShowClues(e.target.checked)}
                    className="h-3.5 w-3.5 rounded"
                    style={{ accentColor: 'var(--accent)' }}
                  />
                  Clues
                </label>
              )}
              {session.songs.length > 0 && (
                <label
                  className="inline-flex cursor-pointer items-center gap-1.5 font-semibold"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <input
                    type="checkbox"
                    checked={showTitles}
                    onChange={(e) => setShowTitles(e.target.checked)}
                    className="h-3.5 w-3.5 rounded"
                    style={{ accentColor: 'var(--accent)' }}
                  />
                  Song Titles
                </label>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
