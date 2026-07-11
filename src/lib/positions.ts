/**
 * Fractional ordering. Items keep a float `position`; inserting between two
 * neighbors takes the midpoint. At team scale precision never runs out in
 * practice; if it ever does we fall back to appending at the end.
 */
export const POSITION_STEP = 1024

export function positionBetween(before: number | null, after: number | null): number {
  if (before === null && after === null) return POSITION_STEP
  if (before === null) return (after as number) / 2
  if (after === null) return before + POSITION_STEP
  const mid = (before + after) / 2
  if (mid > before && mid < after) return mid
  return before + POSITION_STEP // precision exhausted — append
}

export function endPosition(items: { position: number }[]): number {
  return items.length ? Math.max(...items.map((i) => i.position)) + POSITION_STEP : POSITION_STEP
}

/** Position for dropping at `index` within an ordered list (target excluded). */
export function positionAtIndex(sorted: { position: number }[], index: number): number {
  const before = index > 0 ? sorted[index - 1].position : null
  const after = index < sorted.length ? sorted[index].position : null
  return positionBetween(before, after)
}
