import React, { useState } from 'react';
import { Dices, Music2, Pause, Play, RotateCcw, Undo2, Volume2 } from 'lucide-react';
import type { CategoryColumn, NumberedTrack, Track } from '../types';
import { getNumberedTracks } from '../utils/categorize';

interface HostTrackerProps {
  columns: CategoryColumn[];
  calledNumbers: number[];
  onToggleCall: (num: number) => void;
  onCallRandom: () => void;
  onUndoLast: () => void;
  onResetCalls: () => void;
  playingPreviewId: string | null;
  onTogglePreview: (track: Track) => void;
  onGoToMusic?: () => void;
}

export const HostTracker: React.FC<HostTrackerProps> = ({
  columns,
  calledNumbers,
  onToggleCall,
  onCallRandom,
  onUndoLast,
  onResetCalls,
  playingPreviewId,
  onTogglePreview,
  onGoToMusic,
}) => {
  const [mobileColFilter, setMobileColFilter] = useState<number | 'all'>('all');
  const numbered = getNumberedTracks(columns);
  const calledSet = new Set(calledNumbers);
  const lastNumber = calledNumbers[calledNumbers.length - 1];
  const lastTrack: NumberedTrack | undefined = numbered.find((t) => t.number === lastNumber);

  if (numbered.length === 0) {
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
              Choose a ready-made playlist or paste a Spotify link to start calling songs.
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

  return (
    <div className="space-y-6">
      {/* DJ / Caller Console Banner */}
      <section className="studio-card flex flex-col justify-between gap-5 p-5 sm:p-6 lg:flex-row lg:items-center">
        <div className="flex items-center gap-4">
          <div
            className={`font-mono-num studio-pill-shadow flex h-18 w-18 shrink-0 items-center justify-center rounded-2xl border text-3xl font-extrabold ${
              lastTrack ? `cat-accent-${lastTrack.categoryIndex}` : ''
            }`}
            style={
              lastTrack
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
            {lastTrack ? String(lastTrack.number).padStart(2, '0') : '—'}
          </div>

          <div className="min-w-0">
            <p
              className="text-[11px] font-bold tracking-widest uppercase"
              style={{ color: 'var(--accent)' }}
            >
              {lastTrack ? `Now Calling • ${lastTrack.categoryName}` : 'Caller Console Ready'}
            </p>
            <h2 className="font-display truncate text-xl font-bold sm:text-2xl">
              {lastTrack ? lastTrack.title : 'Tap Call Next Song to begin'}
            </h2>
            <p className="truncate text-sm" style={{ color: 'var(--text-secondary)' }}>
              {lastTrack
                ? lastTrack.artist
                : `${calledNumbers.length} of ${numbered.length} songs called`}
            </p>
            {lastTrack?.clue?.trim() && (
              <p
                className="mt-1.5 inline-flex items-center rounded-md px-2.5 py-0.5 text-xs font-bold"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  color: 'var(--accent)',
                }}
              >
                Clue: {lastTrack.clue}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {lastTrack?.previewUrl && (
            <button
              type="button"
              onClick={() => onTogglePreview(lastTrack)}
              className="inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition hover:opacity-85"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--accent)',
                color: 'var(--accent)',
              }}
            >
              {playingPreviewId === lastTrack.id ? (
                <>
                  <Pause className="h-4 w-4" /> Pause Clip
                </>
              ) : (
                <>
                  <Volume2 className="h-4 w-4" /> Play Clip
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onCallRandom}
            disabled={calledNumbers.length >= numbered.length}
            title="Shortcut: Right Arrow (→) or Media Next key"
            className="studio-pill-shadow inline-flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold transition hover:opacity-90 disabled:opacity-40 sm:w-auto sm:py-2.5"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-contrast)',
            }}
          >
            <Dices className="h-4 w-4" />
            Call Next Song
            <kbd
              className="hidden rounded px-1.5 py-0.5 font-mono text-[10px] font-bold sm:inline-block"
              style={{
                backgroundColor: 'rgba(0,0,0,0.18)',
                color: 'var(--accent-contrast)',
              }}
            >
              →
            </kbd>
          </button>

          <button
            type="button"
            onClick={onUndoLast}
            disabled={calledNumbers.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition disabled:opacity-40"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-color)',
              color: 'var(--text-primary)',
            }}
          >
            <Undo2 className="h-3.5 w-3.5" />
            Undo
          </button>

          <button
            type="button"
            onClick={onResetCalls}
            disabled={calledNumbers.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition disabled:opacity-40"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-color)',
              color: 'var(--accent)',
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>
      </section>

      {/* Progress & Call History Strip */}
      <div
        className="studio-card flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
        style={{ color: 'var(--text-secondary)' }}
      >
        <span>
          Called:{' '}
          <strong className="font-mono-num" style={{ color: 'var(--text-primary)' }}>
            {calledNumbers.length}
          </strong>{' '}
          / {numbered.length}
        </span>
        {calledNumbers.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span style={{ color: 'var(--text-muted)' }}>Recent:</span>
            {calledNumbers.slice(-12).map((n) => (
              <span
                key={n}
                className="font-mono-num rounded-md px-2 py-0.5 text-[11px] font-bold"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  color: 'var(--accent)',
                }}
              >
                {String(n).padStart(2, '0')}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Mobile Category Filter Pills */}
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
          All ({numbered.length})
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

      {/* 60-Number Master Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-5">
        {columns.map((col, colIdx) => {
          const colTracks = numbered.filter((t) => t.categoryIndex === colIdx);
          const colCalledCount = colTracks.filter((t) => calledSet.has(t.number)).length;
          const hiddenOnMobile = mobileColFilter !== 'all' && mobileColFilter !== colIdx;

          return (
            <div
              key={col.id}
              className={`studio-card cat-accent-${colIdx} overflow-hidden ${
                hiddenOnMobile ? 'hidden xl:block' : ''
              }`}
            >
              <div className="h-1.5 w-full" style={{ backgroundColor: 'var(--cat-color)' }} />
              <div
                className="flex items-center justify-between border-b px-3.5 py-3"
                style={{ borderColor: 'var(--border-color)' }}
              >
                <h3 className="font-display truncate text-sm font-bold">{col.name}</h3>
                <span
                  className="font-mono-num rounded-full px-2 py-0.5 text-[10px] font-bold"
                  style={{
                    backgroundColor: 'var(--cat-bg)',
                    color: 'var(--cat-color)',
                  }}
                >
                  {colCalledCount}/{colTracks.length}
                </span>
              </div>

              <div className="space-y-1.5 p-2.5">
                {colTracks.map((track) => {
                  const isCalled = calledSet.has(track.number);
                  const isPlaying = playingPreviewId === track.id;

                  return (
                    <div
                      key={track.id}
                      className="flex items-center gap-2.5 rounded-xl border p-2.5 text-xs transition sm:gap-2 sm:p-2"
                      style={
                        isCalled
                          ? {
                              backgroundColor: 'var(--cat-bg)',
                              borderColor: 'var(--cat-color)',
                            }
                          : {
                              backgroundColor: 'var(--bg-subtle)',
                              borderColor: 'var(--border-color)',
                            }
                      }
                    >
                      <button
                        type="button"
                        onClick={() => onToggleCall(track.number)}
                        className="flex min-w-0 flex-1 items-center gap-2.5 text-left sm:gap-2"
                      >
                        <span
                          className="font-mono-num inline-flex h-7 w-8 shrink-0 items-center justify-center rounded-md text-xs font-bold transition sm:h-6 sm:w-7"
                          style={
                            isCalled
                              ? {
                                  backgroundColor: 'var(--cat-color)',
                                  color: 'var(--cat-contrast)',
                                }
                              : {
                                  backgroundColor: 'var(--bg-muted)',
                                  color: 'var(--text-primary)',
                                }
                          }
                        >
                          {String(track.number).padStart(2, '0')}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p
                            className={`truncate font-semibold ${isCalled ? 'line-through opacity-80' : ''}`}
                            style={{ color: 'var(--text-primary)' }}
                          >
                            {track.title}
                          </p>
                          <p
                            className="truncate text-[11px]"
                            style={{ color: 'var(--text-secondary)' }}
                          >
                            {track.artist}
                            {track.clue?.trim() ? ` • Clue: ${track.clue}` : ''}
                          </p>
                        </div>
                      </button>

                      {track.previewUrl && (
                        <button
                          type="button"
                          onClick={() => onTogglePreview(track)}
                          title={isPlaying ? 'Pause preview' : 'Play preview'}
                          className="shrink-0 rounded-lg p-1.5 transition"
                          style={
                            isPlaying
                              ? { backgroundColor: 'var(--cat-color)', color: 'var(--cat-contrast)' }
                              : { color: 'var(--text-muted)' }
                          }
                        >
                          {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
