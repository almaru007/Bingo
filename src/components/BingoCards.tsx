import React, { useEffect, useMemo, useState } from 'react';
import { Award, Check, Link2, Printer, RefreshCw, Sparkles, Star } from 'lucide-react';
import type { BingoCard, CategoryColumn } from '../types';
import { generateBingoCard, generateBingoDeck, hasBingoWin } from '../utils/bingo';
import { buildPlayerShareUrl } from '../utils/shareLink';

interface BingoCardsProps {
  columns: CategoryColumn[];
  playlistName: string;
  theme: 'vinyl' | '90s' | 'pro';
}

export const BingoCards: React.FC<BingoCardsProps> = ({ columns, playlistName, theme }) => {
  const [mode, setMode] = useState<'interactive' | 'print'>('interactive');
  const [includeFree, setIncludeFree] = useState(true);
  const [showNumbers, setShowNumbers] = useState(true);
  const [showSongTitles, setShowSongTitles] = useState(true);
  const [deckCount, setDeckCount] = useState(8);
  const [copiedLink, setCopiedLink] = useState(false);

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
    setMarked((prev) =>
      prev.map((row, rIdx) =>
        row.map((val, cIdx) => (rIdx === r && cIdx === c ? !val : val))
      )
    );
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

  return (
    <div className="space-y-6">
      {/* Controls */}
      <section className="no-print studio-card flex flex-wrap items-center justify-between gap-4 p-4 sm:px-5">
        <div
          className="inline-flex rounded-xl border p-1 text-xs font-bold"
          style={{
            backgroundColor: 'var(--bg-subtle)',
            borderColor: 'var(--border-color)',
          }}
        >
          <button
            type="button"
            onClick={() => setMode('interactive')}
            className="rounded-lg px-3.5 py-1.5 transition"
            style={
              mode === 'interactive'
                ? { backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }
                : { color: 'var(--text-secondary)' }
            }
          >
            Interactive Player Card
          </button>
          <button
            type="button"
            onClick={() => setMode('print')}
            className="rounded-lg px-3.5 py-1.5 transition"
            style={
              mode === 'print'
                ? { backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }
                : { color: 'var(--text-secondary)' }
            }
          >
            Batch Print Cards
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

          {mode === 'interactive' ? (
            <button
              type="button"
              onClick={regenerateInteractive}
              className="studio-pill-shadow inline-flex items-center gap-1.5 rounded-xl px-4 py-2 font-bold transition hover:opacity-90"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-contrast)',
              }}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              New Card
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
      </section>

      {/* Interactive Single Card */}
      {mode === 'interactive' && (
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

          <div className="studio-card overflow-hidden p-5 sm:p-6">
            <div
              className="mb-5 flex items-end justify-between border-b pb-4"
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
                      style={
                        cell.isFree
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
                            }
                      }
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
                          {/* Subtle ink dauber ring when marked */}
                          {isMarked && (
                            <span
                              className="daub-stamped pointer-events-none absolute inset-1.5 rounded-full border-2 border-white/40"
                              aria-hidden="true"
                            />
                          )}
                          {showNumbers && (
                            <span
                              className={`font-mono-num relative z-10 font-extrabold ${
                                showSongTitles ? 'text-base sm:text-xl' : 'text-xl sm:text-2xl'
                              }`}
                            >
                              {cell.number ?? '—'}
                            </span>
                          )}
                          {showSongTitles && cell.track && (
                            <span
                              className={`relative z-10 break-words text-center leading-tight ${
                                showNumbers
                                  ? 'mt-0.5 line-clamp-2 text-[9px] sm:text-[10px]'
                                  : 'line-clamp-4 text-[10px] font-semibold sm:text-xs'
                              } ${isMarked ? 'opacity-85' : ''}`}
                              style={!isMarked ? { color: 'var(--text-secondary)' } : undefined}
                            >
                              {cell.track.title}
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

              <div className="grid grid-cols-5 gap-1">
                {card.grid.map((row, rIdx) =>
                  row.map((cell, cIdx) => (
                    <div
                      key={`${rIdx}-${cIdx}`}
                      className={`flex aspect-square flex-col items-center justify-center rounded border p-1 ${
                        cell.isFree
                          ? 'border-neutral-900 bg-amber-100 font-black text-neutral-900'
                          : 'border-neutral-300 bg-neutral-50 text-neutral-900'
                      }`}
                    >
                      {cell.isFree ? (
                        <span className="text-[11px] font-black tracking-wider uppercase">
                          FREE
                        </span>
                      ) : (
                        <>
                          {showNumbers && (
                            <span
                              className={`font-mono-num font-extrabold ${
                                showSongTitles ? 'text-sm' : 'text-lg'
                              }`}
                            >
                              {cell.number ?? '—'}
                            </span>
                          )}
                          {showSongTitles && cell.track && (
                            <span
                              className={`break-words text-center leading-tight text-neutral-700 ${
                                showNumbers
                                  ? 'mt-0.5 line-clamp-2 text-[8px]'
                                  : 'line-clamp-4 text-[10px] font-semibold'
                              }`}
                            >
                              {cell.track.title}
                            </span>
                          )}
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
