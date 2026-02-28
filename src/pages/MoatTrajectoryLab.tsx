import React, { useState, useMemo } from 'react'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ReferenceLine, Legend,
} from 'recharts'
import type { TickerScore, FundamentalRow, MoatBucket } from '@/types'
import { theilSenSlope, winsorize } from '@/engine/math'
import { TrendingUp, TrendingDown, Minus } from 'lucide-react'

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
  waccDefault: number
  onWaccChange: (v: number) => void
}

interface ChartPoint {
  date: string
  roic?: number
  opMargin?: number
  fcfMargin?: number
  trendROIC?: number
}

export function MoatTrajectoryLab({ scores, rawData, waccDefault, onWaccChange }: Props) {
  const [selectedTicker, setSelectedTicker] = useState<string>(scores[0]?.ticker ?? '')
  const [showOpMargin, setShowOpMargin] = useState(true)
  const [showFCFMargin, setShowFCFMargin] = useState(true)
  const [showTrend, setShowTrend] = useState(true)

  const tickerRows = useMemo(() =>
    rawData
      .filter(r => r.ticker === selectedTicker)
      .sort((a, b) => a.date.localeCompare(b.date)),
    [rawData, selectedTicker]
  )

  const chartData = useMemo((): ChartPoint[] => {
    const roicVals = tickerRows.map(r => r.roic).filter((v): v is number => typeof v === 'number')
    const winsorized = winsorize(roicVals)
    const xs = winsorized.map((_, i) => i)
    const [slope, intercept] = theilSenSlope(xs, winsorized)

    let roicIdx = 0
    return tickerRows.map((r, i) => {
      const hasROIC = typeof r.roic === 'number'
      const trendROIC = hasROIC ? slope * roicIdx + intercept : undefined
      if (hasROIC) roicIdx++
      return {
        date: r.date.slice(0, 7),
        roic: r.roic !== undefined ? r.roic * 100 : undefined,
        opMargin: r.operatingMargin !== undefined ? r.operatingMargin * 100 : undefined,
        fcfMargin: r.fcfMargin !== undefined ? r.fcfMargin * 100 :
          (r.fcf !== undefined && r.revenue && r.revenue > 0 ? (r.fcf / r.revenue) * 100 : undefined),
        trendROIC: trendROIC !== undefined ? trendROIC * 100 : undefined,
      }
    })
  }, [tickerRows])

  const selectedScore = scores.find(s => s.ticker === selectedTicker)

  // Rolling slope for inflection detection (3-period)
  const inflectionPoints = useMemo(() => {
    const roicPoints = chartData.filter(d => d.roic !== undefined)
    if (roicPoints.length < 4) return []
    const results: { date: string; change: 'positive' | 'negative' }[] = []
    for (let i = 2; i < roicPoints.length - 1; i++) {
      const prev = (roicPoints[i].roic! - roicPoints[i - 2].roic!) / 2
      const next = (roicPoints[i + 1].roic! - roicPoints[i - 1].roic!) / 2
      if (Math.sign(prev) !== Math.sign(next) && Math.abs(next - prev) > 1) {
        results.push({ date: roicPoints[i].date, change: next > prev ? 'positive' : 'negative' })
      }
    }
    return results
  }, [chartData])

  const CustomTooltip = ({ active, payload, label }: { active?: boolean; payload?: { name: string; value: number; color: string }[]; label?: string }) => {
    if (!active || !payload?.length) return null
    return (
      <div className="bg-bg-card border border-bg-border rounded p-3 text-xs shadow-xl">
        <div className="font-semibold text-text-primary mb-2">{label}</div>
        {payload.map(p => p.value !== undefined && (
          <div key={p.name} className="flex justify-between gap-4">
            <span style={{ color: p.color }}>{p.name}</span>
            <span className="font-mono text-text-primary">{p.value.toFixed(1)}%</span>
          </div>
        ))}
      </div>
    )
  }

  return (
    <div className="p-6 space-y-4">
      <div className="flex flex-wrap gap-3 items-center">
        <select
          value={selectedTicker}
          onChange={e => setSelectedTicker(e.target.value)}
          className="text-sm py-1.5 px-3 font-mono"
        >
          {scores.map(s => (
            <option key={s.ticker} value={s.ticker}>
              {s.ticker} — {s.moatBucket}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-2 text-sm">
          <span className="text-text-muted">WACC:</span>
          <input
            type="range" min={0.05} max={0.15} step={0.005}
            value={waccDefault}
            onChange={e => onWaccChange(Number(e.target.value))}
            className="w-24"
            style={{ accentColor: '#ffb300' }}
          />
          <span className="font-mono text-accent-yellow">{(waccDefault * 100).toFixed(1)}%</span>
        </div>

        <div className="flex gap-2 ml-auto">
          {[
            { key: 'showOpMargin', label: 'Op Margin', state: showOpMargin, set: setShowOpMargin },
            { key: 'showFCFMargin', label: 'FCF Margin', state: showFCFMargin, set: setShowFCFMargin },
            { key: 'showTrend', label: 'Trend', state: showTrend, set: setShowTrend },
          ].map(({ key, label, state, set }) => (
            <button
              key={key}
              onClick={() => set(!state)}
              className={`text-xs px-3 py-1 rounded border transition-colors ${
                state ? 'bg-bg-card border-text-muted text-text-primary' : 'border-bg-border text-text-muted'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Score badges */}
      {selectedScore && (
        <div className="flex flex-wrap gap-3">
          <div
            className="card px-4 py-2 border-l-4 flex items-center gap-3"
            style={{ borderLeftColor: MOAT_COLORS[selectedScore.moatBucket] }}
          >
            <div>
              <div className="text-xs text-text-muted">Moat Bucket</div>
              <div className="font-semibold" style={{ color: MOAT_COLORS[selectedScore.moatBucket] }}>
                {selectedScore.moatBucket}
              </div>
            </div>
          </div>
          {[
            { label: 'ROIC Trend', value: selectedScore.moatComponents.roicTrend },
            { label: 'ROIC Spread', value: selectedScore.moatComponents.roicSpread },
            { label: 'Persistence', value: selectedScore.moatComponents.persistence },
            { label: 'Reinforcement', value: selectedScore.moatComponents.reinforcement },
          ].map(m => (
            <div key={m.label} className="card px-4 py-2">
              <div className="text-xs text-text-muted">{m.label}</div>
              <div className="text-lg font-bold font-mono text-accent-yellow">{m.value.toFixed(0)}</div>
            </div>
          ))}
          {selectedScore.lastROIC !== undefined && (
            <div className="card px-4 py-2">
              <div className="text-xs text-text-muted">Latest ROIC</div>
              <div className="text-lg font-bold font-mono text-accent-cyan">
                {(selectedScore.lastROIC * 100).toFixed(1)}%
              </div>
            </div>
          )}
        </div>
      )}

      {/* Main chart */}
      <div className="card">
        <h3 className="text-sm font-semibold text-text-primary mb-4">
          ROIC Trajectory — {selectedTicker}
          <span className="ml-2 text-xs text-text-muted font-normal">
            with WACC={`${(waccDefault * 100).toFixed(1)}%`} reference line
          </span>
        </h3>
        {chartData.length === 0 ? (
          <div className="h-64 flex items-center justify-center text-text-muted text-sm">
            No data available for {selectedTicker}
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={chartData} margin={{ top: 10, right: 30, bottom: 5, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#2a3a52" />
              <XAxis dataKey="date" tick={{ fill: '#546e7a', fontSize: 11 }} stroke="#2a3a52" />
              <YAxis
                tick={{ fill: '#546e7a', fontSize: 11 }}
                stroke="#2a3a52"
                tickFormatter={v => `${v.toFixed(0)}%`}
              />
              <Tooltip content={<CustomTooltip />} />
              <Legend
                wrapperStyle={{ fontSize: '12px', color: '#90a4ae' }}
              />
              {/* WACC reference line */}
              <ReferenceLine
                y={waccDefault * 100}
                stroke="#ffb300"
                strokeDasharray="5 5"
                label={{ value: 'WACC', position: 'right', fill: '#ffb300', fontSize: 11 }}
              />
              {/* Inflection points */}
              {inflectionPoints.map(p => (
                <ReferenceLine
                  key={p.date}
                  x={p.date}
                  stroke={p.change === 'positive' ? '#00e676' : '#ef5350'}
                  strokeDasharray="3 3"
                  strokeOpacity={0.6}
                />
              ))}
              <Line
                type="monotone"
                dataKey="roic"
                name="ROIC"
                stroke="#00bcd4"
                strokeWidth={2.5}
                dot={{ fill: '#00bcd4', r: 4 }}
                connectNulls
              />
              {showTrend && (
                <Line
                  type="monotone"
                  dataKey="trendROIC"
                  name="ROIC Trend"
                  stroke="#00bcd4"
                  strokeWidth={1.5}
                  strokeDasharray="6 3"
                  dot={false}
                  connectNulls
                />
              )}
              {showOpMargin && (
                <Line
                  type="monotone"
                  dataKey="opMargin"
                  name="Op Margin"
                  stroke="#9c27b0"
                  strokeWidth={2}
                  dot={{ fill: '#9c27b0', r: 3 }}
                  connectNulls
                />
              )}
              {showFCFMargin && (
                <Line
                  type="monotone"
                  dataKey="fcfMargin"
                  name="FCF Margin"
                  stroke="#ff6d00"
                  strokeWidth={2}
                  dot={{ fill: '#ff6d00', r: 3 }}
                  connectNulls
                />
              )}
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Inflection summary */}
      {inflectionPoints.length > 0 && (
        <div className="card">
          <h3 className="text-sm font-semibold text-text-primary mb-2">Inflection Points Detected</h3>
          <div className="flex flex-wrap gap-2">
            {inflectionPoints.map(p => (
              <span
                key={p.date}
                className="flex items-center gap-1 text-xs px-2 py-1 rounded"
                style={{
                  background: p.change === 'positive' ? '#00e67620' : '#ef535020',
                  color: p.change === 'positive' ? '#00e676' : '#ef5350',
                }}
              >
                {p.change === 'positive' ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                {p.date}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Issues */}
      {selectedScore && selectedScore.issues.length > 0 && (
        <div className="card border-accent-yellow/30">
          <h3 className="text-xs font-semibold text-accent-yellow mb-2">Data Issues for {selectedTicker}</h3>
          <ul className="space-y-1">
            {selectedScore.issues.map((issue, i) => (
              <li key={i} className="text-xs text-text-secondary">· {issue}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
