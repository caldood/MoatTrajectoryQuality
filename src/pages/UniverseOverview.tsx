import React, { useState, useMemo } from 'react'
import {
  ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell, ReferenceLine, Legend,
} from 'recharts'
import type { TickerScore, FundamentalRow, MoatBucket } from '@/types'
import { ScoreTable } from '@/components/ScoreTable'
import { exportCSV } from '@/utils/export'

const MOAT_COLORS: Record<MoatBucket, string> = {
  'Strengthening': '#00e676',
  'Stable': '#1e88e5',
  'Eroding': '#ef5350',
  'Turnaround': '#ffb300',
  'Insufficient Data': '#546e7a',
}

interface Props {
  scores: TickerScore[]
  rawData: FundamentalRow[]
}

const CustomDot = (props: {
  cx?: number; cy?: number; payload?: TickerScore; selected?: string | null
  onSelect?: (t: string) => void
}) => {
  const { cx, cy, payload, selected, onSelect } = props
  if (cx === undefined || cy === undefined || !payload) return null
  const color = MOAT_COLORS[payload.moatBucket]
  const r = Math.max(5, Math.min(18, (payload.marketCap ? Math.log10(payload.marketCap) * 3 : 7)))
  const isSelected = selected === payload.ticker
  return (
    <g onClick={() => onSelect?.(payload.ticker)} style={{ cursor: 'pointer' }}>
      <circle cx={cx} cy={cy} r={r + 2} fill={color} opacity={isSelected ? 0.3 : 0} />
      <circle cx={cx} cy={cy} r={r} fill={color} opacity={0.75} stroke={isSelected ? '#fff' : color} strokeWidth={isSelected ? 2 : 0} />
      <text x={cx} y={cy - r - 3} textAnchor="middle" fill="#e8eaf6" fontSize={10}>
        {payload.ticker}
      </text>
    </g>
  )
}

const CustomTooltip = ({ active, payload }: { active?: boolean; payload?: { payload: TickerScore }[] }) => {
  if (!active || !payload?.[0]) return null
  const d = payload[0].payload
  return (
    <div className="bg-bg-card border border-bg-border rounded p-3 text-xs space-y-1 shadow-xl">
      <div className="font-bold text-text-primary text-sm">{d.ticker}</div>
      {d.sector && <div className="text-text-muted">{d.sector}</div>}
      <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 mt-2">
        <span className="text-text-muted">Quality</span><span className="text-text-primary font-mono">{d.quality.toFixed(1)}</span>
        <span className="text-text-muted">Growth</span><span className="text-text-primary font-mono">{d.growth.toFixed(1)}</span>
        <span className="text-text-muted">Moat</span><span className="text-text-primary font-mono">{d.moat.toFixed(1)}</span>
        <span className="text-text-muted">Composite</span><span className="text-accent-blue font-mono font-bold">{d.composite.toFixed(1)}</span>
        <span className="text-text-muted">Bucket</span>
        <span style={{ color: MOAT_COLORS[d.moatBucket] }}>{d.moatBucket}</span>
        {d.lastROIC !== undefined && <>
          <span className="text-text-muted">ROIC</span>
          <span className="text-text-primary font-mono">{(d.lastROIC * 100).toFixed(1)}%</span>
        </>}
      </div>
    </div>
  )
}

export function UniverseOverview({ scores, rawData }: Props) {
  const [selectedTicker, setSelectedTicker] = useState<string | null>(null)
  const [sectorFilter, setSectorFilter] = useState<string>('All')
  const [moatFilter, setMoatFilter] = useState<string>('All')
  const [minHistory, setMinHistory] = useState(1)
  const [portfolioOnly, setPortfolioOnly] = useState(false)

  const sectors = useMemo(() => ['All', ...new Set(scores.map(s => s.sector).filter(Boolean))] as string[], [scores])
  const moatBuckets = ['All', 'Strengthening', 'Stable', 'Eroding', 'Turnaround', 'Insufficient Data']

  const filtered = useMemo(() => scores.filter(s => {
    if (sectorFilter !== 'All' && s.sector !== sectorFilter) return false
    if (moatFilter !== 'All' && s.moatBucket !== moatFilter) return false
    if (s.dataPoints < minHistory) return false
    if (portfolioOnly && !s.portfolioWeight) return false
    return true
  }), [scores, sectorFilter, moatFilter, minHistory, portfolioOnly])

  const selectedScore = selectedTicker ? scores.find(s => s.ticker === selectedTicker) : null

  return (
    <div className="p-6 space-y-6">
      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-center">
        <select
          value={sectorFilter}
          onChange={e => setSectorFilter(e.target.value)}
          className="text-sm py-1.5 px-3"
        >
          {sectors.map(s => <option key={s}>{s}</option>)}
        </select>
        <select
          value={moatFilter}
          onChange={e => setMoatFilter(e.target.value)}
          className="text-sm py-1.5 px-3"
        >
          {moatBuckets.map(m => <option key={m}>{m}</option>)}
        </select>
        <label className="flex items-center gap-2 text-sm text-text-secondary">
          Min periods:
          <input
            type="number"
            min={1}
            max={20}
            value={minHistory}
            onChange={e => setMinHistory(Number(e.target.value))}
            className="w-16 text-sm py-1 px-2"
          />
        </label>
        <label className="flex items-center gap-2 text-sm text-text-secondary cursor-pointer">
          <input
            type="checkbox"
            checked={portfolioOnly}
            onChange={e => setPortfolioOnly(e.target.checked)}
          />
          Portfolio only
        </label>
        <div className="ml-auto flex gap-2">
          <button
            onClick={() => exportCSV(scores, 'universe-scores.csv')}
            className="btn-secondary text-xs py-1 px-3"
          >
            Export CSV
          </button>
        </div>
      </div>

      {/* Scatter chart */}
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-text-primary">Quality vs Growth — Universe Map</h2>
          <div className="flex gap-4 text-xs">
            {(['Strengthening', 'Stable', 'Eroding', 'Turnaround'] as MoatBucket[]).map(b => (
              <span key={b} className="flex items-center gap-1.5">
                <span className="inline-block w-2.5 h-2.5 rounded-full" style={{ background: MOAT_COLORS[b] }} />
                <span className="text-text-muted">{b}</span>
              </span>
            ))}
          </div>
        </div>
        <ResponsiveContainer width="100%" height={380}>
          <ScatterChart margin={{ top: 20, right: 30, bottom: 20, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#2a3a52" />
            <XAxis
              type="number" dataKey="growth" name="Growth" domain={[0, 100]}
              label={{ value: 'Growth Score →', position: 'insideBottom', offset: -5, fill: '#546e7a', fontSize: 11 }}
              tick={{ fill: '#546e7a', fontSize: 11 }}
              stroke="#2a3a52"
            />
            <YAxis
              type="number" dataKey="quality" name="Quality" domain={[0, 100]}
              label={{ value: 'Quality Score', angle: -90, position: 'insideLeft', fill: '#546e7a', fontSize: 11 }}
              tick={{ fill: '#546e7a', fontSize: 11 }}
              stroke="#2a3a52"
            />
            <ReferenceLine x={50} stroke="#2a3a52" strokeDasharray="4 4" />
            <ReferenceLine y={50} stroke="#2a3a52" strokeDasharray="4 4" />
            <Tooltip content={<CustomTooltip />} />
            <Scatter data={filtered} shape={(p: unknown) => (
              <CustomDot {...(p as { cx?: number; cy?: number; payload?: TickerScore })}
                selected={selectedTicker}
                onSelect={setSelectedTicker}
              />
            )} />
          </ScatterChart>
        </ResponsiveContainer>
        <div className="flex justify-around text-xs text-text-muted border-t border-bg-border pt-3 mt-2">
          <div className="text-center"><div className="text-accent-green font-medium">Top-Right</div><div>Quality Growth Compounders</div></div>
          <div className="text-center"><div className="text-accent-blue font-medium">Top-Left</div><div>Quality Defensives</div></div>
          <div className="text-center"><div className="text-accent-yellow font-medium">Bottom-Right</div><div>Value/Growth Plays</div></div>
          <div className="text-center"><div className="text-text-muted">Bottom-Left</div><div>Avoid / Monitor</div></div>
        </div>
      </div>

      {/* Selected ticker detail */}
      {selectedScore && (
        <div className="card border-accent-blue/30">
          <div className="flex items-start justify-between mb-4">
            <div>
              <h3 className="text-lg font-bold text-text-primary">{selectedScore.ticker}</h3>
              <div className="text-sm text-text-muted">{selectedScore.sector} · {selectedScore.industry}</div>
            </div>
            <span
              className="badge text-sm px-3 py-1"
              style={{ background: MOAT_COLORS[selectedScore.moatBucket] + '20', color: MOAT_COLORS[selectedScore.moatBucket] }}
            >
              {selectedScore.moatBucket}
            </span>
          </div>
          <div className="grid grid-cols-5 gap-3">
            {[
              { label: 'Quality', value: selectedScore.quality, color: '#1e88e5' },
              { label: 'Growth', value: selectedScore.growth, color: '#00e676' },
              { label: 'Defensive', value: selectedScore.defensive, color: '#00bcd4' },
              { label: 'Fragility', value: selectedScore.fragility, color: '#ef5350' },
              { label: 'Moat', value: selectedScore.moat, color: '#ffb300' },
            ].map(s => (
              <div key={s.label} className="text-center">
                <div className="text-xl font-bold font-mono" style={{ color: s.color }}>{s.value.toFixed(0)}</div>
                <div className="text-xs text-text-muted">{s.label}</div>
                <div className="score-bar mt-1">
                  <div className="score-bar-fill" style={{ width: `${s.value}%`, background: s.color }} />
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 grid grid-cols-4 gap-3 text-sm">
            {selectedScore.lastROIC !== undefined && (
              <div><div className="text-text-muted text-xs">ROIC</div><div className="font-mono text-text-primary">{(selectedScore.lastROIC * 100).toFixed(1)}%</div></div>
            )}
            {selectedScore.lastFCFMargin !== undefined && (
              <div><div className="text-text-muted text-xs">FCF Margin</div><div className="font-mono text-text-primary">{(selectedScore.lastFCFMargin * 100).toFixed(1)}%</div></div>
            )}
            {selectedScore.revenueCagr3y !== undefined && (
              <div><div className="text-text-muted text-xs">Revenue CAGR</div><div className="font-mono text-text-primary">{(selectedScore.revenueCagr3y * 100).toFixed(1)}%</div></div>
            )}
            {selectedScore.lastNetDebtEBITDA !== undefined && (
              <div><div className="text-text-muted text-xs">ND/EBITDA</div><div className="font-mono text-text-primary">{selectedScore.lastNetDebtEBITDA.toFixed(1)}x</div></div>
            )}
          </div>
        </div>
      )}

      {/* Sortable table */}
      <ScoreTable scores={filtered} onSelect={setSelectedTicker} selectedTicker={selectedTicker} />
    </div>
  )
}
