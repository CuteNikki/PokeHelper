/** How many page numbers are around the current one, besides the first and last. */
const PAGES_AROUND = 1;

/** The page numbers to show: the first, the last, and the ones around the current one, with null for a gap. */
export function pageNumbers(page: number, pages: number): (number | null)[] {
  const shown = [...new Set([1, ...Array.from({ length: PAGES_AROUND * 2 + 1 }, (_, index) => page - PAGES_AROUND + index), pages])]
    .filter((number) => number >= 1 && number <= pages)
    .sort((a, b) => a - b);
  return shown.flatMap((number, index) => (index > 0 && number - shown[index - 1]! > 1 ? [null, number] : [number]));
}
