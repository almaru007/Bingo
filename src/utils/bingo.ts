import type { BingoCard, BingoCell, CategoryColumn, NumberedTrack } from '../types';
import { getNumberedTracks, shuffleArray } from './categorize';

/**
 * Generate a 5x5 bingo card from the 5 category columns.
 * Each column picks 5 random numbers from that column's assigned numbers (e.g. 1-12, 13-24, ...).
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

  // Pick 5 numbers per column
  const colCells: BingoCell[][] = byCategory.map((tracks, colIdx) => {
    const picked = shuffleArray(tracks).slice(0, 5);
    // Pad if fewer than 5 tracks exist in that column
    const cells: BingoCell[] = [];
    for (let row = 0; row < 5; row++) {
      if (includeFreeCenter && colIdx === 2 && row === 2) {
        cells.push({ number: null, isFree: true });
      } else {
        const track = picked[row];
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
 * Check if a 5x5 boolean marked grid has a winning line (row, col, or diagonal).
 */
export function hasBingoWin(marked: boolean[][]): boolean {
  // Rows
  for (let r = 0; r < 5; r++) {
    if (marked[r].every(Boolean)) return true;
  }
  // Columns
  for (let c = 0; c < 5; c++) {
    if (marked.every((row) => row[c])) return true;
  }
  // Diagonals
  if ([0, 1, 2, 3, 4].every((i) => marked[i][i])) return true;
  if ([0, 1, 2, 3, 4].every((i) => marked[i][4 - i])) return true;

  return false;
}
