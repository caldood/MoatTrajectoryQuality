import React, { useState, useMemo } from 'react'
import { ChevronUp, ChevronDown, ChevronsUpDown } from 'lucide-react'
import type { TickerScore, MoatBucket } from '@/types'

const MOAT_COLORS: Record<MoatBucket, string> = {
  'Strengthening': '#00e676',
  'Stable': '#1e88e5',
  'Eroding': '#ef5350',
  'Turnaround': '#ffb300',
  'Insufficient Data': '#546e7a',
}

type SortField = keyof TickerScore | 'lastROIC' | 'lastFCFMargin' | 'revenueCagr3y'
type SortDir = 'asc' | 'desc'

interface Props {
  scores: TickerScore[]
  onSelect?: (ticker: string) => void
  selectedTicker?: string | null
}

const COLS: { key: SortField; label: string; fmt: (v: TickerScore) => string }[] = [
  { key: 'ticker', label: 'Ticker', fmt: s => s.ticker },
  { key: 'composite', label: 'Composite', fmt: s => s.composite.toFixed(1) },
  { key: 'quality', label: 'Quality', fmt: s => s.quality.toFixed(1) },
  { key: 'growth', label: 'Growth', fmt: s => s.growth.toFixed(1) },
  { key: 'defensive', label: 'Defensive', fmt: s => s.defensive.toFixed(1) },
  { key: 'fragility', label: 'Fragility', fmt: s => s.fragility.toFixed(1) },
  { key: 'moat', label: 'Moat', fmt: s => s.moat.toFixed(1) },
  { key: 'moatBucket', label: 'Bucket', fmt: s => s.moatBucket },
  { key: 'lastROIC', label: 'ROIC', fmt: s => s.lastROIC !== undefined ? `${(s.lastROIC * 100).toFixed(1)}%` : '—' },
  { key: 'lastFCFMargin', label: 'FCF Mgn', fmt: s => s.lastFCFMargin !== undefined ? `${(s.lastFCFMargin * 100).toFixed(1)}%` : '—' },
  { key: 'revenueCagr3y', label: 'Rev CAGR', fmt: s => s.revenueCagr3y !== undefined ? `${(s.revenueCagr3y * 100).toFixed(1)}%` : '—' },
  { key: 'sector', label: 'Sector', fmt: s => s.sector ?? '—' },
]

function ScoreBar({ value, color }: { value: number; color: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="font-mono text-xs w-8 text-right">{value.toFixed(0)}</span>
      <div className="flex-1 score-bar w-12">
        <div className="score-bar-fill" style={{ width: `${value}%`, background: color }} />
      </div>
    </div>
  )
}

export function ScoreTable({ scores, onSelect, selectedTicker }: Props) {
  const [sortField, setSortField] = useState<SortField>('composite')
  const [sortDir, setSortDir] = useState<SortDir>('desc')

  const sorted = useMemo(() => {
    return [...scores].sort((a, b) => {
      const av = (a as unknown as Record<string, unknown>)[sortField as string]
      const bv = (b as unknown as Record<string, unknown>)[sortField as string]
      if (av === undefined || av === null) return 1
      if (bv === undefined || bv === null) return -1
      const cmp = typeof av === 'string' ? av.localeCompare(bv as string) : (av as number) - (bv as number)
      return sortDir === 'asc' ? cmp : -cmp
    })
  }, [scores, sortField, sortDir])

  const handleSort = (field: SortField) => {
    if (sortField === field) setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    else { setSortField(field); setSortDir('desc') }
  }

  const SortIcon = ({ field }: { field: SortField }) => {
    if (sortField !== field) return <ChevronsUpDown size={12} className="text-text-muted" />
    return sortDir === 'asc' ? <ChevronUp size={12} /> : <ChevronDown size={12} />
  }

  return (
    <div className="card overflow-auto">
      <h3 className="text-sm font-semibold text-text-primary mb-3">
        Universe Table <span className="text-text-muted font-normal">({scores.length} tickers)</span>
      </h3>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-bg-border">
              {COLS.map(col => (
                <th
                  key={col.key as string}
                  onClick={() => handleSort(col.key)}
                  className="table-header cursor-pointer hover:text-text-primary text-left select-none"
                >
                  <div className="flex items-center gap-1">
                    {col.label}
                    <SortIcon field={col.key} />
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.map(score => (
              <tr
                key={score.ticker}
                onClick={() => onSelect?.(score.ticker)}
                className={`border-b border-bg-border/50 cursor-pointer transition-colors ${
                  selectedTicker === score.ticker ? 'bg-accent-blue/10' : 'hover:bg-bg-hover'
                }`}
              >
                <td className="table-cell font-mono font-semibold text-text-primary">{score.ticker}</td>
                <td className="table-cell">
                  <ScoreBar value={score.composite} color="#9c27b0" />
                </td>
                <td className="table-cell">
                  <ScoreBar value={score.quality} color="#1e88e5" />
                </td>
                <td className="table-cell">
                  <ScoreBar value={score.growth} color="#00e676" />
                </td>
                <td className="table-cell">
                  <ScoreBar value={score.defensive} color="#00bcd4" />
                </td>
                <td className="table-cell">
                  <ScoreBar value={score.fragility} color="#ef5350" />
                </td>
                <td className="table-cell">
                  <ScoreBar value={score.moat} color="#ffb300" />
                </td>
                <td className="table-cell">
                  <span
                    className="badge"
                    style={{
                      background: MOAT_COLORS[score.moatBucket] + '20',
                      color: MOAT_COLORS[score.moatBucket],
                    }}
                  >
                    {score.moatBucket}
                  </span>
                </td>
                <td className="table-cell font-mono">{score.lastROIC !== undefined ? `${(score.lastROIC * 100).toFixed(1)}%` : '—'}</td>
                <td className="table-cell font-mono">{score.lastFCFMargin !== undefined ? `${(score.lastFCFMargin * 100).toFixed(1)}%` : '—'}</td>
                <td className="table-cell font-mono">{score.revenueCagr3y !== undefined ? `${(score.revenueCagr3y * 100).toFixed(1)}%` : '—'}</td>
                <td className="table-cell">{score.sector ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
