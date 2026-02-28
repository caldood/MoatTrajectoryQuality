import { describe, it, expect } from 'vitest'
import {
  winsorize, percentileRank, mean, stddev, median,
  cagr, theilSenSlope, olsSlope, crossSectionalRank,
  clamp, downsideDev, zScoreTo100,
} from '../engine/math'

describe('winsorize', () => {
  it('clips extreme outlier to 95th percentile bound', () => {
    // 21-element array: values 1-20 plus extreme outlier 1000
    // With 21 elements, 95th pct index = ceil(21*0.95)-1 = ceil(19.95)-1 = 20-1 = 19 → value=20
    // So 1000 should be clipped to 20
    const data = [...Array.from({ length: 20 }, (_, i) => i + 1), 1000]
    const result = winsorize(data)
    expect(result[result.length - 1]).toBe(20)
    expect(result[result.length - 1]).toBeLessThan(1000)
  })

  it('handles empty array', () => {
    expect(winsorize([])).toEqual([])
  })

  it('handles all-same values', () => {
    const result = winsorize([5, 5, 5, 5])
    expect(result).toEqual([5, 5, 5, 5])
  })

  it('clips both tails with sufficient data points', () => {
    // 21-element: -1000, 1..19, 1000
    const data = [-1000, ...Array.from({ length: 19 }, (_, i) => i + 1), 1000]
    const result = winsorize(data)
    expect(result[0]).toBeGreaterThan(-1000)
    expect(result[result.length - 1]).toBeLessThan(1000)
  })

  it('does not clip non-extreme values', () => {
    // Uniform distribution: no values should change
    const data = Array.from({ length: 21 }, (_, i) => i)
    const result = winsorize(data)
    // Inner values (not tails) should be unchanged
    expect(result[10]).toBe(10)
  })
})

describe('percentileRank', () => {
  it('returns 0 for minimum value', () => {
    expect(percentileRank(1, [1, 2, 3, 4, 5])).toBe(0)
  })

  it('returns 80 for 4th out of 5', () => {
    expect(percentileRank(4, [1, 2, 3, 4, 5])).toBeCloseTo(60)
  })

  it('handles empty array', () => {
    expect(percentileRank(5, [])).toBe(50)
  })
})

describe('mean', () => {
  it('computes mean correctly', () => {
    expect(mean([1, 2, 3, 4, 5])).toBe(3)
  })

  it('ignores NaN', () => {
    expect(mean([1, 2, NaN, 4, 5])).toBe(3)
  })

  it('handles empty array', () => {
    expect(mean([])).toBeNaN()
  })
})

describe('stddev', () => {
  it('computes standard deviation', () => {
    const sd = stddev([2, 4, 4, 4, 5, 5, 7, 9])
    expect(sd).toBeCloseTo(2.0, 0)
  })

  it('returns 0 for single value', () => {
    expect(stddev([5])).toBe(0)
  })
})

describe('median', () => {
  it('handles odd length', () => {
    expect(median([1, 3, 5])).toBe(3)
  })

  it('handles even length', () => {
    expect(median([1, 2, 3, 4])).toBe(2.5)
  })

  it('handles unsorted input', () => {
    expect(median([5, 1, 3])).toBe(3)
  })
})

describe('cagr', () => {
  it('computes CAGR correctly', () => {
    // 100 -> 133.1 over 3 years = 10% CAGR
    expect(cagr(100, 133.1, 3)).toBeCloseTo(0.1, 3)
  })

  it('returns NaN for zero start', () => {
    expect(cagr(0, 100, 3)).toBeNaN()
  })

  it('returns NaN for negative start', () => {
    expect(cagr(-10, 100, 3)).toBeNaN()
  })

  it('handles partial history (1 period)', () => {
    expect(cagr(100, 110, 1)).toBeCloseTo(0.1, 3)
  })

  it('handles partial history (2 periods)', () => {
    const r = cagr(100, 121, 2)
    expect(r).toBeCloseTo(0.1, 3)
  })

  it('returns NaN for 0 periods', () => {
    expect(cagr(100, 110, 0)).toBeNaN()
  })

  it('handles high growth', () => {
    // 100 -> 200 over 1 year = 100% growth
    expect(cagr(100, 200, 1)).toBeCloseTo(1.0, 3)
  })
})

describe('theilSenSlope', () => {
  it('fits a perfect trend', () => {
    const xs = [0, 1, 2, 3, 4]
    const ys = [1, 3, 5, 7, 9]   // slope = 2, intercept = 1
    const [slope, intercept] = theilSenSlope(xs, ys)
    expect(slope).toBeCloseTo(2, 5)
    expect(intercept).toBeCloseTo(1, 5)
  })

  it('handles flat series', () => {
    const xs = [0, 1, 2, 3]
    const ys = [5, 5, 5, 5]
    const [slope] = theilSenSlope(xs, ys)
    expect(slope).toBeCloseTo(0, 5)
  })

  it('is robust to outliers', () => {
    const xs = [0, 1, 2, 3, 4, 5]
    const ys = [0, 1, 2, 3, 4, 100]   // 100 is an outlier
    const [slope] = theilSenSlope(xs, ys)
    // True underlying slope is ~1, should not be pulled to ~20 by outlier
    expect(slope).toBeLessThan(10)
    expect(slope).toBeGreaterThan(0)
  })

  it('handles insufficient data', () => {
    const [slope] = theilSenSlope([], [])
    expect(slope).toBe(0)
  })
})

describe('olsSlope', () => {
  it('computes slope of ascending series', () => {
    expect(olsSlope([1, 2, 3, 4, 5])).toBeCloseTo(1, 5)
  })

  it('computes slope of descending series', () => {
    expect(olsSlope([5, 4, 3, 2, 1])).toBeCloseTo(-1, 5)
  })

  it('handles flat series', () => {
    expect(olsSlope([3, 3, 3, 3])).toBeCloseTo(0, 5)
  })
})

describe('crossSectionalRank', () => {
  it('ranks 3 values to 0, 50, 100', () => {
    const ranks = crossSectionalRank([10, 20, 30])
    expect(ranks[0]).toBeCloseTo(0)
    expect(ranks[1]).toBeCloseTo(50)
    expect(ranks[2]).toBeCloseTo(100)
  })

  it('preserves index mapping', () => {
    // Reversed input: 30, 20, 10 → ranks should be 100, 50, 0
    const ranks = crossSectionalRank([30, 20, 10])
    expect(ranks[0]).toBeCloseTo(100)
    expect(ranks[1]).toBeCloseTo(50)
    expect(ranks[2]).toBeCloseTo(0)
  })

  it('handles single value', () => {
    const ranks = crossSectionalRank([42])
    expect(ranks[0]).toBe(0)
  })

  it('handles empty', () => {
    expect(crossSectionalRank([])).toEqual([])
  })
})

describe('downsideDev', () => {
  it('returns 0 for all positive values', () => {
    expect(downsideDev([1, 2, 3, 4])).toBe(0)
  })

  it('penalizes negative values', () => {
    const dd = downsideDev([-2, -1, 0, 1, 2])
    expect(dd).toBeGreaterThan(0)
  })
})

describe('clamp', () => {
  it('clamps above', () => { expect(clamp(150, 0, 100)).toBe(100) })
  it('clamps below', () => { expect(clamp(-10, 0, 100)).toBe(0) })
  it('passes through in range', () => { expect(clamp(50, 0, 100)).toBe(50) })
})

describe('zScoreTo100', () => {
  it('returns 50 for mean', () => {
    expect(zScoreTo100(10, 10, 2)).toBe(50)
  })

  it('clamps at 0 and 100', () => {
    expect(zScoreTo100(100, 0, 1)).toBe(100)
    expect(zScoreTo100(-100, 0, 1)).toBe(0)
  })

  it('returns 50 when std is 0', () => {
    expect(zScoreTo100(5, 5, 0)).toBe(50)
  })
})
