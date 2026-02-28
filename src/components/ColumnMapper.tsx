import React, { useState } from 'react'
import { ChevronRight, ChevronLeft, Info } from 'lucide-react'
import type { ColumnMapping, UnitSettings } from '@/types'

interface Props {
  headers: string[]
  detectedMapping: Partial<ColumnMapping>
  detectedFormat: 'long' | 'wide' | 'unknown'
  rowCount: number
  onConfirm: (mapping: ColumnMapping, units: UnitSettings) => void
  onBack: () => void
}

const CANONICAL_FIELDS: { key: keyof ColumnMapping; label: string; required?: boolean; description: string }[] = [
  { key: 'ticker', label: 'Ticker', required: true, description: 'Stock symbol / company identifier' },
  { key: 'date', label: 'Date', required: true, description: 'Period end date (YYYY-MM-DD, YYYY, FY2023, etc.)' },
  { key: 'periodType', label: 'Period Type', description: 'Annual / Quarterly' },
  { key: 'revenue', label: 'Revenue', description: 'Total revenue / net sales' },
  { key: 'ebitda', label: 'EBITDA', description: 'Earnings before interest, taxes, depreciation & amortization' },
  { key: 'ebit', label: 'EBIT', description: 'Operating income / earnings before interest & taxes' },
  { key: 'netIncome', label: 'Net Income', description: 'Net profit attributable to shareholders' },
  { key: 'eps', label: 'EPS', description: 'Earnings per diluted share' },
  { key: 'fcf', label: 'FCF', description: 'Free cash flow (levered preferred)' },
  { key: 'roic', label: 'ROIC', description: 'Return on invested capital (0-1 or 0-100)' },
  { key: 'grossMargin', label: 'Gross Margin', description: 'Gross profit / revenue (0-1 or 0-100)' },
  { key: 'operatingMargin', label: 'Operating Margin', description: 'EBIT / revenue (0-1 or 0-100)' },
  { key: 'debt', label: 'Total Debt', description: 'Total interest-bearing debt' },
  { key: 'netDebt', label: 'Net Debt', description: 'Gross debt minus cash' },
  { key: 'netDebtToEBITDA', label: 'Net Debt / EBITDA', description: 'Leverage ratio' },
  { key: 'interestCoverage', label: 'Interest Coverage', description: 'EBIT / interest expense' },
  { key: 'capex', label: 'Capex', description: 'Capital expenditures' },
  { key: 'sbc', label: 'SBC', description: 'Stock-based compensation' },
  { key: 'sharesOut', label: 'Shares Outstanding', description: 'Diluted shares outstanding (millions)' },
  { key: 'beta', label: 'Beta', description: 'Market beta (typically 0.3–2.5)' },
  { key: 'volatility', label: 'Volatility', description: 'Annualized historical volatility (0-1 or 0-100)' },
  { key: 'sector', label: 'Sector', description: 'GICS sector or custom classification' },
  { key: 'industry', label: 'Industry', description: 'GICS industry or sub-sector' },
  { key: 'marketCap', label: 'Market Cap', description: 'Market capitalization (millions)' },
  { key: 'portfolioWeight', label: 'Portfolio Weight', description: 'Position weight (0-1 or 0-100)' },
]

export function ColumnMapper({ headers, detectedMapping, detectedFormat, rowCount, onConfirm, onBack }: Props) {
  const [mapping, setMapping] = useState<Partial<ColumnMapping>>(detectedMapping)
  const [units, setUnits] = useState<UnitSettings>({ roicAs100: false, marginsAs100: false, betaRaw: true })
  const [tooltip, setTooltip] = useState<string | null>(null)

  const handleChange = (field: keyof ColumnMapping, value: string) => {
    setMapping(prev => ({ ...prev, [field]: value || undefined }))
  }

  const isValid = !!mapping.ticker && !!mapping.date

  const handleConfirm = () => {
    if (!mapping.ticker || !mapping.date) return
    onConfirm(mapping as ColumnMapping, units)
  }

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-xl font-semibold text-text-primary mb-1">Column Mapping</h2>
        <p className="text-sm text-text-secondary">
          Map your spreadsheet columns to canonical fields.
          Detected format: <span className="text-accent-cyan font-medium">{detectedFormat}</span> ·{' '}
          <span className="text-text-muted">{rowCount} rows · {headers.length} columns</span>
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-6">
        {CANONICAL_FIELDS.map(field => (
          <div key={field.key} className="card flex items-center gap-3">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1">
                <label className="text-sm font-medium text-text-primary">
                  {field.label}
                  {field.required && <span className="text-accent-red ml-1">*</span>}
                </label>
                <button
                  onMouseEnter={() => setTooltip(field.description)}
                  onMouseLeave={() => setTooltip(null)}
                  className="text-text-muted hover:text-text-secondary"
                >
                  <Info size={12} />
                </button>
              </div>
            </div>
            <select
              value={mapping[field.key] ?? ''}
              onChange={e => handleChange(field.key, e.target.value)}
              className="text-sm py-1 px-2 min-w-0 w-48 truncate"
            >
              <option value="">— not mapped —</option>
              {headers.map(h => (
                <option key={h} value={h}>{h}</option>
              ))}
            </select>
          </div>
        ))}
      </div>

      {tooltip && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-bg-card border border-bg-border rounded px-3 py-2 text-xs text-text-secondary shadow-lg z-50">
          {tooltip}
        </div>
      )}

      {/* Unit settings */}
      <div className="card mb-6">
        <h3 className="text-sm font-semibold text-text-primary mb-3">Unit Settings</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={units.roicAs100}
              onChange={e => setUnits(u => ({ ...u, roicAs100: e.target.checked }))}
              className="w-4 h-4"
            />
            <div>
              <div className="text-sm text-text-primary">ROIC in percent (0–100)</div>
              <div className="text-xs text-text-muted">e.g., 15 means 15%</div>
            </div>
          </label>
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={units.marginsAs100}
              onChange={e => setUnits(u => ({ ...u, marginsAs100: e.target.checked }))}
              className="w-4 h-4"
            />
            <div>
              <div className="text-sm text-text-primary">Margins in percent (0–100)</div>
              <div className="text-xs text-text-muted">Gross, Operating, FCF margins</div>
            </div>
          </label>
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={units.betaRaw}
              onChange={e => setUnits(u => ({ ...u, betaRaw: e.target.checked }))}
              className="w-4 h-4"
            />
            <div>
              <div className="text-sm text-text-primary">Beta is raw (not %)</div>
              <div className="text-xs text-text-muted">e.g., 1.2 means 120% market sensitivity</div>
            </div>
          </label>
        </div>
      </div>

      {!isValid && (
        <div className="mb-4 p-3 bg-accent-yellow/10 border border-accent-yellow/30 rounded text-sm text-accent-yellow">
          Ticker and Date columns are required to proceed.
        </div>
      )}

      <div className="flex gap-3">
        <button onClick={onBack} className="btn-secondary flex items-center gap-2">
          <ChevronLeft size={16} />
          Back
        </button>
        <button
          onClick={handleConfirm}
          disabled={!isValid}
          className="btn-primary flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Continue to Validation
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  )
}
