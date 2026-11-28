/**
 * Arrange photos: pure list moves used by the admin "Arrange photos" dialog.
 * Kept separate so the ordering rules are testable without a browser.
 */

/** Move the item at `from` so it ends up at index `to` (others shift). */
export function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  if (from === to || from < 0 || from >= list.length) return list.slice();
  const target = Math.max(0, Math.min(to, list.length - 1));
  const next = list.slice();
  const [item] = next.splice(from, 1);
  next.splice(target, 0, item);
  return next;
}

/** True when two id lists differ in order or content. */
export function orderChanged(a: readonly number[], b: readonly number[]): boolean {
  return a.length !== b.length || a.some((id, i) => id !== b[i]);
}
