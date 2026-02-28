import { describe, it, expect } from 'vitest'
import { validateData, deduplicateRows, groupByTicker } from '../engine/validator'
import type { FundamentalRow } from '../types'

const makeRow = (ticker: string, date: string, overrides: Partial<FundamentalRow> = {}): FundamentalRow => ({
  ticker, date, ...overrides,
})

describe('validateData', () => {
  it('computes coverage percentage per ticker', () => {
    const rows: FundamentalRow[] = [
      makeRow('AAPL', '2023-12-31', { roic: 0.28, revenue: 400000 }),
      makeRow('AAPL', '2022-12-31', { roic: 0.30 }),
    ]
    const result = validateData(rows)
    expect(result.coverageByTicker['AAPL']).toBeGreaterThan(0)
    expect(result.coverageByTicker['AAPL']).toBeLessThanOrEqual(100)
  })

  it('detects duplicate dates', () => {
    const rows: FundamentalRow[] = [
      makeRow('AAPL', '2023-12-31', { roic: 0.28 }),
      makeRow('AAPL', '2023-12-31', { roic: 0.29 }),  // duplicate
    ]
    const result = validateData(rows)
    expect(result.duplicateDates.length).toBeGreaterThan(0)
    expect(result.duplicateDates[0].ticker).toBe('AAPL')
    expect(result.duplicateDates[0].date).toBe('2023-12-31')
  })

  it('flags missing ROIC in issues', () => {
    const rows: FundamentalRow[] = [
      makeRow('NOROIC', '2023-12-31', { revenue: 1000 }),
      makeRow('NOROIC', '2022-12-31', { revenue: 900 }),
    ]
    const result = validateData(rows)
    const roicIssue = result.issues.find((i: string) => i.includes('ROIC') && i.includes('NOROIC'))
    expect(roicIssue).toBeTruthy()
  })

  it('suggests percent unit for ROIC > 1', () => {
    const rows: FundamentalRow[] = [
      makeRow('T', '2023-12-31', { roic: 25 }),  // looks like 25%, not 0.25
      makeRow('T', '2022-12-31', { roic: 22 }),
    ]
    const result = validateData(rows)
    expect(result.unitSuggestions.roic).toBe('percent')
  })

  it('suggests decimal unit for ROIC < 1', () => {
    const rows: FundamentalRow[] = [
      makeRow('T', '2023-12-31', { roic: 0.25 }),
      makeRow('T', '2022-12-31', { roic: 0.22 }),
    ]
    const result = validateData(rows)
    expect(result.unitSuggestions.roic).toBe('decimal')
  })

  it('flags tickers with few periods', () => {
    const rows: FundamentalRow[] = [
      makeRow('FEW', '2023-12-31', { roic: 0.15 }),
    ]
    const result = validateData(rows)
    const fewIssue = result.issues.find((i: string) => i.includes('FEW') && i.includes('1 period'))
    expect(fewIssue).toBeTruthy()
  })
})

describe('deduplicateRows', () => {
  it('removes duplicate (ticker, date) keeping last occurrence', () => {
    const rows: FundamentalRow[] = [
      makeRow('AAPL', '2023-12-31', { roic: 0.28 }),
      makeRow('AAPL', '2023-12-31', { roic: 0.30 }),  // this should win
      makeRow('AAPL', '2022-12-31', { roic: 0.25 }),
    ]
    const deduped = deduplicateRows(rows)
    expect(deduped.length).toBe(2)
    const row2023 = deduped.find(r => r.date === '2023-12-31')
    expect(row2023?.roic).toBe(0.30)
  })

  it('does not remove rows with different dates', () => {
    const rows: FundamentalRow[] = [
      makeRow('A', '2023-12-31'),
      makeRow('A', '2022-12-31'),
      makeRow('B', '2023-12-31'),
    ]
    const deduped = deduplicateRows(rows)
    expect(deduped.length).toBe(3)
  })

  it('sorts by ticker then date', () => {
    const rows: FundamentalRow[] = [
      makeRow('B', '2022-12-31'),
      makeRow('A', '2023-12-31'),
      makeRow('A', '2021-12-31'),
    ]
    const deduped = deduplicateRows(rows)
    expect(deduped[0].ticker).toBe('A')
    expect(deduped[0].date).toBe('2021-12-31')
    expect(deduped[2].ticker).toBe('B')
  })
})

describe('groupByTicker', () => {
  it('groups rows correctly', () => {
    const rows: FundamentalRow[] = [
      makeRow('AAPL', '2023-12-31'),
      makeRow('AAPL', '2022-12-31'),
      makeRow('MSFT', '2023-12-31'),
    ]
    const grouped = groupByTicker(rows)
    expect(grouped.size).toBe(2)
    expect(grouped.get('AAPL')?.length).toBe(2)
    expect(grouped.get('MSFT')?.length).toBe(1)
  })
})
