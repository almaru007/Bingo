import type { BingoCard, BingoCell, CategoryColumn, NumberedTrack } from '../types';
import { getNumberedTracks, shuffleArray } from './categorize';

function normalizeClue(clue?: string): string {
  return (clue || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Generate a 5x5 bingo card from the 5 category columns.
 * Each column picks 5 random numbers from that column's assigned numbers (e.g. 1-12, 13-24, ...),
 * and avoids placing duplicate clues/hints on the same card.
 */
export function generateBingoCard(
  columns: CategoryColumn[],
  cardNumber: number,
  includeFreeCenter: boolean
): BingoCard {
  const numbered = getNumberedTracks(columns);
  const byCategory: NumberedTrack[][] = Array.from({ length: 5 }, (_, cIdx) =>
    numbered.filter((t) => t.categoryIndex === cIdx)
  );

  const usedClues = new Set<string>();

  // Pick 5 numbers per column, ensuring no clue/hint repeats on the card
  const colCells: BingoCell[][] = byCategory.map((tracks, colIdx) => {
    const shuffled = shuffleArray(tracks);
    const needed = includeFreeCenter && colIdx === 2 ? 4 : 5;
    const uniquePicks: NumberedTrack[] = [];
    const fallbackPicks: NumberedTrack[] = [];

    for (const track of shuffled) {
      const clueKey = normalizeClue(track.clue);
      if (clueKey && usedClues.has(clueKey)) {
        fallbackPicks.push(track);
        continue;
      }
      uniquePicks.push(track);
      if (clueKey) usedClues.add(clueKey);
      if (uniquePicks.length >= needed) break;
    }

    while (uniquePicks.length < needed && fallbackPicks.length > 0) {
      const next = fallbackPicks.shift();
      if (next) uniquePicks.push(next);
    }

    const cells: BingoCell[] = [];
    let pickIdx = 0;
    for (let row = 0; row < 5; row++) {
      if (includeFreeCenter && colIdx === 2 && row === 2) {
        cells.push({ number: null, isFree: true });
      } else {
        const track = uniquePicks[pickIdx++];
        cells.push({
          number: track ? track.number : null,
          track,
        });
      }
    }
    return cells;
  });

  // Transpose into 5 rows x 5 cols for rendering
  const grid: BingoCell[][] = Array.from({ length: 5 }, (_, row) =>
    Array.from({ length: 5 }, (__, col) => colCells[col][row])
  );

  return {
    id: `card-${cardNumber}-${Math.random().toString(36).slice(2, 7)}`,
    cardNumber,
    grid,
  };
}

export function generateBingoDeck(
  columns: CategoryColumn[],
  count: number,
  includeFreeCenter: boolean
): BingoCard[] {
  return Array.from({ length: count }, (_, i) =>
    generateBingoCard(columns, i + 1, includeFreeCenter)
  );
}

/**
 * Count completed bingo lines (rows, columns, and both diagonals) on a 5x5 grid.
 */
export function countBingoLines(marked: boolean[][]): number {
  let lines = 0;
  // Rows
  for (let r = 0; r < 5; r++) {
    if (marked[r].every(Boolean)) lines++;
  }
  // Columns
  for (let c = 0; c < 5; c++) {
    if (marked.every((row) => row[c])) lines++;
  }
  // Diagonals
  if ([0, 1, 2, 3, 4].every((i) => marked[i][i])) lines++;
  if ([0, 1, 2, 3, 4].every((i) => marked[i][4 - i])) lines++;

  return lines;
}

/**
 * Check if a 5x5 boolean marked grid has a winning line (row, col, or diagonal).
 */
export function hasBingoWin(marked: boolean[][]): boolean {
  return countBingoLines(marked) >= 1;
}

/**
 * Check if marking any single unmarked square would reach targetLines.
 */
export function isOneAwayFromTarget(marked: boolean[][], targetLines: number): boolean {
  if (countBingoLines(marked) >= targetLines) return false;
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      if (marked[r][c]) continue;
      const copy = marked.map((row) => [...row]);
      copy[r][c] = true;
      if (countBingoLines(copy) >= targetLines) return true;
    }
  }
  return false;
}
