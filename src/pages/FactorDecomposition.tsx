import React, { useState, useMemo } from 'react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell, RadarChart, Radar, PolarGrid,
  PolarAngleAxis, PolarRadiusAxis,
} from 'recharts'
import type { TickerScore, ScoreWeights } from '@/types'
import { ScoreTable } from '@/components/ScoreTable'
import { exportCSV } from '@/utils/export'
import { printTearSheet } from '@/utils/export'

interface Props {
  scores: TickerScore[]
  weights: ScoreWeights
}

const FACTOR_COLORS: Record<string, string> = {
  Quality: '#1e88e5',
  Growth: '#00e676',
  Defensive: '#00bcd4',
  Fragility: '#ef5350',
  Moat: '#ffb300',
}

export function FactorDecomposition({ scores, weights }: Props) {
  const [selected, setSelected] = useState<string>(scores[0]?.ticker ?? '')
  const [auditOpen, setAuditOpen] = useState(false)

  const selectedScore = scores.find(s => s.ticker === selected)

  const factorData = selectedScore ? [
    { name: 'Quality', score: selectedScore.quality, weight: weights.quality, color: FACTOR_COLORS.Quality },
    { name: 'Growth', score: selectedScore.growth, weight: weights.growth, color: FACTOR_COLORS.Growth },
    { name: 'Defensive', score: selectedScore.defensive, weight: weights.defensive, color: FACTOR_COLORS.Defensive },
    { name: 'Fragility (inv)', score: 100 - selectedScore.fragility, weight: weights.fragility, color: FACTOR_COLORS.Fragility },
    { name: 'Moat', score: selectedScore.moat, weight: weights.moat, color: FACTOR_COLORS.Moat },
  ] : []

  const radarData = selectedScore ? [
    { subject: 'Quality', value: selectedScore.quality },
    { subject: 'Growth', value: selectedScore.growth },
    { subject: 'Defensive', value: selectedScore.defensive },
    { subject: 'Moat', value: selectedScore.moat },
    { subject: 'Stability', value: 100 - selectedScore.fragility },
  ] : []

  // Quality sub-components for waterfall
  const qualityComponents = selectedScore ? [
    { name: 'ROIC Level', value: selectedScore.qualityComponents.roicLevel, weight: 25 },
    { name: 'ROIC Stability', value: selectedScore.qualityComponents.roicStability, weight: 15 },
    { name: 'FCF Margin', value: selectedScore.qualityComponents.fcfMarginLevel, weight: 15 },
    { name: 'FCF Consistency', value: selectedScore.qualityComponents.fcfConsistency, weight: 10 },
    { name: 'Margin Level', value: selectedScore.qualityComponents.marginLevel, weight: 10 },
    { name: 'Margin Stability', value: selectedScore.qualityComponents.marginStability, weight: 10 },
    { name: 'Balance Sheet', value: selectedScore.qualityComponents.balanceSheetHealth, weight: 10 },
    { name: 'Discipline', value: selectedScore.qualityComponents.capitalDiscipline, weight: 5 },
  ] : []

  const CustomTooltip = ({ active, payload, label }: { active?: boolean; payload?: { value: number }[]; label?: string }) => {
    if (!active || !payload?.[0]) return null
    return (
      <div className="bg-bg-card border border-bg-border rounded p-2 text-xs shadow-xl">
        <div className="text-text-primary font-semibold">{label}</div>
        <div className="text-text-secondary">Score: <span className="font-mono text-text-primary">{payload[0].value.toFixed(1)}</span></div>
      </div>
    )
  }

  return (
    <div className="p-6 space-y-4">
      {/* Ticker selector */}
      <div className="flex items-center gap-4">
        <select
          value={selected}
          onChange={e => setSelected(e.target.value)}
          className="text-sm py-1.5 px-3 font-mono"
        >
          {scores.map(s => (
            <option key={s.ticker} value={s.ticker}>
              {s.ticker} — Composite {s.composite.toFixed(1)}
            </option>
          ))}
        </select>
        <div className="ml-auto flex gap-2">
          <button
            onClick={() => selectedScore && printTearSheet(selectedScore)}
            className="btn-secondary text-xs py-1 px-3"
          >
            Tear Sheet
          </button>
          <button
            onClick={() => exportCSV(scores, 'factor-scores.csv')}
            className="btn-secondary text-xs py-1 px-3"
          >
            Export CSV
          </button>
        </div>
      </div>

      {selectedScore && (
        <>
          {/* Summary cards */}
          <div className="grid grid-cols-6 gap-3">
            <div className="card col-span-1 text-center">
              <div className="text-xs text-text-muted mb-1">Composite</div>
              <div className="text-2xl font-bold font-mono text-accent-blue">{selectedScore.composite.toFixed(1)}</div>
            </div>
            {factorData.map(f => (
              <div key={f.name} className="card text-center">
                <div className="text-xs text-text-muted mb-1">{f.name.replace(' (inv)', '')}</div>
                <div className="text-xl font-bold font-mono" style={{ color: f.color }}>{f.score.toFixed(1)}</div>
                <div className="text-xs text-text-muted">w={f.weight}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-4">
            {/* Factor bar chart */}
            <div className="card">
              <h3 className="text-sm font-semibold text-text-primary mb-3">Factor Scores (Percentile-Ranked)</h3>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={factorData} layout="vertical" margin={{ left: 10, right: 20, top: 5, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#2a3a52" horizontal={false} />
                  <XAxis type="number" domain={[0, 100]} tick={{ fill: '#546e7a', fontSize: 11 }} stroke="#2a3a52" />
                  <YAxis type="category" dataKey="name" tick={{ fill: '#90a4ae', fontSize: 11 }} stroke="#2a3a52" width={90} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="score" radius={[0, 4, 4, 0]}>
                    {factorData.map(f => (
                      <Cell key={f.name} fill={f.color} fillOpacity={0.85} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Radar */}
            <div className="card">
              <h3 className="text-sm font-semibold text-text-primary mb-3">Factor Radar</h3>
              <ResponsiveContainer width="100%" height={200}>
                <RadarChart data={radarData} margin={{ top: 5, right: 20, bottom: 5, left: 20 }}>
                  <PolarGrid stroke="#2a3a52" />
                  <PolarAngleAxis dataKey="subject" tick={{ fill: '#90a4ae', fontSize: 11 }} />
                  <PolarRadiusAxis domain={[0, 100]} tick={false} stroke="transparent" />
                  <Radar
                    dataKey="value"
                    stroke="#1e88e5"
                    fill="#1e88e5"
                    fillOpacity={0.2}
                    strokeWidth={2}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Quality sub-component waterfall */}
          <div className="card">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-text-primary">Quality Sub-Components</h3>
            </div>
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={qualityComponents} margin={{ left: 0, right: 20, top: 5, bottom: 30 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#2a3a52" />
                <XAxis dataKey="name" tick={{ fill: '#546e7a', fontSize: 10 }} stroke="#2a3a52" angle={-30} textAnchor="end" />
                <YAxis domain={[0, 100]} tick={{ fill: '#546e7a', fontSize: 11 }} stroke="#2a3a52" />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="value" fill="#1e88e5" fillOpacity={0.8} radius={[3, 3, 0, 0]}>
                  {qualityComponents.map((c) => (
                    <Cell
                      key={c.name}
                      fill={c.value >= 60 ? '#1e88e5' : c.value >= 40 ? '#ffb300' : '#ef5350'}
                      fillOpacity={0.85}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Audit panel */}
          <div className="card">
            <button
              onClick={() => setAuditOpen(!auditOpen)}
              className="w-full flex items-center justify-between text-sm font-semibold text-text-primary"
            >
              <span>Score Audit Trail (Raw → Normalized → Final)</span>
              <span className="text-text-muted">{auditOpen ? '▲' : '▼'}</span>
            </button>
            {auditOpen && (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-bg-border">
                      <th className="table-header text-left">Component</th>
                      <th className="table-header text-right">Raw Value</th>
                      <th className="table-header text-right">Normalized (0-100)</th>
                      <th className="table-header text-right">Weight</th>
                    </tr>
                  </thead>
                  <tbody>
                    {qualityComponents.map(c => (
                      <tr key={c.name} className="border-b border-bg-border/30">
                        <td className="table-cell text-text-primary">{c.name}</td>
                        <td className="table-cell text-right font-mono">{c.value.toFixed(1)}</td>
                        <td className="table-cell text-right">
                          <span className="font-mono">{c.value.toFixed(1)}</span>
                          <div className="score-bar mt-1 w-16 inline-block ml-2">
                            <div className="score-bar-fill bg-accent-blue" style={{ width: `${c.value}%` }} />
                          </div>
                        </td>
                        <td className="table-cell text-right text-text-muted">{c.weight}%</td>
                      </tr>
                    ))}
                    <tr className="border-t border-bg-border font-semibold">
                      <td className="table-cell text-text-primary">Quality Score</td>
                      <td className="table-cell text-right font-mono text-accent-blue" colSpan={3}>
                        {selectedScore.quality.toFixed(1)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* Full universe table */}
      <ScoreTable scores={scores} onSelect={setSelected} selectedTicker={selected} />
    </div>
  )
}
