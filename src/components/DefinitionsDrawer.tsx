import React from 'react'
import { X } from 'lucide-react'

interface Props { onClose: () => void }

const SECTIONS = [
  {
    title: 'Quality Score (0–100)',
    color: '#1e88e5',
    items: [
      { label: 'ROIC Level (25%)', formula: 'median(ROIC) over last N periods; normalized to 0–100 where 20% ROIC ≈ 85' },
      { label: 'ROIC Stability (15%)', formula: '100 – f(stddev + downside_dev of ROIC)' },
      { label: 'FCF Margin Level (15%)', formula: 'median(FCF/Revenue); if FCF missing, falls back to raw FCF trends' },
      { label: 'FCF Consistency (10%)', formula: '(# periods with positive FCF) / N × 100' },
      { label: 'Margin Level (10%)', formula: 'avg of scaled gross_margin and operating_margin medians' },
      { label: 'Margin Stability (10%)', formula: '100 – f(avg stddev of gross and op margins)' },
      { label: 'Balance Sheet (10%)', formula: 'combo of NetDebt/EBITDA (lower = better) + InterestCoverage (higher = better)' },
      { label: 'Capital Discipline (5%)', formula: 'SBC as % of revenue + shares outstanding CAGR trend' },
    ],
  },
  {
    title: 'Growth Score (0–100)',
    color: '#00e676',
    items: [
      { label: 'Revenue CAGR (50%)', formula: '(last_value / first_value)^(1/n) – 1; uses up to 5 years or all available' },
      { label: 'Earnings CAGR (50%)', formula: 'EPS CAGR preferred; fallback: EBITDA CAGR, then FCF CAGR' },
      { label: 'Rule of X', formula: 'Revenue growth % + FCF margin % (informational; shown in tooltip)' },
    ],
  },
  {
    title: 'Defensive Score (0–100)',
    color: '#00bcd4',
    items: [
      { label: 'Beta Score (30%)', formula: '100 – (beta / 2) × 70; uses volatility if beta missing' },
      { label: 'Leverage Score (25%)', formula: '100 – (NetDebt/EBITDA / 4) × 60' },
      { label: 'FCF Consistency (25%)', formula: '% of periods with positive FCF' },
      { label: 'Margin Stability (20%)', formula: '100 – f(stddev of operating margin)' },
    ],
  },
  {
    title: 'Fragility Score (0–100, higher = more fragile)',
    color: '#ef5350',
    items: [
      { label: 'Leverage Risk (35%)', formula: '(NetDebt/EBITDA / 5) × 80' },
      { label: 'FCF Volatility (25%)', formula: 'f(stddev of FCF margin) or coefficient of variation of raw FCF' },
      { label: 'Negative FCF Freq (20%)', formula: '(# periods FCF ≤ 0) / N × 100' },
      { label: 'Margin Drawdown (20%)', formula: 'max peak-to-trough drop in operating margin × 100' },
    ],
  },
  {
    title: 'Moat Trajectory (0–100)',
    color: '#ffb300',
    items: [
      { label: 'ROIC Trend (35%)', formula: 'Theil–Sen robust slope of winsorized ROIC; scaled: +0.02/period ≈ 80' },
      { label: 'ROIC Spread (25%)', formula: '50 + (ROIC_latest – WACC) / 0.15 × 40; WACC default 9%' },
      { label: 'Persistence (25%)', formula: '(# periods ROIC > WACC) / N × 100' },
      { label: 'Reinforcement (15%)', formula: 'OLS slope of operating margin + FCF margin (average)' },
    ],
  },
  {
    title: 'Moat Classification',
    color: '#9c27b0',
    items: [
      { label: 'Strengthening', formula: 'ROIC > WACC AND slope > +0.005 AND persistence > 60%' },
      { label: 'Stable', formula: 'ROIC > WACC AND slope not declining AND persistence ≥ 50%' },
      { label: 'Turnaround', formula: 'ROIC < WACC BUT slope improving (> +0.005)' },
      { label: 'Eroding', formula: 'All other cases (declining or below WACC with no improvement)' },
    ],
  },
  {
    title: 'Normalization Methodology',
    color: '#546e7a',
    items: [
      { label: 'Cross-sectional ranking', formula: 'Each factor score is percentile-ranked across the uploaded universe (0–100)' },
      { label: 'Fragility inversion', formula: 'Fragility score is inverted (100 – rank) before composite weighting' },
      { label: 'Composite', formula: 'Σ(factor_rank × weight) / Σ(weights)' },
      { label: 'Winsorization', formula: 'Input metrics winsorized at 5/95 percentiles to reduce outlier sensitivity' },
    ],
  },
]

export function DefinitionsDrawer({ onClose }: Props) {
  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative bg-bg-secondary border-l border-bg-border w-96 flex flex-col shadow-2xl">
        <div className="flex items-center justify-between px-4 py-3 border-b border-bg-border flex-shrink-0">
          <h2 className="font-semibold text-text-primary">Factor Definitions</h2>
          <button onClick={onClose} className="text-text-muted hover:text-text-primary"><X size={18} /></button>
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-6">
          {SECTIONS.map(section => (
            <section key={section.title}>
              <h3 className="text-sm font-semibold mb-3" style={{ color: section.color }}>
                {section.title}
              </h3>
              <div className="space-y-3">
                {section.items.map(item => (
                  <div key={item.label} className="bg-bg-card rounded p-3">
                    <div className="text-xs font-semibold text-text-primary mb-1">{item.label}</div>
                    <div className="text-xs text-text-muted font-mono leading-relaxed">{item.formula}</div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  )
}
