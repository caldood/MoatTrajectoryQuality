import * as XLSX from 'xlsx'
import type { RawRow, FundamentalRow, ColumnMapping, UnitSettings } from '@/types'

// ============================================================
// Excel / CSV parsing
// ============================================================

export interface ParseResult {
  headers: string[]
  rows: RawRow[]
  sheetNames: string[]
  format: 'long' | 'wide' | 'unknown'
}

export function parseFile(file: File): Promise<ParseResult> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      try {
        const data = e.target?.result
        const workbook = XLSX.read(data, { type: 'array', cellDates: true })
        const sheetName = workbook.SheetNames[0]
        const sheet = workbook.Sheets[sheetName]
        const rows: RawRow[] = XLSX.utils.sheet_to_json(sheet, { raw: false, defval: null })
        const headers = rows.length > 0 ? Object.keys(rows[0]) : []
        const format = detectFormat(headers)
        resolve({ headers, rows, sheetNames: workbook.SheetNames, format })
      } catch (err) {
        reject(err)
      }
    }
    reader.onerror = reject
    reader.readAsArrayBuffer(file)
  })
}

/** Detect if the sheet looks long (Ticker + Date columns) or wide (metric_YYYY columns) */
export function detectFormat(headers: string[]): 'long' | 'wide' | 'unknown' {
  const lower = headers.map(h => h.toLowerCase())
  const hasDate = lower.some(h => h === 'date' || h === 'period' || h === 'year')
  const hasTicker = lower.some(h => h === 'ticker' || h === 'symbol')
  // Wide format: columns like Revenue_2020, Revenue_2021 or ROIC_2022Q1
  const hasYearSuffix = headers.some(h => /_\d{4}(Q\d)?$/.test(h))
  if (hasTicker && hasDate && !hasYearSuffix) return 'long'
  if (hasTicker && hasYearSuffix) return 'wide'
  return 'unknown'
}

// ============================================================
// Column alias detection
// ============================================================

const ALIASES: Record<keyof ColumnMapping, string[]> = {
  ticker:            ['ticker', 'symbol', 'stock', 'company', 'code', 'isin'],
  date:              ['date', 'period', 'year', 'fiscal_year', 'fy', 'as_of', 'perioddate', 'report_date'],
  periodType:        ['periodtype', 'period_type', 'type', 'frequency'],
  revenue:           ['revenue', 'sales', 'net_sales', 'total_revenue', 'rev'],
  ebitda:            ['ebitda', 'ebitda_adj'],
  ebit:              ['ebit', 'operating_income', 'oi'],
  netIncome:         ['net_income', 'netincome', 'earnings', 'ni', 'profit'],
  eps:               ['eps', 'earnings_per_share', 'diluted_eps', 'basic_eps'],
  fcf:               ['fcf', 'free_cash_flow', 'freecashflow', 'levered_fcf'],
  roic:              ['roic', 'return_on_invested_capital', 'roce', 'roc'],
  grossMargin:       ['gross_margin', 'grossmargin', 'gm', 'gross_profit_margin'],
  operatingMargin:   ['operating_margin', 'operatingmargin', 'op_margin', 'ebit_margin'],
  debt:              ['debt', 'total_debt', 'gross_debt'],
  netDebt:           ['net_debt', 'netdebt'],
  netDebtToEBITDA:   ['net_debt_ebitda', 'netdebt_ebitda', 'leverage', 'net_leverage', 'nd_ebitda'],
  interestCoverage:  ['interest_coverage', 'interestcoverage', 'ebit_interest', 'coverage'],
  capex:             ['capex', 'capital_expenditure', 'capx'],
  sbc:               ['sbc', 'stock_comp', 'stock_based_comp', 'share_comp'],
  sharesOut:         ['shares_out', 'sharesout', 'diluted_shares', 'shares_outstanding'],
  beta:              ['beta', 'market_beta'],
  volatility:        ['volatility', 'vol', 'hist_vol', 'annualized_vol'],
  sector:            ['sector', 'gics_sector'],
  industry:          ['industry', 'gics_industry', 'sub_industry'],
  marketCap:         ['market_cap', 'marketcap', 'mktcap', 'mcap'],
  portfolioWeight:   ['portfolio_weight', 'weight', 'port_weight', 'pw'],
}

export function autoDetectMapping(headers: string[]): Partial<ColumnMapping> {
  const lower = headers.map(h => h.toLowerCase().replace(/[\s\-\.]/g, '_'))
  const mapping: Partial<ColumnMapping> = {}

  for (const [field, aliases] of Object.entries(ALIASES)) {
    for (let i = 0; i < lower.length; i++) {
      if (aliases.includes(lower[i]) || aliases.some(a => lower[i].startsWith(a))) {
        mapping[field as keyof ColumnMapping] = headers[i]
        break
      }
    }
  }
  return mapping
}

// ============================================================
// Wide -> Long conversion
// ============================================================

export function convertWideToLong(rows: RawRow[], tickerCol: string): FundamentalRow[] {
  const result: FundamentalRow[] = []

  // Detect metric columns: MetricName_YYYY or MetricName_YYYYQ#
  const metricPattern = /^(.+)_(\d{4})(Q\d)?$/i

  for (const row of rows) {
    const ticker = String(row[tickerCol] ?? '').trim()
    if (!ticker) continue

    // Group by (year, quarter)
    const periods = new Map<string, FundamentalRow>()

    for (const [col, val] of Object.entries(row)) {
      if (col === tickerCol) continue
      const match = col.match(metricPattern)
      if (!match) continue

      const [, metricName, year, quarter] = match
      const dateKey = quarter ? `${year}-${quarter}` : year

      if (!periods.has(dateKey)) {
        periods.set(dateKey, {
          ticker,
          date: dateKey,
          periodType: quarter ? 'Quarterly' : 'Annual',
        })
      }

      const entry = periods.get(dateKey)!
      const metricLower = metricName.toLowerCase().replace(/[\s\-\.]/g, '_')

      // Map to canonical field names
      const canonicalKey = findCanonicalField(metricLower)
      const numVal = parseFloat(String(val ?? ''))

      if (canonicalKey) {
        (entry as Record<string, unknown>)[canonicalKey] = isFinite(numVal) ? numVal : undefined
      } else {
        // Keep as custom field
        (entry as Record<string, unknown>)[metricName] = isFinite(numVal) ? numVal : (val ?? undefined)
      }
    }

    result.push(...periods.values())
  }

  return result.sort((a, b) => a.ticker.localeCompare(b.ticker) || a.date.localeCompare(b.date))
}

function findCanonicalField(col: string): keyof FundamentalRow | null {
  for (const [field, aliases] of Object.entries(ALIASES)) {
    if (aliases.includes(col) || aliases.some(a => col.startsWith(a))) {
      return field as keyof FundamentalRow
    }
  }
  return null
}

// ============================================================
// Long format -> FundamentalRow[]
// ============================================================

export function mapToFundamentals(
  rows: RawRow[],
  mapping: ColumnMapping,
  unitSettings: UnitSettings
): FundamentalRow[] {
  const result: FundamentalRow[] = []

  for (const row of rows) {
    const ticker = String(row[mapping.ticker] ?? '').trim()
    const rawDate = row[mapping.date]
    if (!ticker || rawDate === null || rawDate === undefined) continue

    const dateStr = normalizeDate(String(rawDate))
    if (!dateStr) continue

    const f: FundamentalRow = { ticker, date: dateStr }

    const getNum = (field: keyof ColumnMapping): number | undefined => {
      const col = mapping[field]
      if (!col) return undefined
      const v = row[col]
      if (v === null || v === undefined || v === '') return undefined
      const n = parseFloat(String(v).replace(/[,%$]/g, ''))
      return isFinite(n) ? n : undefined
    }

    if (mapping.periodType) {
      const pt = String(row[mapping.periodType] ?? '').trim()
      if (pt === 'Annual' || pt === 'Quarterly') f.periodType = pt
    }

    f.revenue = getNum('revenue')
    f.ebitda = getNum('ebitda')
    f.ebit = getNum('ebit')
    f.netIncome = getNum('netIncome')
    f.eps = getNum('eps')
    f.fcf = getNum('fcf')
    f.capex = getNum('capex')
    f.sbc = getNum('sbc')
    f.debt = getNum('debt')
    f.netDebt = getNum('netDebt')
    f.interestCoverage = getNum('interestCoverage')
    f.sharesOut = getNum('sharesOut')
    f.beta = getNum('beta')
    f.volatility = getNum('volatility')
    f.marketCap = getNum('marketCap')
    f.portfolioWeight = getNum('portfolioWeight')

    // Margins – normalize based on unit settings
    const rawROIC = getNum('roic')
    const rawGM = getNum('grossMargin')
    const rawOM = getNum('operatingMargin')
    const rawNDE = getNum('netDebtToEBITDA')

    if (rawROIC !== undefined) {
      f.roic = unitSettings.roicAs100 ? rawROIC / 100 : rawROIC
    }
    if (rawGM !== undefined) {
      f.grossMargin = unitSettings.marginsAs100 ? rawGM / 100 : rawGM
    }
    if (rawOM !== undefined) {
      f.operatingMargin = unitSettings.marginsAs100 ? rawOM / 100 : rawOM
    }
    f.netDebtToEBITDA = rawNDE

    // Sector / industry
    if (mapping.sector) {
      const sv = row[mapping.sector]
      if (sv !== null && sv !== undefined) f.sector = String(sv)
    }
    if (mapping.industry) {
      const iv = row[mapping.industry]
      if (iv !== null && iv !== undefined) f.industry = String(iv)
    }

    // Derive FCF margin if possible
    if (f.fcf !== undefined && f.revenue && f.revenue > 0) {
      f.fcfMargin = f.fcf / f.revenue
    }

    result.push(f)
  }

  return result.sort((a, b) => a.ticker.localeCompare(b.ticker) || a.date.localeCompare(b.date))
}

// ============================================================
// Date normalization
// ============================================================

function normalizeDate(raw: string): string | null {
  const str = raw.trim()
  // Already ISO
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str
  // YYYY-Q# quarterly
  if (/^\d{4}-Q\d$/.test(str)) return str
  // YYYYQ# -> YYYY-Q#
  const quarterly = str.match(/^(\d{4})(Q\d)$/i)
  if (quarterly) return `${quarterly[1]}-${quarterly[2].toUpperCase()}`
  // FY2023
  const fy = str.match(/^FY(\d{4})$/i)
  if (fy) return `${fy[1]}-12-31`
  // Just a year: YYYY
  if (/^\d{4}$/.test(str)) return `${str}-12-31`
  // MM/DD/YYYY
  const mdy = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  if (mdy) return `${mdy[3]}-${mdy[1].padStart(2, '0')}-${mdy[2].padStart(2, '0')}`
  // Try native Date parse
  const d = new Date(str)
  if (!isNaN(d.getTime())) return d.toISOString().slice(0, 10)
  return null
}

// ============================================================
// Template generator
// ============================================================

export function generateTemplate(): void {
  const headers = [
    'Ticker', 'Date', 'PeriodType',
    'Revenue', 'EBITDA', 'EBIT', 'NetIncome', 'EPS',
    'FCF', 'ROIC', 'GrossMargin', 'OperatingMargin',
    'Debt', 'NetDebt', 'NetDebtToEBITDA', 'InterestCoverage',
    'Capex', 'SBC', 'SharesOut',
    'Beta', 'Volatility',
    'Sector', 'Industry', 'MarketCap', 'PortfolioWeight',
  ]

  const sample = [
    ['AAPL', '2023-12-31', 'Annual', 383285, 123456, 114000, 97000, 6.16, 99000, 0.28, 0.43, 0.30, 0, -3000, -0.1, 30, 14500, 14430, 15441.7, 1.24, 0.25, 'Technology', 'Hardware', 2700000, ''],
    ['AAPL', '2022-12-31', 'Annual', 394328, 130000, 119000, 100000, 6.11, 111000, 0.30, 0.43, 0.30, 110000, 97000, 0.75, 18, 10708, 9038, 16215.9, 1.28, 0.28, 'Technology', 'Hardware', 2200000, ''],
    ['MSFT', '2023-06-30', 'Annual', 211915, 98000, 88000, 72361, 9.72, 87600, 0.27, 0.43, 0.42, 79000, 4000, 0.04, 50, 8059, 7502, 7432.4, 0.90, 0.22, 'Technology', 'Software', 2500000, ''],
  ]

  const wb = XLSX.utils.book_new()
  const ws = XLSX.utils.aoa_to_sheet([headers, ...sample])
  XLSX.utils.book_append_sheet(wb, ws, 'Fundamentals')
  XLSX.writeFile(wb, 'MoatTrajectory_Template.xlsx')
}
