import type {
  FundamentalRow, TickerScore, ScoreWeights,
  QualityComponents, GrowthComponents, DefensiveComponents,
  FragilityComponents, MoatComponents, MoatBucket,
} from '@/types'
import {
  mean, median, stddev, cagr, clamp, winsorize,
  crossSectionalRank, theilSenSlope, olsSlope, downsideDev,
} from './math'

// ============================================================
// Per-ticker factor computations
// ============================================================

interface RawScores {
  ticker: string
  quality: QualityComponents
  growth: GrowthComponents
  defensive: DefensiveComponents
  fragility: FragilityComponents
  moat: MoatComponents
  moatBucket: MoatBucket
  issues: string[]
  dataPoints: number
  // Raw display metrics
  lastRevenue?: number
  lastROIC?: number
  lastFCFMargin?: number
  lastNetDebtEBITDA?: number
  revenueCagr3y?: number
  sector?: string
  industry?: string
  marketCap?: number
  portfolioWeight?: number
}

/** Extract a numeric series (non-null, sorted by date) */
function series(rows: FundamentalRow[], field: keyof FundamentalRow): number[] {
  return rows
    .map(r => r[field] as number | undefined)
    .filter((v): v is number => typeof v === 'number' && isFinite(v))
}

/** CAGR from oldest to newest value over the available period count */
function seriesCagr(vals: number[], n?: number): number {
  if (vals.length < 2) return NaN
  const effectiveN = n ?? vals.length - 1
  return cagr(vals[0], vals[vals.length - 1], effectiveN)
}

// ============================================================
// 1. Quality
// ============================================================

function computeQuality(rows: FundamentalRow[], issues: string[]): QualityComponents {
  const roicSeries = series(rows, 'roic')
  const fcfSeries = series(rows, 'fcf')
  const revenueSeries = series(rows, 'revenue')
  const gmSeries = series(rows, 'grossMargin')
  const omSeries = series(rows, 'operatingMargin')
  const ndSeries = series(rows, 'netDebtToEBITDA')
  const icSeries = series(rows, 'interestCoverage')
  const sbcSeries = series(rows, 'sbc')
  const sharesSeries = series(rows, 'sharesOut')
  const fcfMarginSeries = series(rows, 'fcfMargin')

  // ROIC level: median ROIC, scaled (10% = 50, 25%+ = 90+)
  let roicLevel = 50
  if (roicSeries.length > 0) {
    const med = median(roicSeries)
    roicLevel = clamp((med / 0.20) * 70 + 15, 0, 100)
  } else {
    issues.push('No ROIC data for quality score')
  }

  // ROIC stability: lower std/downside = better
  let roicStability = 50
  if (roicSeries.length >= 2) {
    const sd = stddev(roicSeries)
    const dd = downsideDev(roicSeries.map(r => r - 0.09))
    const instability = (sd + dd) / 2
    roicStability = clamp(100 - (instability / 0.10) * 50, 0, 100)
  }

  // FCF margin level
  let fcfMarginLevel = 50
  const effectiveFcfMargins = fcfMarginSeries.length > 0
    ? fcfMarginSeries
    : (revenueSeries.length > 0 && fcfSeries.length > 0
      ? fcfSeries.map((f, i) => revenueSeries[i] ? f / revenueSeries[i] : NaN).filter(isFinite)
      : [])

  if (effectiveFcfMargins.length > 0) {
    const med = median(effectiveFcfMargins)
    fcfMarginLevel = clamp((med / 0.15) * 60 + 20, 0, 100)
  } else {
    issues.push('Cannot compute FCF margin – missing FCF or Revenue')
  }

  // FCF consistency: % of periods with positive FCF
  let fcfConsistency = 50
  if (fcfSeries.length > 0) {
    fcfConsistency = (fcfSeries.filter(v => v > 0).length / fcfSeries.length) * 100
  }

  // Margin level: avg of gross margin and op margin medians
  let marginLevel = 50
  const marginInputs: number[] = []
  if (gmSeries.length > 0) marginInputs.push(clamp((median(gmSeries) / 0.50) * 60 + 10, 0, 100))
  if (omSeries.length > 0) marginInputs.push(clamp((median(omSeries) / 0.25) * 60 + 10, 0, 100))
  if (marginInputs.length > 0) marginLevel = mean(marginInputs)

  // Margin stability
  let marginStability = 50
  const marginStdInputs: number[] = []
  if (gmSeries.length >= 2) marginStdInputs.push(stddev(gmSeries))
  if (omSeries.length >= 2) marginStdInputs.push(stddev(omSeries))
  if (marginStdInputs.length > 0) {
    const avgStd = mean(marginStdInputs)
    marginStability = clamp(100 - (avgStd / 0.10) * 60, 0, 100)
  }

  // Balance sheet health
  let balanceSheetHealth = 60
  const bsInputs: number[] = []
  if (ndSeries.length > 0) {
    const latestNDE = ndSeries[ndSeries.length - 1]
    bsInputs.push(clamp(100 - (latestNDE / 4) * 60, 0, 100))
  }
  if (icSeries.length > 0) {
    const latestIC = icSeries[icSeries.length - 1]
    bsInputs.push(clamp((latestIC / 10) * 60 + 20, 0, 100))
  }
  if (bsInputs.length > 0) balanceSheetHealth = mean(bsInputs)

  // Capital discipline: SBC% of revenue + share count trend
  let capitalDiscipline = 60
  const discInputs: number[] = []
  if (sbcSeries.length > 0 && revenueSeries.length > 0) {
    const sbc = sbcSeries[sbcSeries.length - 1]
    const rev = revenueSeries[revenueSeries.length - 1]
    if (rev > 0) {
      const sbcPct = sbc / rev
      discInputs.push(clamp(100 - (sbcPct / 0.05) * 40, 0, 100))
    }
  }
  if (sharesSeries.length >= 2) {
    const sharesGrowth = seriesCagr(sharesSeries)
    discInputs.push(clamp(100 - (sharesGrowth / 0.03) * 30, 0, 100))
  }
  if (discInputs.length > 0) capitalDiscipline = mean(discInputs)

  return {
    roicLevel,
    roicStability,
    fcfMarginLevel,
    fcfConsistency,
    marginLevel,
    marginStability,
    balanceSheetHealth,
    capitalDiscipline,
  }
}

// ============================================================
// 2. Growth
// ============================================================

function computeGrowth(rows: FundamentalRow[], issues: string[]): GrowthComponents {
  const revSeries = series(rows, 'revenue')
  const epsSeries = series(rows, 'eps')
  const ebitdaSeries = series(rows, 'ebitda')
  const fcfSeries = series(rows, 'fcf')
  const fcfMarginSeries = series(rows, 'fcfMargin')

  // Revenue CAGR (prefer 3y, then all available)
  let revenueCagr = NaN
  if (revSeries.length >= 2) {
    const n = Math.min(revSeries.length - 1, 5)
    const sliced = revSeries.slice(-(n + 1))
    revenueCagr = seriesCagr(sliced, n)
  }

  // Earnings CAGR: EPS preferred, then EBITDA, then FCF
  let earningsCagr = NaN
  if (epsSeries.length >= 2 && epsSeries[0] > 0) {
    earningsCagr = seriesCagr(epsSeries.slice(-Math.min(epsSeries.length, 6)))
  } else if (ebitdaSeries.length >= 2 && ebitdaSeries[0] > 0) {
    earningsCagr = seriesCagr(ebitdaSeries.slice(-Math.min(ebitdaSeries.length, 6)))
  } else if (fcfSeries.length >= 2 && fcfSeries[0] > 0) {
    earningsCagr = seriesCagr(fcfSeries.slice(-Math.min(fcfSeries.length, 6)))
  } else {
    issues.push('Limited earnings series – Growth score uses revenue only')
  }

  // Rule of X: Revenue growth % + FCF margin %
  let ruleOfX: number | undefined
  const latestFcfMargin = fcfMarginSeries.length > 0
    ? fcfMarginSeries[fcfMarginSeries.length - 1]
    : undefined
  if (isFinite(revenueCagr) && latestFcfMargin !== undefined) {
    ruleOfX = revenueCagr * 100 + latestFcfMargin * 100  // e.g., 20 + 15 = 35
  }

  return { revenueCagr, earningsCagr, ruleOfX }
}

// ============================================================
// 3. Defensive
// ============================================================

function computeDefensive(rows: FundamentalRow[], issues: string[]): DefensiveComponents {
  const betaSeries = series(rows, 'beta')
  const volSeries = series(rows, 'volatility')
  const ndSeries = series(rows, 'netDebtToEBITDA')
  const fcfSeries = series(rows, 'fcf')
  const omSeries = series(rows, 'operatingMargin')

  // Beta: lower = more defensive
  let betaScore = 60
  if (betaSeries.length > 0) {
    const latestBeta = betaSeries[betaSeries.length - 1]
    betaScore = clamp(100 - (latestBeta / 2) * 70, 0, 100)
  } else if (volSeries.length > 0) {
    const latestVol = volSeries[volSeries.length - 1]
    betaScore = clamp(100 - (latestVol / 0.4) * 70, 0, 100)
  } else {
    issues.push('No Beta/Volatility – Defensive score partially estimated')
  }

  // Leverage: lower = more defensive
  let leverageScore = 60
  if (ndSeries.length > 0) {
    const nd = ndSeries[ndSeries.length - 1]
    leverageScore = clamp(100 - (nd / 4) * 60, 0, 100)
  }

  // FCF consistency
  let fcfConsistency = 60
  if (fcfSeries.length > 0) {
    fcfConsistency = (fcfSeries.filter(v => v > 0).length / fcfSeries.length) * 100
  }

  // Margin stability (lower vol = more defensive)
  let marginStability = 60
  if (omSeries.length >= 2) {
    const sd = stddev(omSeries)
    marginStability = clamp(100 - (sd / 0.10) * 60, 0, 100)
  }

  return { betaScore, leverageScore, fcfConsistency, marginStability }
}

// ============================================================
// 4. Fragility
// ============================================================

function computeFragility(rows: FundamentalRow[], issues: string[]): FragilityComponents {
  const ndSeries = series(rows, 'netDebtToEBITDA')
  const fcfSeries = series(rows, 'fcf')
  const fcfMarginSeries = series(rows, 'fcfMargin')
  const omSeries = series(rows, 'operatingMargin')

  // Leverage risk
  let leverageRisk = 30
  if (ndSeries.length > 0) {
    const nd = ndSeries[ndSeries.length - 1]
    leverageRisk = clamp((nd / 5) * 80, 0, 100)
  }

  // FCF volatility
  let fcfVolatility = 30
  if (fcfMarginSeries.length >= 2) {
    const sd = stddev(fcfMarginSeries)
    fcfVolatility = clamp((sd / 0.15) * 80, 0, 100)
  } else if (fcfSeries.length >= 2) {
    const sd = stddev(fcfSeries)
    const m = Math.abs(mean(fcfSeries))
    if (m > 0) fcfVolatility = clamp((sd / m) * 40, 0, 100)
  }

  // Negative FCF frequency
  let negativeFcfFreq = 0
  if (fcfSeries.length > 0) {
    negativeFcfFreq = (fcfSeries.filter(v => v <= 0).length / fcfSeries.length) * 100
  }

  // Margin drawdown: max drop in operating margin
  let marginDrawdown = 0
  if (omSeries.length >= 2) {
    let peak = omSeries[0]
    let maxDD = 0
    for (const v of omSeries) {
      if (v > peak) peak = v
      const dd = (peak - v) / Math.abs(peak)
      if (dd > maxDD) maxDD = dd
    }
    marginDrawdown = clamp(maxDD * 100, 0, 100)
  }

  if (fcfSeries.length === 0 && ndSeries.length === 0) {
    issues.push('No FCF or Debt data – Fragility score is estimated')
  }

  return { leverageRisk, fcfVolatility, negativeFcfFreq, marginDrawdown }
}

// ============================================================
// 5. Moat Trajectory
// ============================================================

function computeMoat(
  rows: FundamentalRow[],
  waccDefault: number,
  issues: string[]
): { components: MoatComponents; bucket: MoatBucket } {
  const roicSeries = series(rows, 'roic')
  const omSeries = series(rows, 'operatingMargin')
  const fcfMarginSeries = series(rows, 'fcfMargin')
  const wacc = waccDefault

  if (roicSeries.length < 2) {
    issues.push('Insufficient ROIC data for Moat Trajectory – need 2+ periods')
    return {
      components: { roicTrend: 50, roicSpread: 50, persistence: 50, reinforcement: 50 },
      bucket: 'Insufficient Data',
    }
  }

  // Robust slope (Theil-Sen on winsorized ROIC)
  const winsorizedROIC = winsorize(roicSeries)
  const xs = winsorizedROIC.map((_, i) => i)
  const [slope] = theilSenSlope(xs, winsorizedROIC)

  // Normalize slope to 0-100: slope of +0.02/period = 80, -0.02 = 20
  const roicTrend = clamp(50 + (slope / 0.02) * 30, 0, 100)

  // ROIC spread vs WACC
  const latestROIC = roicSeries[roicSeries.length - 1]
  const spread = latestROIC - wacc
  const roicSpread = clamp(50 + (spread / 0.15) * 40, 0, 100)

  // Persistence: % periods ROIC > WACC
  const persistence = (roicSeries.filter(r => r > wacc).length / roicSeries.length) * 100

  // Reinforcement: op margin trend + FCF margin trend
  const reinforcementParts: number[] = []
  if (omSeries.length >= 2) {
    const omSlope = olsSlope(omSeries)
    reinforcementParts.push(clamp(50 + (omSlope / 0.02) * 30, 0, 100))
  }
  if (fcfMarginSeries.length >= 2) {
    const fcfSlope = olsSlope(fcfMarginSeries)
    reinforcementParts.push(clamp(50 + (fcfSlope / 0.02) * 30, 0, 100))
  }
  const reinforcement = reinforcementParts.length > 0 ? mean(reinforcementParts) : 50

  // Classify moat bucket
  const bucket = classifyMoatBucket(roicTrend, roicSpread, persistence, slope, latestROIC, wacc)

  return {
    components: { roicTrend, roicSpread, persistence, reinforcement },
    bucket,
  }
}

function classifyMoatBucket(
  trend: number,
  spread: number,
  persistence: number,
  rawSlope: number,
  latestROIC: number,
  wacc: number
): MoatBucket {
  const aboveWacc = latestROIC > wacc
  const improving = rawSlope > 0.005
  const declining = rawSlope < -0.005
  const wasBelow = persistence < 40

  if (!aboveWacc && improving) return 'Turnaround'
  if (aboveWacc && improving && persistence > 60) return 'Strengthening'
  if (aboveWacc && !declining && persistence >= 50) return 'Stable'
  return 'Eroding'
}

// ============================================================
// Compute raw scores for one ticker
// ============================================================

export function computeTickerRawScores(
  ticker: string,
  rows: FundamentalRow[],
  waccDefault: number
): RawScores {
  // Sort by date asc
  const sorted = [...rows].sort((a, b) => a.date.localeCompare(b.date))
  const issues: string[] = []

  const quality = computeQuality(sorted, issues)
  const growth = computeGrowth(sorted, issues)
  const defensive = computeDefensive(sorted, issues)
  const fragility = computeFragility(sorted, issues)
  const { components: moat, bucket: moatBucket } = computeMoat(sorted, waccDefault, issues)

  const revSeries = series(sorted, 'revenue')
  const roicSeries = series(sorted, 'roic')
  const fcfMarginSeries = series(sorted, 'fcfMargin')
  const ndSeries = series(sorted, 'netDebtToEBITDA')

  return {
    ticker,
    quality,
    growth,
    defensive,
    fragility,
    moat,
    moatBucket,
    issues,
    dataPoints: sorted.length,
    lastRevenue: revSeries.length > 0 ? revSeries[revSeries.length - 1] : undefined,
    lastROIC: roicSeries.length > 0 ? roicSeries[roicSeries.length - 1] : undefined,
    lastFCFMargin: fcfMarginSeries.length > 0 ? fcfMarginSeries[fcfMarginSeries.length - 1] : undefined,
    lastNetDebtEBITDA: ndSeries.length > 0 ? ndSeries[ndSeries.length - 1] : undefined,
    revenueCagr3y: isFinite(growth.revenueCagr) ? growth.revenueCagr : undefined,
    sector: sorted.find(r => r.sector)?.sector,
    industry: sorted.find(r => r.industry)?.industry,
    marketCap: sorted.find(r => r.marketCap)?.marketCap,
    portfolioWeight: sorted.find(r => r.portfolioWeight)?.portfolioWeight,
  }
}

// ============================================================
// Cross-sectional normalization + final scores
// ============================================================

/** Weight component scores within a factor */
function weightedAvg(parts: number[], weights: number[]): number {
  const total = weights.reduce((s, w) => s + w, 0)
  if (total === 0) return 50
  return parts.reduce((s, p, i) => s + p * weights[i], 0) / total
}

function rawQualityScore(c: QualityComponents): number {
  return weightedAvg(
    [c.roicLevel, c.roicStability, c.fcfMarginLevel, c.fcfConsistency, c.marginLevel, c.marginStability, c.balanceSheetHealth, c.capitalDiscipline],
    [25, 15, 15, 10, 10, 10, 10, 5]
  )
}

function rawGrowthScore(c: GrowthComponents): number {
  const parts: number[] = []
  const weights: number[] = []

  if (isFinite(c.revenueCagr)) {
    parts.push(clamp(50 + (c.revenueCagr / 0.15) * 40, 0, 100))
    weights.push(0.5)
  }
  if (isFinite(c.earningsCagr)) {
    parts.push(clamp(50 + (c.earningsCagr / 0.15) * 40, 0, 100))
    weights.push(0.5)
  }
  if (parts.length === 0) return 50

  return weightedAvg(parts, weights)
}

function rawDefensiveScore(c: DefensiveComponents): number {
  return weightedAvg(
    [c.betaScore, c.leverageScore, c.fcfConsistency, c.marginStability],
    [30, 25, 25, 20]
  )
}

function rawFragilityScore(c: FragilityComponents): number {
  return weightedAvg(
    [c.leverageRisk, c.fcfVolatility, c.negativeFcfFreq, c.marginDrawdown],
    [35, 25, 20, 20]
  )
}

function rawMoatScore(c: MoatComponents): number {
  return weightedAvg(
    [c.roicTrend, c.roicSpread, c.persistence, c.reinforcement],
    [35, 25, 25, 15]
  )
}

/** Compute cross-sectional percentile-ranked final scores for all tickers */
export function computeAllScores(
  groupedData: Map<string, FundamentalRow[]>,
  weights: ScoreWeights,
  waccDefault: number
): TickerScore[] {
  const tickers = [...groupedData.keys()]
  const rawList = tickers.map(t => computeTickerRawScores(t, groupedData.get(t)!, waccDefault))

  // Compute raw 0-100 per-ticker per-factor
  const qualityRaw = rawList.map(r => rawQualityScore(r.quality))
  const growthRaw = rawList.map(r => rawGrowthScore(r.growth))
  const defensiveRaw = rawList.map(r => rawDefensiveScore(r.defensive))
  const fragilityRaw = rawList.map(r => rawFragilityScore(r.fragility))
  const moatRaw = rawList.map(r => rawMoatScore(r.moat))

  // Cross-sectional percentile ranks (0-100)
  const qualityRanked = crossSectionalRank(qualityRaw)
  const growthRanked = crossSectionalRank(growthRaw)
  const defensiveRanked = crossSectionalRank(defensiveRaw)
  const fragilityRanked = crossSectionalRank(fragilityRaw)
  const moatRanked = crossSectionalRank(moatRaw)

  const totalWeight = weights.quality + weights.growth + weights.defensive + weights.fragility + weights.moat

  return rawList.map((r, i) => {
    const q = qualityRanked[i]
    const g = growthRanked[i]
    const d = defensiveRanked[i]
    const f = 100 - fragilityRanked[i]  // inverted: lower fragility = better
    const m = moatRanked[i]

    const composite = totalWeight > 0
      ? (q * weights.quality + g * weights.growth + d * weights.defensive + f * weights.fragility + m * weights.moat) / totalWeight
      : 50

    return {
      ticker: r.ticker,
      quality: Math.round(q * 10) / 10,
      growth: Math.round(g * 10) / 10,
      defensive: Math.round(d * 10) / 10,
      fragility: Math.round(fragilityRanked[i] * 10) / 10,
      moat: Math.round(m * 10) / 10,
      moatBucket: r.moatBucket,
      composite: Math.round(composite * 10) / 10,
      qualityComponents: r.quality,
      growthComponents: r.growth,
      defensiveComponents: r.defensive,
      fragilityComponents: r.fragility,
      moatComponents: r.moat,
      dataPoints: r.dataPoints,
      issues: r.issues,
      lastRevenue: r.lastRevenue,
      lastROIC: r.lastROIC,
      lastFCFMargin: r.lastFCFMargin,
      lastNetDebtEBITDA: r.lastNetDebtEBITDA,
      revenueCagr3y: r.revenueCagr3y,
      sector: r.sector,
      industry: r.industry,
      marketCap: r.marketCap,
      portfolioWeight: r.portfolioWeight,
    }
  })
}
