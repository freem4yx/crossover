/**
 * Numerical derivative for the tangent line. Uses central differences and
 * falls back to a one-sided difference at the edge of a function's domain.
 */
export function derivativeAt(
  fn: (x: number) => number,
  x: number,
  h = 1e-5,
): number {
  const y = fn(x)
  if (!Number.isFinite(y)) return Number.NaN

  const right = (fn(x + h) - y) / h
  const left = (y - fn(x - h)) / h

  if (Number.isFinite(right) && Number.isFinite(left)) {
    return (right + left) / 2
  }
  if (Number.isFinite(right)) return right
  if (Number.isFinite(left)) return left
  return Number.NaN
}
