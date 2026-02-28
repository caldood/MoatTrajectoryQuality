import type { FundamentalRow, ValidationResult } from '@/types'
import { winsorize, median } from './math'

// ============================================================
// Data validation & normalization summary
// ============================================================

const METRIC_FIELDS: (keyof FundamentalRow)[] = [
  'revenue', 'ebitda', 'ebit', 'netIncome', 'eps', 'fcf',
  'roic', 'grossMargin', 'operatingMargin', 'netDebtToEBITDA',
  'interestCoverage', 'beta', 'volatility', 'marketCap',
]

export function validateData(rows: FundamentalRow[]): ValidationResult {
  const tickers = [...new Set(rows.map(r => r.ticker))]
  const issues: string[] = []

  // Coverage per ticker
  const coverageByTicker: Record<string, number> = {}
  const missingnessMatrix: Record<string, Record<string, boolean>> = {}

  for (const ticker of tickers) {
    const tickerRows = rows.filter(r => r.ticker === ticker)
    const missingByField: Record<string, boolean> = {}
    let totalPresent = 0
    let totalFields = 0

    for (const field of METRIC_FIELDS) {
      const values = tickerRows.map(r => r[field])
      const presentCount = values.filter(v => v !== undefined && v !== null).length
      const missingAny = presentCount < tickerRows.length
      missingByField[field] = missingAny
      totalPresent += presentCount
      totalFields += tickerRows.length
    }

    coverageByTicker[ticker] = totalFields > 0 ? (totalPresent / totalFields) * 100 : 0
    missingnessMatrix[ticker] = missingByField
  }

  // Duplicate dates
  const duplicateDates: Array<{ ticker: string; date: string }> = []
  for (const ticker of tickers) {
    const tickerRows = rows.filter(r => r.ticker === ticker)
    const datesSeen = new Set<string>()
    for (const row of tickerRows) {
      if (datesSeen.has(row.date)) {
        duplicateDates.push({ ticker, date: row.date })
      }
      datesSeen.add(row.date)
    }
  }

  if (duplicateDates.length > 0) {
    issues.push(`${duplicateDates.length} duplicate date(s) found – only last occurrence used`)
  }

  // Unit auto-detection for ROIC and margins
  const roicValues = rows.map(r => r.roic).filter(v => v !== undefined) as number[]
  const gmValues = rows.map(r => r.grossMargin).filter(v => v !== undefined) as number[]

  const roicMedian = median(roicValues)
  const gmMedian = median(gmValues)

  const roicSuggestion: 'percent' | 'decimal' = roicValues.length > 0 && roicMedian > 1.5 ? 'percent' : 'decimal'
  const marginSuggestion: 'percent' | 'decimal' = gmValues.length > 0 && gmMedian > 1.5 ? 'percent' : 'decimal'

  // Winsorization summary
  const allNumericFields = METRIC_FIELDS.flatMap(f => {
    return rows.map(r => r[f]).filter((v): v is number => typeof v === 'number' && isFinite(v))
  })

  let clippedCount = 0
  if (allNumericFields.length > 0) {
    const sorted = [...allNumericFields].sort((a, b) => a - b)
    const lo = sorted[Math.floor(sorted.length * 0.05)]
    const hi = sorted[Math.ceil(sorted.length * 0.95) - 1]
    clippedCount = allNumericFields.filter(v => v < lo || v > hi).length
  }

  // Data issues by ticker
  for (const ticker of tickers) {
    const tickerRows = rows.filter(r => r.ticker === ticker)
    const hasROIC = tickerRows.some(r => r.roic !== undefined)
    const hasRevenue = tickerRows.some(r => r.revenue !== undefined)
    const hasFCF = tickerRows.some(r => r.fcf !== undefined)

    if (!hasROIC) issues.push(`[${ticker}] No ROIC data – Moat Trajectory may be limited`)
    if (!hasRevenue) issues.push(`[${ticker}] No Revenue data – Growth score will be limited`)
    if (!hasFCF && !hasRevenue) {
      issues.push(`[${ticker}] No FCF or Revenue – Quality score will be very limited`)
    }
    if (tickerRows.length < 3) {
      issues.push(`[${ticker}] Only ${tickerRows.length} period(s) – trend metrics unreliable`)
    }
  }

  // Dedup validation
  const dedupedROIC = winsorize(roicValues)
  const lower = dedupedROIC.length > 0 ? Math.min(...dedupedROIC) : 0
  const upper = dedupedROIC.length > 0 ? Math.max(...dedupedROIC) : 0

  return {
    coverageByTicker,
    missingnessMatrix,
    duplicateDates,
    unitSuggestions: { roic: roicSuggestion, margins: marginSuggestion },
    winsorInfo: { lower, upper, clippedCount },
    issues,
  }
}

/** Deduplicate rows by (ticker, date), keeping last occurrence */
export function deduplicateRows(rows: FundamentalRow[]): FundamentalRow[] {
  const map = new Map<string, FundamentalRow>()
  for (const row of rows) {
    map.set(`${row.ticker}__${row.date}`, row)
  }
  return [...map.values()].sort((a, b) => a.ticker.localeCompare(b.ticker) || a.date.localeCompare(b.date))
}

/** Group rows by ticker */
export function groupByTicker(rows: FundamentalRow[]): Map<string, FundamentalRow[]> {
  const map = new Map<string, FundamentalRow[]>()
  for (const row of rows) {
    if (!map.has(row.ticker)) map.set(row.ticker, [])
    map.get(row.ticker)!.push(row)
  }
  return map
}
