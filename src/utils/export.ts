import type { TickerScore, MoatBucket } from '@/types'

// ============================================================
// CSV Export
// ============================================================

export function exportCSV(scores: TickerScore[], filename = 'scores.csv'): void {
  const headers = [
    'Ticker', 'Composite', 'Quality', 'Growth', 'Defensive', 'Fragility', 'Moat',
    'MoatBucket', 'ROIC', 'FCFMargin', 'RevenueCagr', 'NetDebtEBITDA',
    'Sector', 'Industry', 'MarketCap', 'PortfolioWeight', 'DataPoints',
  ]

  const rows = scores.map(s => [
    s.ticker,
    s.composite.toFixed(2),
    s.quality.toFixed(2),
    s.growth.toFixed(2),
    s.defensive.toFixed(2),
    s.fragility.toFixed(2),
    s.moat.toFixed(2),
    s.moatBucket,
    s.lastROIC !== undefined ? (s.lastROIC * 100).toFixed(2) : '',
    s.lastFCFMargin !== undefined ? (s.lastFCFMargin * 100).toFixed(2) : '',
    s.revenueCagr3y !== undefined ? (s.revenueCagr3y * 100).toFixed(2) : '',
    s.lastNetDebtEBITDA !== undefined ? s.lastNetDebtEBITDA.toFixed(2) : '',
    s.sector ?? '',
    s.industry ?? '',
    s.marketCap ?? '',
    s.portfolioWeight ?? '',
    s.dataPoints,
  ])

  const csv = [headers, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n')
  downloadText(csv, filename, 'text/csv')
}

// ============================================================
// Tear Sheet (printable HTML)
// ============================================================

const MOAT_COLORS: Record<MoatBucket, string> = {
  'Strengthening': '#00e676',
  'Stable': '#1e88e5',
  'Eroding': '#ef5350',
  'Turnaround': '#ffb300',
  'Insufficient Data': '#546e7a',
}

export function printTearSheet(score: TickerScore): void {
  const moatColor = MOAT_COLORS[score.moatBucket]

  const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8"/>
<title>Tear Sheet – ${score.ticker}</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: 'Inter', system-ui, sans-serif; background: #fff; color: #111; padding: 32px; }
  h1 { font-size: 28px; font-weight: 700; }
  h2 { font-size: 14px; font-weight: 600; text-transform: uppercase; letter-spacing: .08em; color: #666; margin: 24px 0 8px; }
  .subtitle { color: #666; font-size: 14px; margin-top: 4px; }
  .badge { display: inline-block; padding: 4px 12px; border-radius: 100px; font-size: 13px; font-weight: 600; color: #fff; }
  .grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 12px; }
  .card { border: 1px solid #e5e7eb; border-radius: 8px; padding: 12px; }
  .score { font-size: 28px; font-weight: 700; font-family: monospace; }
  .label { font-size: 11px; color: #9ca3af; text-transform: uppercase; }
  .bar-bg { height: 6px; background: #f3f4f6; border-radius: 3px; margin-top: 6px; overflow: hidden; }
  .bar-fill { height: 100%; border-radius: 3px; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  td, th { padding: 8px 12px; border-bottom: 1px solid #f3f4f6; text-align: left; }
  th { color: #9ca3af; font-weight: 500; font-size: 11px; text-transform: uppercase; }
  .mono { font-family: monospace; }
  @media print { body { padding: 16px; } @page { margin: 1cm; } }
</style>
</head>
<body>
<div style="display:flex;align-items:flex-start;justify-content:space-between;border-bottom:2px solid #111;padding-bottom:16px;margin-bottom:24px;">
  <div>
    <h1>${score.ticker}</h1>
    <p class="subtitle">${score.sector ?? ''} ${score.industry ? '· ' + score.industry : ''}</p>
    <p class="subtitle" style="margin-top:4px;font-size:12px;color:#aaa;">Generated ${new Date().toLocaleDateString()} · Moat Trajectory Quality</p>
  </div>
  <div>
    <span class="badge" style="background:${moatColor}">${score.moatBucket}</span>
    <div style="text-align:right;margin-top:8px;font-size:12px;color:#666;">${score.dataPoints} periods analyzed</div>
  </div>
</div>

<h2>Factor Scores</h2>
<div class="grid">
${[
  { label: 'Composite', value: score.composite, color: '#7c3aed' },
  { label: 'Quality', value: score.quality, color: '#1e88e5' },
  { label: 'Growth', value: score.growth, color: '#16a34a' },
  { label: 'Defensive', value: score.defensive, color: '#0891b2' },
  { label: 'Moat', value: score.moat, color: '#d97706' },
].map(f => `
  <div class="card">
    <div class="label">${f.label}</div>
    <div class="score" style="color:${f.color}">${f.value.toFixed(1)}</div>
    <div class="bar-bg"><div class="bar-fill" style="width:${f.value}%;background:${f.color}"></div></div>
  </div>`).join('')}
</div>

<h2>Moat Components</h2>
<table>
<thead><tr><th>Component</th><th>Score</th></tr></thead>
<tbody>
${[
  ['ROIC Trend', score.moatComponents.roicTrend],
  ['ROIC Spread', score.moatComponents.roicSpread],
  ['Persistence', score.moatComponents.persistence],
  ['Reinforcement', score.moatComponents.reinforcement],
].map(([k, v]) => `<tr><td>${k}</td><td class="mono">${(v as number).toFixed(1)}</td></tr>`).join('')}
</tbody>
</table>

<h2>Key Metrics</h2>
<table>
<thead><tr><th>Metric</th><th>Value</th></tr></thead>
<tbody>
${[
  ['ROIC (latest)', score.lastROIC !== undefined ? `${(score.lastROIC * 100).toFixed(1)}%` : '—'],
  ['FCF Margin (latest)', score.lastFCFMargin !== undefined ? `${(score.lastFCFMargin * 100).toFixed(1)}%` : '—'],
  ['Revenue CAGR', score.revenueCagr3y !== undefined ? `${(score.revenueCagr3y * 100).toFixed(1)}%` : '—'],
  ['Net Debt / EBITDA', score.lastNetDebtEBITDA !== undefined ? `${score.lastNetDebtEBITDA.toFixed(1)}x` : '—'],
  ['Fragility Score', score.fragility.toFixed(1)],
].map(([k, v]) => `<tr><td>${k}</td><td class="mono">${v}</td></tr>`).join('')}
</tbody>
</table>

${score.issues.length > 0 ? `
<h2>Data Notes</h2>
<ul style="font-size:13px;color:#666;padding-left:20px;">
${score.issues.map(i => `<li>${i}</li>`).join('')}
</ul>` : ''}
</body>
</html>`

  const win = window.open('', '_blank')
  if (win) {
    win.document.write(html)
    win.document.close()
    setTimeout(() => win.print(), 500)
  }
}

// ============================================================
// Helpers
// ============================================================

function downloadText(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

/** Export chart canvas as PNG */
export function exportChartPNG(containerSelector: string, filename = 'chart.png'): void {
  const container = document.querySelector(containerSelector)
  const canvas = container?.querySelector('canvas')
  if (!canvas) {
    // Try SVG
    const svg = container?.querySelector('svg')
    if (!svg) { alert('No chart found to export'); return }
    const svgData = new XMLSerializer().serializeToString(svg)
    const blob = new Blob([svgData], { type: 'image/svg+xml' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename.replace('.png', '.svg')
    a.click()
    URL.revokeObjectURL(url)
    return
  }
  canvas.toBlob(blob => {
    if (!blob) return
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.click()
    URL.revokeObjectURL(url)
  })
}
