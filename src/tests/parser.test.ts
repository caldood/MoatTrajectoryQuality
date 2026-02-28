import { describe, it, expect } from 'vitest'
import { detectFormat, autoDetectMapping, convertWideToLong } from '../engine/parser'
import type { RawRow } from '../types'

describe('detectFormat', () => {
  it('detects long format when Ticker and Date columns present', () => {
    expect(detectFormat(['Ticker', 'Date', 'Revenue'])).toBe('long')
  })

  it('detects wide format when year-suffix columns present', () => {
    expect(detectFormat(['Ticker', 'Revenue_2020', 'Revenue_2021', 'Revenue_2022'])).toBe('wide')
  })

  it('detects wide format with quarterly columns', () => {
    expect(detectFormat(['Ticker', 'ROIC_2022Q1', 'ROIC_2022Q2'])).toBe('wide')
  })

  it('returns unknown for ambiguous headers', () => {
    expect(detectFormat(['Company', 'Revenue', 'EPS'])).toBe('unknown')
  })
})

describe('autoDetectMapping', () => {
  it('maps standard column names', () => {
    const headers = ['Ticker', 'Date', 'Revenue', 'EBITDA', 'ROIC', 'GrossMargin']
    const mapping = autoDetectMapping(headers)
    expect(mapping.ticker).toBe('Ticker')
    expect(mapping.date).toBe('Date')
    expect(mapping.revenue).toBe('Revenue')
    expect(mapping.ebitda).toBe('EBITDA')
    expect(mapping.roic).toBe('ROIC')
    expect(mapping.grossMargin).toBe('GrossMargin')
  })

  it('handles case insensitive aliases', () => {
    const headers = ['symbol', 'period', 'net_sales', 'free_cash_flow']
    const mapping = autoDetectMapping(headers)
    expect(mapping.ticker).toBe('symbol')
    expect(mapping.date).toBe('period')
    expect(mapping.revenue).toBe('net_sales')
    expect(mapping.fcf).toBe('free_cash_flow')
  })

  it('maps market cap aliases', () => {
    const headers = ['ticker', 'date', 'mktcap']
    const mapping = autoDetectMapping(headers)
    expect(mapping.marketCap).toBe('mktcap')
  })
})

describe('convertWideToLong', () => {
  const wideRows: RawRow[] = [
    {
      Ticker: 'AAPL',
      Revenue_2020: 274515,
      Revenue_2021: 365817,
      Revenue_2022: 394328,
      ROIC_2020: 0.25,
      ROIC_2021: 0.27,
      ROIC_2022: 0.30,
    },
    {
      Ticker: 'MSFT',
      Revenue_2020: 143015,
      Revenue_2021: 168088,
      Revenue_2022: 198270,
      ROIC_2020: 0.20,
      ROIC_2021: 0.23,
      ROIC_2022: 0.26,
    },
  ]

  it('converts wide to long format', () => {
    const long = convertWideToLong(wideRows, 'Ticker')
    expect(long.length).toBe(6)   // 2 tickers × 3 years
  })

  it('assigns correct ticker values', () => {
    const long = convertWideToLong(wideRows, 'Ticker')
    const aapl = long.filter(r => r.ticker === 'AAPL')
    const msft = long.filter(r => r.ticker === 'MSFT')
    expect(aapl.length).toBe(3)
    expect(msft.length).toBe(3)
  })

  it('maps revenue correctly', () => {
    const long = convertWideToLong(wideRows, 'Ticker')
    const aapl2021 = long.find(r => r.ticker === 'AAPL' && r.date === '2021')
    expect(aapl2021?.revenue).toBe(365817)
  })

  it('maps ROIC correctly', () => {
    const long = convertWideToLong(wideRows, 'Ticker')
    const msft2022 = long.find(r => r.ticker === 'MSFT' && r.date === '2022')
    expect(msft2022?.roic).toBeCloseTo(0.26, 5)
  })

  it('assigns Annual period type for year columns', () => {
    const long = convertWideToLong(wideRows, 'Ticker')
    expect(long[0].periodType).toBe('Annual')
  })

  it('handles quarterly columns', () => {
    const quarterlyRows: RawRow[] = [
      { Ticker: 'TEST', Revenue_2022Q1: 100, Revenue_2022Q2: 120 }
    ]
    const long = convertWideToLong(quarterlyRows, 'Ticker')
    expect(long.length).toBe(2)
    const q1 = long.find(r => r.date === '2022-Q1')
    expect(q1?.revenue).toBe(100)
    expect(q1?.periodType).toBe('Quarterly')
  })

  it('skips empty ticker rows', () => {
    const rowsWithEmpty: RawRow[] = [
      { Ticker: '', Revenue_2020: 100 },
      { Ticker: 'VALID', Revenue_2020: 200 },
    ]
    const long = convertWideToLong(rowsWithEmpty, 'Ticker')
    expect(long.length).toBe(1)
    expect(long[0].ticker).toBe('VALID')
  })
})
