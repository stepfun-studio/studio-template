/** Deterministic, supported placements. All dimensions are metres. */
import type { Book, BookPlacement, SectionId } from '../types';
import { SECTIONS } from '../data/books';
import { mulberry32, randRange } from './prng';

export const BAY_WIDTH = 0.52;
export const BAY_GAP = 0.016;
export const BAY_DEPTH = 0.32;
export const BAY_HEIGHT = 1.5;
export const SHELVES_PER_BAY = 3;
export const BASE_HEIGHT = 0.12;
export const TOP_HEIGHT = 0.045;
export const BOARD_THICKNESS = 0.026;
export const SIDE_PANEL = 0.024;
const INNER_WIDTH = BAY_WIDTH - SIDE_PANEL * 2;
const SHELF_PITCH = (BAY_HEIGHT - BASE_HEIGHT - TOP_HEIGHT) / SHELVES_PER_BAY;

export function shelfTopY(shelf: number): number {
  return BASE_HEIGHT + shelf * SHELF_PITCH;
}
export function bayCenterX(index: number): number {
  const width = SECTIONS.length * BAY_WIDTH + (SECTIONS.length - 1) * BAY_GAP;
  return -width / 2 + index * (BAY_WIDTH + BAY_GAP) + BAY_WIDTH / 2;
}
export interface BoardSpec {
  position: [number, number, number];
  size: [number, number, number];
}
export interface BaySpec {
  section: SectionId;
  bayIndex: number;
  center: [number, number, number];
  boards: BoardSpec[];
}
export interface ShelfLayout {
  placements: BookPlacement[];
  bays: BaySpec[];
  totalWidth: number;
  totalHeight: number;
}
function buildBayBoards(index: number): BoardSpec[] {
  const cx = bayCenterX(index);
  const sideX = (BAY_WIDTH - SIDE_PANEL) / 2;
  const boards: BoardSpec[] = [
    { position: [cx - sideX, BAY_HEIGHT / 2, 0], size: [SIDE_PANEL, BAY_HEIGHT, BAY_DEPTH] },
    { position: [cx + sideX, BAY_HEIGHT / 2, 0], size: [SIDE_PANEL, BAY_HEIGHT, BAY_DEPTH] },
    { position: [cx, BAY_HEIGHT - TOP_HEIGHT / 2, 0], size: [INNER_WIDTH, TOP_HEIGHT, BAY_DEPTH] },
    { position: [cx, BASE_HEIGHT / 2, 0], size: [INNER_WIDTH, BASE_HEIGHT, BAY_DEPTH] },
    { position: [cx, BAY_HEIGHT / 2, -BAY_DEPTH / 2 + 0.006], size: [INNER_WIDTH, BAY_HEIGHT - TOP_HEIGHT, 0.012] },
  ];
  for (let s = 1; s < SHELVES_PER_BAY; s++) {
    boards.push({ position: [cx, shelfTopY(s) - BOARD_THICKNESS / 2, 0], size: [INNER_WIDTH, BOARD_THICKNESS, BAY_DEPTH] });
  }
  return boards;
}

export function computeShelfLayout(books: Book[]): ShelfLayout {
  const placements: BookPlacement[] = [];
  const bays: BaySpec[] = [];
  SECTIONS.forEach((section, bayIndex) => {
    const rng = mulberry32(0x9e3779b9 ^ (bayIndex * 2654435761));
    const sorted = books.filter(b => b.section === section.id).sort((a, b) => b.dimensions.height - a.dimensions.height);
    // Round-robin keeps every level populated, with large and small volumes in each row.
    const rows = Array.from({ length: SHELVES_PER_BAY }, (_, s) => sorted.filter((_, i) => i % SHELVES_PER_BAY === s));
    let sectionIndex = 0;
    rows.forEach((row, shelf) => {
      const entries = row.map(book => {
        const yaw = randRange(rng, -0.018, 0.018);
        const width = book.dimensions.width * Math.cos(yaw) + book.dimensions.depth * Math.abs(Math.sin(yaw));
        return { book, yaw, width };
      });
      const total = entries.reduce((sum, e) => sum + e.width, 0);
      const gap = entries.length > 1 ? Math.min(0.028, (INNER_WIDTH - 0.028 - total) / (entries.length - 1)) : 0;
      if (gap < 0.008) throw new Error(`Books exceed shelf capacity: ${section.id}/${shelf}`);
      const used = total + gap * Math.max(0, entries.length - 1);
      let cursor = bayCenterX(bayIndex) - used / 2;
      entries.forEach(({ book, yaw, width }) => {
        placements.push({
          book, index: placements.length, sectionIndex: sectionIndex++, section: section.id,
          position: [cursor + width / 2, shelfTopY(shelf) + book.dimensions.height / 2, 0.105 - book.dimensions.depth / 2 + randRange(rng, -0.008, 0.008)],
          rotation: [0, yaw, 0], flat: false,
        });
        cursor += width + gap;
      });
    });
    bays.push({ section: section.id, bayIndex, center: [bayCenterX(bayIndex), BAY_HEIGHT / 2, 0.04], boards: buildBayBoards(bayIndex) });
  });
  return { placements, bays, totalWidth: SECTIONS.length * BAY_WIDTH + (SECTIONS.length - 1) * BAY_GAP, totalHeight: BAY_HEIGHT };
}
