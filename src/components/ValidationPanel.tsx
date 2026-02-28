import React from 'react'
import { AlertTriangle, CheckCircle, ChevronLeft, ChevronRight } from 'lucide-react'
import type { FundamentalRow, UnitSettings, ValidationResult } from '@/types'

interface Props {
  data: FundamentalRow[]
  validation: ValidationResult
  unitSettings: UnitSettings
  onUnitSettingsChange: (units: UnitSettings) => void
  onConfirm: () => void
  onBack: () => void
}

const FIELD_LABELS: Record<string, string> = {
  revenue: 'Revenue', ebitda: 'EBITDA', ebit: 'EBIT', netIncome: 'Net Income',
  eps: 'EPS', fcf: 'FCF', roic: 'ROIC', grossMargin: 'Gross Margin',
  operatingMargin: 'Op Margin', netDebtToEBITDA: 'ND/EBITDA',
  interestCoverage: 'Int. Coverage', beta: 'Beta', volatility: 'Volatility', marketCap: 'Mkt Cap',
}

const FIELDS = Object.keys(FIELD_LABELS)

export function ValidationPanel({ data, validation, unitSettings, onUnitSettingsChange, onConfirm, onBack }: Props) {
  const tickers = Object.keys(validation.coverageByTicker)
  const hasErrors = validation.duplicateDates.length > 0

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-xl font-semibold text-text-primary mb-1">Data Validation</h2>
        <p className="text-sm text-text-secondary">
          {data.length} rows · {tickers.length} tickers · Review quality before proceeding.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
        {/* Coverage bar chart */}
        <div className="card">
          <h3 className="text-sm font-semibold text-text-primary mb-3">Coverage by Ticker</h3>
          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
            {tickers.map(ticker => {
              const pct = validation.coverageByTicker[ticker]
              const color = pct >= 80 ? 'bg-accent-green' : pct >= 50 ? 'bg-accent-yellow' : 'bg-accent-red'
              return (
                <div key={ticker} className="flex items-center gap-2">
                  <span className="text-xs font-mono text-text-primary w-16 flex-shrink-0">{ticker}</span>
                  <div className="flex-1 score-bar">
                    <div className={`score-bar-fill ${color}`} style={{ width: `${pct}%` }} />
                  </div>
                  <span className="text-xs text-text-muted w-10 text-right">{Math.round(pct)}%</span>
                </div>
              )
            })}
          </div>
        </div>

        {/* Missingness heatmap */}
        <div className="card overflow-auto">
          <h3 className="text-sm font-semibold text-text-primary mb-3">Missingness Heatmap</h3>
          <div className="overflow-x-auto">
            <table className="text-xs w-full">
              <thead>
                <tr>
                  <th className="text-left text-text-muted pb-2 pr-2 font-medium">Ticker</th>
                  {FIELDS.map(f => (
                    <th key={f} className="text-text-muted pb-2 px-1 font-medium" title={FIELD_LABELS[f]}>
                      {FIELD_LABELS[f].slice(0, 4)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {tickers.map(ticker => (
                  <tr key={ticker}>
                    <td className="font-mono text-text-primary pr-2 py-0.5">{ticker}</td>
                    {FIELDS.map(f => {
                      const missing = validation.missingnessMatrix[ticker]?.[f] ?? false
                      return (
                        <td key={f} className="px-1 py-0.5 text-center">
                          <span className={`inline-block w-3 h-3 rounded-sm ${missing ? 'bg-accent-red/50' : 'bg-accent-green/40'}`} />
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="flex items-center gap-4 mt-3 text-xs text-text-muted">
              <span className="flex items-center gap-1"><span className="inline-block w-3 h-3 rounded-sm bg-accent-green/40" /> Present</span>
              <span className="flex items-center gap-1"><span className="inline-block w-3 h-3 rounded-sm bg-accent-red/50" /> Missing</span>
            </div>
          </div>
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
        <div className="card">
          <div className="text-2xl font-bold text-text-primary">{tickers.length}</div>
          <div className="text-xs text-text-muted">Tickers</div>
        </div>
        <div className="card">
          <div className="text-2xl font-bold text-text-primary">{data.length}</div>
          <div className="text-xs text-text-muted">Rows</div>
        </div>
        <div className={`card ${validation.duplicateDates.length > 0 ? 'border-accent-yellow/50' : ''}`}>
          <div className={`text-2xl font-bold ${validation.duplicateDates.length > 0 ? 'text-accent-yellow' : 'text-accent-green'}`}>
            {validation.duplicateDates.length}
          </div>
          <div className="text-xs text-text-muted">Duplicate Dates</div>
        </div>
        <div className="card">
          <div className="text-2xl font-bold text-accent-blue">{validation.winsorInfo.clippedCount}</div>
          <div className="text-xs text-text-muted">Outliers Detected</div>
        </div>
      </div>

      {/* Unit suggestions */}
      <div className="card mb-4">
        <h3 className="text-sm font-semibold text-text-primary mb-2">Unit Detection</h3>
        <div className="flex flex-wrap gap-4 text-sm">
          <div>
            <span className="text-text-muted">ROIC: </span>
            <span className="text-accent-cyan">{validation.unitSuggestions.roic}</span>
            {validation.unitSuggestions.roic === 'percent' && (
              <button
                onClick={() => onUnitSettingsChange({ ...unitSettings, roicAs100: true })}
                className={`ml-2 text-xs px-2 py-0.5 rounded border ${unitSettings.roicAs100 ? 'bg-accent-blue/20 border-accent-blue text-accent-blue' : 'border-bg-border text-text-muted hover:border-text-muted'}`}
              >
                {unitSettings.roicAs100 ? '÷100 applied' : 'Apply ÷100'}
              </button>
            )}
          </div>
          <div>
            <span className="text-text-muted">Margins: </span>
            <span className="text-accent-cyan">{validation.unitSuggestions.margins}</span>
            {validation.unitSuggestions.margins === 'percent' && (
              <button
                onClick={() => onUnitSettingsChange({ ...unitSettings, marginsAs100: !unitSettings.marginsAs100 })}
                className={`ml-2 text-xs px-2 py-0.5 rounded border ${unitSettings.marginsAs100 ? 'bg-accent-blue/20 border-accent-blue text-accent-blue' : 'border-bg-border text-text-muted hover:border-text-muted'}`}
              >
                {unitSettings.marginsAs100 ? '÷100 applied' : 'Apply ÷100'}
              </button>
            )}
          </div>
          <div>
            <span className="text-text-muted">Winsorization: </span>
            <span className="text-text-secondary">5/95 pct · {validation.winsorInfo.clippedCount} values clipped</span>
          </div>
        </div>
      </div>

      {/* Issues */}
      {validation.issues.length > 0 && (
        <div className="card mb-4 border-accent-yellow/30">
          <h3 className="text-sm font-semibold text-accent-yellow mb-2 flex items-center gap-2">
            <AlertTriangle size={14} />
            Issues ({validation.issues.length})
          </h3>
          <ul className="space-y-1">
            {validation.issues.map((issue: string, i: number) => (
              <li key={i} className="text-xs text-text-secondary flex items-start gap-2">
                <span className="text-accent-yellow mt-0.5">·</span>
                {issue}
              </li>
            ))}
          </ul>
        </div>
      )}

      {hasErrors ? (
        <div className="p-3 mb-4 bg-accent-yellow/10 border border-accent-yellow/30 rounded text-sm text-accent-yellow flex items-center gap-2">
          <AlertTriangle size={16} />
          Duplicate dates found – last occurrence per (ticker, date) will be used.
        </div>
      ) : (
        <div className="p-3 mb-4 bg-accent-green/10 border border-accent-green/30 rounded text-sm text-accent-green flex items-center gap-2">
          <CheckCircle size={16} />
          No critical data issues found. Ready to proceed.
        </div>
      )}

      <div className="flex gap-3">
        <button onClick={onBack} className="btn-secondary flex items-center gap-2">
          <ChevronLeft size={16} />
          Back
        </button>
        <button onClick={onConfirm} className="btn-primary flex items-center gap-2">
          Load Dashboard
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  )
}
