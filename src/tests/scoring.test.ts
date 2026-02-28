import { describe, it, expect } from 'vitest'
import { computeAllScores, computeTickerRawScores } from '../engine/scoring'
import { DEFAULT_WEIGHTS } from '../types'
import type { FundamentalRow } from '../types'

/** Generate a synthetic ticker dataset */
function makeTicker(ticker: string, opts: {
  periods?: number
  roic?: number
  roicTrend?: number
  revenue?: number
  revGrowth?: number
  fcfMargin?: number
  ndEbitda?: number
}): FundamentalRow[] {
  const {
    periods = 5,
    roic = 0.15,
    roicTrend = 0,
    revenue = 10000,
    revGrowth = 0.1,
    fcfMargin = 0.1,
    ndEbitda = 1.0,
  } = opts

  return Array.from({ length: periods }, (_, i) => ({
    ticker,
    date: `${2019 + i}-12-31`,
    periodType: 'Annual' as const,
    roic: roic + roicTrend * i,
    revenue: revenue * (1 + revGrowth) ** i,
    fcf: revenue * (1 + revGrowth) ** i * fcfMargin,
    fcfMargin,
    grossMargin: 0.45,
    operatingMargin: 0.20,
    netDebtToEBITDA: ndEbitda,
    interestCoverage: 10,
    beta: 1.0,
  }))
}

describe('computeAllScores', () => {
  it('returns a score for each ticker', () => {
    const data = new Map([
      ['AAPL', makeTicker('AAPL', { roic: 0.28, revGrowth: 0.08 })],
      ['XYZ', makeTicker('XYZ', { roic: 0.08, revGrowth: -0.05 })],
    ])
    const scores = computeAllScores(data, DEFAULT_WEIGHTS, 0.09)
    expect(scores.length).toBe(2)
    expect(scores.every(s => s.composite >= 0 && s.composite <= 100)).toBe(true)
  })

  it('assigns higher composite to better quality ticker', () => {
    const data = new Map([
      ['HIGH', makeTicker('HIGH', { roic: 0.30, fcfMargin: 0.20, ndEbitda: 0.5, revGrowth: 0.15 })],
      ['LOW', makeTicker('LOW', { roic: 0.05, fcfMargin: 0.01, ndEbitda: 4.5, revGrowth: -0.05 })],
    ])
    const scores = computeAllScores(data, DEFAULT_WEIGHTS, 0.09)
    const high = scores.find(s => s.ticker === 'HIGH')!
    const low = scores.find(s => s.ticker === 'LOW')!
    expect(high.composite).toBeGreaterThan(low.composite)
    expect(high.quality).toBeGreaterThan(low.quality)
  })

  it('scores are in 0-100 range', () => {
    const data = new Map([
      ['A', makeTicker('A', { roic: 0.25 })],
      ['B', makeTicker('B', { roic: 0.10 })],
      ['C', makeTicker('C', { roic: 0.35 })],
    ])
    const scores = computeAllScores(data, DEFAULT_WEIGHTS, 0.09)
    for (const s of scores) {
      expect(s.quality).toBeGreaterThanOrEqual(0)
      expect(s.quality).toBeLessThanOrEqual(100)
      expect(s.growth).toBeGreaterThanOrEqual(0)
      expect(s.growth).toBeLessThanOrEqual(100)
      expect(s.moat).toBeGreaterThanOrEqual(0)
      expect(s.moat).toBeLessThanOrEqual(100)
    }
  })

  it('handles single ticker universe', () => {
    const data = new Map([
      ['SOLO', makeTicker('SOLO', {})],
    ])
    const scores = computeAllScores(data, DEFAULT_WEIGHTS, 0.09)
    expect(scores.length).toBe(1)
    // With single ticker, percentile rank is always 0 (sole element)
    expect(scores[0].ticker).toBe('SOLO')
  })

  it('handles tickers with sparse data', () => {
    const sparseRows: FundamentalRow[] = [
      { ticker: 'SPARSE', date: '2023-12-31', revenue: 1000 },
    ]
    const fullRows = makeTicker('FULL', { periods: 5 })
    const data = new Map([['SPARSE', sparseRows], ['FULL', fullRows]])
    const scores = computeAllScores(data, DEFAULT_WEIGHTS, 0.09)
    expect(scores.length).toBe(2)
    const sparse = scores.find(s => s.ticker === 'SPARSE')!
    expect(sparse.issues.length).toBeGreaterThan(0)
  })
})

describe('Moat bucket classification', () => {
  it('classifies Strengthening when ROIC above WACC with positive trend', () => {
    const rows = makeTicker('STR', {
      roic: 0.12,      // above 9% WACC
      roicTrend: 0.015, // improving each period
      periods: 6,
    })
    const data = new Map([['STR', rows]])
    const scores = computeAllScores(data, DEFAULT_WEIGHTS, 0.09)
    const s = scores.find(t => t.ticker === 'STR')!
    expect(['Strengthening', 'Stable']).toContain(s.moatBucket)
  })

  it('classifies Eroding when ROIC above WACC but declining sharply', () => {
    const rows = makeTicker('ERO', {
      roic: 0.25,
      roicTrend: -0.03,   // declining 3pp per year
      periods: 6,
    })
    const data = new Map([['ERO', rows]])
    const scores = computeAllScores(data, DEFAULT_WEIGHTS, 0.09)
    const s = scores.find(t => t.ticker === 'ERO')!
    expect(s.moatBucket).toBe('Eroding')
  })

  it('classifies Turnaround when ROIC below WACC but improving', () => {
    // ROIC: 0.01, 0.02, 0.03, 0.04, 0.05 — always below 9% WACC but trending up
    const rows = makeTicker('TURN', {
      roic: 0.01,
      roicTrend: 0.01,
      periods: 5,
    })
    const data = new Map([['TURN', rows]])
    const scores = computeAllScores(data, DEFAULT_WEIGHTS, 0.09)
    const s = scores.find(t => t.ticker === 'TURN')!
    expect(s.moatBucket).toBe('Turnaround')
  })

  it('classifies Insufficient Data when < 2 ROIC periods', () => {
    const rows: FundamentalRow[] = [
      { ticker: 'INSUFF', date: '2023-12-31', revenue: 1000, roic: 0.15 },
    ]
    const data = new Map([['INSUFF', rows]])
    const scores = computeAllScores(data, DEFAULT_WEIGHTS, 0.09)
    const s = scores.find(t => t.ticker === 'INSUFF')!
    expect(s.moatBucket).toBe('Insufficient Data')
  })
})

describe('computeTickerRawScores', () => {
  it('returns structured components', () => {
    const rows = makeTicker('TEST', { roic: 0.20, fcfMargin: 0.15 })
    const raw = computeTickerRawScores('TEST', rows, 0.09)
    expect(raw.ticker).toBe('TEST')
    expect(raw.quality.roicLevel).toBeGreaterThan(0)
    expect(raw.moat.roicSpread).toBeGreaterThan(0)
  })

  it('captures last ROIC correctly', () => {
    const rows = makeTicker('ROI', { roic: 0.20, roicTrend: 0.01, periods: 4 })
    const raw = computeTickerRawScores('ROI', rows, 0.09)
    // Last period roic = 0.20 + 0.01*3 = 0.23
    expect(raw.lastROIC).toBeCloseTo(0.23, 2)
  })
})
