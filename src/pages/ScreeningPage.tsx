import React, { useState, useMemo } from 'react'
import { Plus, Trash2, Save, Search, Download } from 'lucide-react'
import type { TickerScore, SavedScreen, ScreenFilter } from '@/types'
import { ScoreTable } from '@/components/ScoreTable'
import { exportCSV } from '@/utils/export'
import { generateId } from '@/storage/db'

interface Props {
  scores: TickerScore[]
  savedScreens: SavedScreen[]
  onSaveScreens: (screens: SavedScreen[]) => void
}

const FILTER_FIELDS: { key: string; label: string }[] = [
  { key: 'composite', label: 'Composite Score' },
  { key: 'quality', label: 'Quality Score' },
  { key: 'growth', label: 'Growth Score' },
  { key: 'defensive', label: 'Defensive Score' },
  { key: 'fragility', label: 'Fragility Score' },
  { key: 'moat', label: 'Moat Score' },
  { key: 'moatBucket', label: 'Moat Bucket' },
  { key: 'sector', label: 'Sector' },
  { key: 'lastROIC', label: 'ROIC (latest)' },
  { key: 'lastFCFMargin', label: 'FCF Margin (latest)' },
  { key: 'revenueCagr3y', label: 'Revenue CAGR' },
  { key: 'lastNetDebtEBITDA', label: 'Net Debt / EBITDA' },
  { key: 'dataPoints', label: 'Data Points (periods)' },
]

const OPS: { key: ScreenFilter['op']; label: string }[] = [
  { key: 'gt', label: '>' },
  { key: 'gte', label: '≥' },
  { key: 'lt', label: '<' },
  { key: 'lte', label: '≤' },
  { key: 'eq', label: '=' },
  { key: 'contains', label: 'contains' },
]

function applyFilter(score: TickerScore, filter: ScreenFilter): boolean {
  const val = (score as unknown as Record<string, unknown>)[filter.field]
  if (val === undefined || val === null) return false
  const numVal = typeof val === 'number' ? val : NaN
  const strVal = String(val).toLowerCase()
  const filterNum = typeof filter.value === 'number' ? filter.value : parseFloat(String(filter.value))
  const filterStr = String(filter.value).toLowerCase()

  switch (filter.op) {
    case 'gt': return numVal > filterNum
    case 'gte': return numVal >= filterNum
    case 'lt': return numVal < filterNum
    case 'lte': return numVal <= filterNum
    case 'eq': return strVal === filterStr || numVal === filterNum
    case 'contains': return strVal.includes(filterStr)
    default: return true
  }
}

export function ScreeningPage({ scores, savedScreens, onSaveScreens }: Props) {
  const [filters, setFilters] = useState<ScreenFilter[]>([])
  const [screenName, setScreenName] = useState('')
  const [loadedScreen, setLoadedScreen] = useState<string | null>(null)

  const filtered = useMemo(() => {
    if (filters.length === 0) return scores
    return scores.filter(s => filters.every(f => applyFilter(s, f)))
  }, [scores, filters])

  const addFilter = () => {
    setFilters(prev => [...prev, { field: 'composite', op: 'gte', value: 50 }])
  }

  const updateFilter = (i: number, patch: Partial<ScreenFilter>) => {
    setFilters(prev => prev.map((f, idx) => idx === i ? { ...f, ...patch } : f))
  }

  const removeFilter = (i: number) => {
    setFilters(prev => prev.filter((_, idx) => idx !== i))
  }

  const saveScreen = () => {
    if (!screenName.trim()) return
    const screen: SavedScreen = {
      id: generateId(),
      name: screenName.trim(),
      filters,
      createdAt: new Date().toISOString(),
    }
    onSaveScreens([...savedScreens, screen])
    setScreenName('')
    setLoadedScreen(screen.id)
  }

  const loadScreen = (screen: SavedScreen) => {
    setFilters(screen.filters)
    setLoadedScreen(screen.id)
  }

  const deleteScreen = (id: string) => {
    onSaveScreens(savedScreens.filter(s => s.id !== id))
    if (loadedScreen === id) setLoadedScreen(null)
  }

  return (
    <div className="p-6 space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        {/* Saved screens sidebar */}
        <div className="lg:col-span-1 space-y-3">
          <div className="card">
            <h3 className="text-sm font-semibold text-text-primary mb-3">Saved Screens</h3>
            {savedScreens.length === 0 ? (
              <p className="text-xs text-text-muted">No saved screens yet.</p>
            ) : (
              <div className="space-y-2">
                {savedScreens.map(screen => (
                  <div
                    key={screen.id}
                    className={`flex items-center gap-2 p-2 rounded cursor-pointer transition-colors ${
                      loadedScreen === screen.id ? 'bg-accent-blue/20 border border-accent-blue/50' : 'hover:bg-bg-hover'
                    }`}
                    onClick={() => loadScreen(screen)}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="text-sm text-text-primary truncate">{screen.name}</div>
                      <div className="text-xs text-text-muted">{screen.filters.length} filter(s)</div>
                    </div>
                    <button
                      onClick={e => { e.stopPropagation(); deleteScreen(screen.id) }}
                      className="text-text-muted hover:text-accent-red flex-shrink-0"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Quick screens */}
          <div className="card">
            <h3 className="text-sm font-semibold text-text-primary mb-3">Quick Screens</h3>
            <div className="space-y-1.5">
              {[
                { label: 'High Quality', filters: [{ field: 'quality', op: 'gte' as const, value: 70 }] },
                { label: 'Strengthening Moat', filters: [{ field: 'moatBucket', op: 'eq' as const, value: 'Strengthening' }] },
                { label: 'GARP (High Q+G)', filters: [{ field: 'quality', op: 'gte' as const, value: 60 }, { field: 'growth', op: 'gte' as const, value: 60 }] },
                { label: 'Low Fragility', filters: [{ field: 'fragility', op: 'lte' as const, value: 30 }] },
                { label: 'Top Composite', filters: [{ field: 'composite', op: 'gte' as const, value: 70 }] },
              ].map(q => (
                <button
                  key={q.label}
                  onClick={() => { setFilters(q.filters); setLoadedScreen(null) }}
                  className="w-full text-left text-xs py-1.5 px-2 rounded hover:bg-bg-hover text-text-secondary hover:text-text-primary transition-colors"
                >
                  {q.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Filter builder + results */}
        <div className="lg:col-span-3 space-y-4">
          {/* Filter builder */}
          <div className="card">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-text-primary flex items-center gap-2">
                <Search size={14} />
                Screen Builder
                <span className="text-xs text-text-muted font-normal">— {filtered.length} of {scores.length} pass</span>
              </h3>
              <button onClick={addFilter} className="btn-secondary text-xs py-1 px-3 flex items-center gap-1">
                <Plus size={13} />
                Add Filter
              </button>
            </div>

            {filters.length === 0 ? (
              <div className="text-sm text-text-muted py-4 text-center border-2 border-dashed border-bg-border rounded">
                No filters — showing all {scores.length} tickers. Click "Add Filter" to start screening.
              </div>
            ) : (
              <div className="space-y-2">
                {filters.map((filter, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <select
                      value={filter.field}
                      onChange={e => updateFilter(i, { field: e.target.value })}
                      className="text-sm py-1.5 px-2 flex-1"
                    >
                      {FILTER_FIELDS.map(f => (
                        <option key={f.key} value={f.key}>{f.label}</option>
                      ))}
                    </select>
                    <select
                      value={filter.op}
                      onChange={e => updateFilter(i, { op: e.target.value as ScreenFilter['op'] })}
                      className="text-sm py-1.5 px-2 w-16"
                    >
                      {OPS.map(op => (
                        <option key={op.key} value={op.key}>{op.label}</option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={String(filter.value)}
                      onChange={e => {
                        const numVal = parseFloat(e.target.value)
                        updateFilter(i, { value: isNaN(numVal) ? e.target.value : numVal })
                      }}
                      className="text-sm py-1.5 px-2 w-24 font-mono"
                      placeholder="value"
                    />
                    <button
                      onClick={() => removeFilter(i)}
                      className="text-text-muted hover:text-accent-red p-1"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {filters.length > 0 && (
              <div className="flex items-center gap-2 mt-3 pt-3 border-t border-bg-border">
                <input
                  type="text"
                  value={screenName}
                  onChange={e => setScreenName(e.target.value)}
                  placeholder="Screen name…"
                  className="text-sm py-1.5 px-3 flex-1"
                  onKeyDown={e => e.key === 'Enter' && saveScreen()}
                />
                <button
                  onClick={saveScreen}
                  disabled={!screenName.trim()}
                  className="btn-primary text-xs py-1.5 px-3 flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Save size={13} />
                  Save Screen
                </button>
                <button
                  onClick={() => exportCSV(filtered, 'screen-results.csv')}
                  className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1.5"
                >
                  <Download size={13} />
                  Export CSV
                </button>
                <button
                  onClick={() => { setFilters([]); setLoadedScreen(null) }}
                  className="text-xs text-text-muted hover:text-text-primary"
                >
                  Clear
                </button>
              </div>
            )}
          </div>

          {/* Results table */}
          <ScoreTable scores={filtered} />
        </div>
      </div>
    </div>
  )
}
