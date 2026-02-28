// ============================================================
// Pure math utilities – no DOM dependencies
// ============================================================

/** Winsorize array at given percentile bounds (in-place copy) */
export function winsorize(values: number[], lower = 0.05, upper = 0.95): number[] {
  if (values.length === 0) return []
  const sorted = [...values].sort((a, b) => a - b)
  const lo = sorted[Math.floor(sorted.length * lower)] ?? sorted[0]
  const hi = sorted[Math.ceil(sorted.length * upper) - 1] ?? sorted[sorted.length - 1]
  return values.map(v => Math.max(lo, Math.min(hi, v)))
}

/** Percentile rank 0-100 of value within array */
export function percentileRank(value: number, arr: number[]): number {
  if (arr.length === 0) return 50
  let below = 0
  for (const v of arr) if (v < value) below++
  return (below / arr.length) * 100
}

/** Z-score of values, then scale to 0-100 with cap at ±3σ */
export function zScoreTo100(value: number, mean: number, std: number): number {
  if (std === 0) return 50
  const z = (value - mean) / std
  return Math.max(0, Math.min(100, 50 + z * (50 / 3)))
}

/** Mean of array, ignoring NaN */
export function mean(arr: number[]): number {
  const valid = arr.filter(v => isFinite(v))
  if (valid.length === 0) return NaN
  return valid.reduce((s, v) => s + v, 0) / valid.length
}

/** Standard deviation */
export function stddev(arr: number[]): number {
  const m = mean(arr)
  if (!isFinite(m)) return NaN
  const valid = arr.filter(v => isFinite(v))
  if (valid.length < 2) return 0
  const variance = mean(valid.map(v => (v - m) ** 2))
  return Math.sqrt(variance)
}

/** Median */
export function median(arr: number[]): number {
  const valid = arr.filter(v => isFinite(v)).sort((a, b) => a - b)
  if (valid.length === 0) return NaN
  const mid = Math.floor(valid.length / 2)
  return valid.length % 2 === 0 ? (valid[mid - 1] + valid[mid]) / 2 : valid[mid]
}

/** Downside deviation (relative to 0) */
export function downsideDev(arr: number[]): number {
  const valid = arr.filter(v => isFinite(v))
  if (valid.length === 0) return NaN
  const negSquares = valid.map(v => v < 0 ? v * v : 0)
  return Math.sqrt(mean(negSquares))
}

/**
 * CAGR from first to last value, over n periods.
 * Returns NaN if inputs are invalid or negative start.
 */
export function cagr(start: number, end: number, periods: number): number {
  if (!isFinite(start) || !isFinite(end) || periods <= 0) return NaN
  if (start <= 0) return NaN
  return (end / start) ** (1 / periods) - 1
}

/**
 * Theil-Sen slope estimator (robust linear regression).
 * Returns [slope, intercept].
 */
export function theilSenSlope(xs: number[], ys: number[]): [number, number] {
  if (xs.length !== ys.length || xs.length < 2) return [0, mean(ys)]
  const slopes: number[] = []
  for (let i = 0; i < xs.length - 1; i++) {
    for (let j = i + 1; j < xs.length; j++) {
      const dx = xs[j] - xs[i]
      if (dx !== 0) slopes.push((ys[j] - ys[i]) / dx)
    }
  }
  if (slopes.length === 0) return [0, mean(ys)]
  const slope = median(slopes)
  const intercept = median(ys) - slope * median(xs)
  return [slope, intercept]
}

/**
 * OLS slope for time series.
 * Returns slope per period.
 */
export function olsSlope(ys: number[]): number {
  if (ys.length < 2) return 0
  const n = ys.length
  const xs = ys.map((_, i) => i)
  const mx = mean(xs)
  const my = mean(ys)
  const num = xs.reduce((s, x, i) => s + (x - mx) * (ys[i] - my), 0)
  const den = xs.reduce((s, x) => s + (x - mx) ** 2, 0)
  return den === 0 ? 0 : num / den
}

/** Clamp value to [min, max] */
export function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v))
}

/** Normalize array to 0-100 based on min-max */
export function minMaxNorm(value: number, min: number, max: number): number {
  if (max === min) return 50
  return clamp(((value - min) / (max - min)) * 100, 0, 100)
}

/** Cross-sectional percentile rank scores (0-100) for a list of values */
export function crossSectionalRank(values: number[]): number[] {
  const n = values.length
  if (n === 0) return []
  if (n === 1) return [0]
  const sorted = [...values].map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v)
  const ranks = new Array(n).fill(0)
  sorted.forEach(({ i }, rank) => {
    ranks[i] = (rank / (n - 1)) * 100
  })
  return ranks
}

/** Convert percent string "12.5%" -> 0.125, or passthrough number */
export function toDecimal(v: number | string | null | undefined): number | undefined {
  if (v === null || v === undefined || v === '') return undefined
  if (typeof v === 'string') {
    const trimmed = v.trim().replace('%', '')
    const n = parseFloat(trimmed)
    if (!isFinite(n)) return undefined
    return v.includes('%') ? n / 100 : n
  }
  return isFinite(v) ? v : undefined
}

/** Safe division */
export function safeDivide(a: number, b: number): number | undefined {
  if (b === 0 || !isFinite(b)) return undefined
  return a / b
}
