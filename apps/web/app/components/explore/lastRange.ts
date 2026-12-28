import { formatRange, parseRange, type Range } from "./range";

const KEY = "wynd.lastRange";

// Storage can be turned off or full. The range is then only not remembered.

export function readLastRange(): Range | null {
  try {
    return parseRange(localStorage.getItem(KEY));
  } catch {
    return null;
  }
}

export function rememberRange(range: Range): void {
  try {
    localStorage.setItem(KEY, formatRange(range));
  } catch {}
}
