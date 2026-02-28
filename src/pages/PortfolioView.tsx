import React, { useMemo } from 'react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell, PieChart, Pie, Legend,
} from 'recharts'
import type { TickerScore, MoatBucket } from '@/types'
import { AlertTriangle, TrendingDown, ShieldAlert } from 'lucide-react'

const MOAT_COLORS: Record<MoatBucket, string> = {
  'Strengthening': '#00e676',
  'Stable': '#1e88e5',
  'Eroding': '#ef5350',
  'Turnaround': '#ffb300',
  'Insufficient Data': '#546e7a',
}

interface Props {
  scores: TickerScore[]
  hasPortfolio: boolean
}

export function PortfolioView({ scores, hasPortfolio }: Props) {
  const portfolioScores = useMemo(() => {
    return scores.filter(s => s.portfolioWeight && s.portfolioWeight > 0)
  }, [scores])

  const totalWeight = useMemo(() =>
    portfolioScores.reduce((s, t) => s + (t.portfolioWeight ?? 0), 0),
    [portfolioScores]
  )

  const normalizedScores = useMemo(() => {
    return portfolioScores.map(s => ({
      ...s,
      normalizedWeight: totalWeight > 0 ? (s.portfolioWeight ?? 0) / totalWeight : 0,
    }))
  }, [portfolioScores, totalWeight])

  // Weighted avg scores
  const weightedAvg = (field: keyof TickerScore) =>
    normalizedScores.reduce((s, t) => s + (t[field] as number) * t.normalizedWeight, 0)

  const portQuality = weightedAvg('quality')
  const portGrowth = weightedAvg('growth')
  const portDefensive = weightedAvg('defensive')
  const portFragility = weightedAvg('fragility')
  const portMoat = weightedAvg('moat')
  const portComposite = weightedAvg('composite')

  // Moat exposure
  const moatExposure = useMemo(() => {
    const exposure: Partial<Record<MoatBucket, number>> = {}
    for (const s of normalizedScores) {
      exposure[s.moatBucket] = (exposure[s.moatBucket] ?? 0) + s.normalizedWeight * 100
    }
    return Object.entries(exposure).map(([name, value]) => ({ name, value: value ?? 0 }))
  }, [normalizedScores])

  // Risk flags
  const riskFlags = useMemo(() => {
    const flags: { ticker: string; weight: number; flag: string; severity: 'high' | 'medium' }[] = []
    for (const s of normalizedScores) {
      const w = s.normalizedWeight * 100
      if (w > 5 && s.fragility > 70) {
        flags.push({ ticker: s.ticker, weight: w, flag: 'High fragility + large position', severity: 'high' })
      }
      if (w > 5 && s.moatBucket === 'Eroding') {
        flags.push({ ticker: s.ticker, weight: w, flag: 'Eroding moat + large position', severity: 'high' })
      }
      if (s.moatBucket === 'Insufficient Data' && w > 3) {
        flags.push({ ticker: s.ticker, weight: w, flag: 'Insufficient data for meaningful scoring', severity: 'medium' })
      }
    }
    return flags
  }, [normalizedScores])

  if (!hasPortfolio) {
    return (
      <div className="p-6 flex flex-col items-center justify-center h-64 text-center">
        <ShieldAlert size={40} className="text-text-muted mb-4" />
        <h3 className="text-lg font-semibold text-text-primary mb-2">No Portfolio Weights Found</h3>
        <p className="text-sm text-text-secondary">
          Add a <code className="text-accent-cyan">PortfolioWeight</code> column to your data to enable portfolio analytics.
        </p>
      </div>
    )
  }

  const sortedByWeight = [...normalizedScores].sort((a, b) => b.normalizedWeight - a.normalizedWeight)

  return (
    <div className="p-6 space-y-4">
      {/* Summary */}
      <div className="grid grid-cols-6 gap-3">
        {[
          { label: 'Composite', value: portComposite, color: '#9c27b0' },
          { label: 'Quality', value: portQuality, color: '#1e88e5' },
          { label: 'Growth', value: portGrowth, color: '#00e676' },
          { label: 'Defensive', value: portDefensive, color: '#00bcd4' },
          { label: 'Fragility', value: portFragility, color: '#ef5350' },
          { label: 'Moat', value: portMoat, color: '#ffb300' },
        ].map(m => (
          <div key={m.label} className="card text-center">
            <div className="text-xs text-text-muted mb-1">{m.label}</div>
            <div className="text-xl font-bold font-mono" style={{ color: m.color }}>{m.value.toFixed(1)}</div>
            <div className="text-xs text-text-muted">Wtd Avg</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-4">
        {/* Top contributors bar */}
        <div className="card">
          <h3 className="text-sm font-semibold text-text-primary mb-3">Top Holdings (by Weight)</h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart
              data={sortedByWeight.slice(0, 10).map(s => ({
                ticker: s.ticker,
                weight: (s.normalizedWeight * 100).toFixed(1),
                composite: s.composite,
              }))}
              layout="vertical"
              margin={{ left: 10, right: 30, top: 5, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#2a3a52" horizontal={false} />
              <XAxis type="number" tick={{ fill: '#546e7a', fontSize: 11 }} stroke="#2a3a52" unit="%" />
              <YAxis type="category" dataKey="ticker" tick={{ fill: '#90a4ae', fontSize: 11 }} stroke="#2a3a52" width={45} />
              <Tooltip
                formatter={(v: number) => [`${Number(v).toFixed(1)}%`, 'Weight']}
                contentStyle={{ background: '#1a2235', border: '1px solid #2a3a52', borderRadius: 6 }}
              />
              <Bar dataKey="weight" radius={[0, 4, 4, 0]}>
                {sortedByWeight.slice(0, 10).map(s => (
                  <Cell
                    key={s.ticker}
                    fill={MOAT_COLORS[s.moatBucket]}
                    fillOpacity={0.85}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Moat exposure pie */}
        <div className="card">
          <h3 className="text-sm font-semibold text-text-primary mb-3">Moat Bucket Exposure</h3>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie
                data={moatExposure}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                outerRadius={80}
                label={({ name, value }) => `${name.slice(0, 6)} ${value.toFixed(0)}%`}
                labelLine={false}
              >
                {moatExposure.map(e => (
                  <Cell key={e.name} fill={MOAT_COLORS[e.name as MoatBucket] ?? '#546e7a'} fillOpacity={0.85} />
                ))}
              </Pie>
              <Tooltip
                formatter={(v: number) => [`${v.toFixed(1)}%`, 'Exposure']}
                contentStyle={{ background: '#1a2235', border: '1px solid #2a3a52', borderRadius: 6 }}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Weighted score contribution bar */}
      <div className="card">
        <h3 className="text-sm font-semibold text-text-primary mb-3">Composite Score by Holding</h3>
        <ResponsiveContainer width="100%" height={180}>
          <BarChart
            data={sortedByWeight.map(s => ({
              ticker: s.ticker,
              composite: s.composite,
              weight: s.normalizedWeight * 100,
            }))}
            margin={{ left: 0, right: 10, top: 5, bottom: 20 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#2a3a52" />
            <XAxis dataKey="ticker" tick={{ fill: '#546e7a', fontSize: 10 }} stroke="#2a3a52" />
            <YAxis domain={[0, 100]} tick={{ fill: '#546e7a', fontSize: 11 }} stroke="#2a3a52" />
            <Tooltip
              contentStyle={{ background: '#1a2235', border: '1px solid #2a3a52', borderRadius: 6 }}
            />
            <Bar dataKey="composite" radius={[3, 3, 0, 0]}>
              {sortedByWeight.map(s => (
                <Cell
                  key={s.ticker}
                  fill={s.composite > 65 ? '#00e676' : s.composite > 45 ? '#1e88e5' : '#ef5350'}
                  fillOpacity={0.8}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Risk flags */}
      {riskFlags.length > 0 && (
        <div className="card border-accent-red/30">
          <h3 className="text-sm font-semibold text-accent-red mb-3 flex items-center gap-2">
            <AlertTriangle size={14} />
            Risk Flags ({riskFlags.length})
          </h3>
          <div className="space-y-2">
            {riskFlags.map((f, i) => (
              <div
                key={i}
                className={`flex items-center gap-3 p-3 rounded text-sm ${
                  f.severity === 'high'
                    ? 'bg-accent-red/10 border border-accent-red/30'
                    : 'bg-accent-yellow/10 border border-accent-yellow/30'
                }`}
              >
                {f.severity === 'high'
                  ? <TrendingDown size={16} className="text-accent-red flex-shrink-0" />
                  : <AlertTriangle size={16} className="text-accent-yellow flex-shrink-0" />}
                <span className="font-mono text-text-primary">{f.ticker}</span>
                <span className="text-text-muted">{f.weight.toFixed(1)}% weight</span>
                <span className={f.severity === 'high' ? 'text-accent-red' : 'text-accent-yellow'}>
                  {f.flag}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Holdings table */}
      <div className="card overflow-auto">
        <h3 className="text-sm font-semibold text-text-primary mb-3">Portfolio Holdings</h3>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-bg-border">
              {['Ticker', 'Weight', 'Composite', 'Quality', 'Growth', 'Moat', 'Fragility', 'Bucket'].map(h => (
                <th key={h} className="table-header text-left">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sortedByWeight.map(s => (
              <tr key={s.ticker} className="border-b border-bg-border/50 hover:bg-bg-hover">
                <td className="table-cell font-mono font-semibold text-text-primary">{s.ticker}</td>
                <td className="table-cell font-mono">{(s.normalizedWeight * 100).toFixed(1)}%</td>
                <td className="table-cell font-mono text-accent-blue font-bold">{s.composite.toFixed(1)}</td>
                <td className="table-cell font-mono">{s.quality.toFixed(1)}</td>
                <td className="table-cell font-mono">{s.growth.toFixed(1)}</td>
                <td className="table-cell font-mono">{s.moat.toFixed(1)}</td>
                <td className="table-cell font-mono" style={{ color: s.fragility > 70 ? '#ef5350' : 'inherit' }}>
                  {s.fragility.toFixed(1)}
                </td>
                <td className="table-cell">
                  <span
                    className="badge"
                    style={{ background: MOAT_COLORS[s.moatBucket] + '20', color: MOAT_COLORS[s.moatBucket] }}
                  >
                    {s.moatBucket}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
