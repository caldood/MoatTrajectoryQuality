// ============================================================
// Core domain types
// ============================================================

export interface RawRow {
  [key: string]: string | number | null | undefined
}

/** A single period of fundamental data for one ticker */
export interface FundamentalRow {
  ticker: string
  date: string          // ISO YYYY-MM-DD or YYYY-Q# string
  periodType?: 'Annual' | 'Quarterly'
  // Income Statement
  revenue?: number
  ebitda?: number
  ebit?: number
  netIncome?: number
  eps?: number
  grossMargin?: number  // 0-1
  operatingMargin?: number  // 0-1
  // Cash Flow
  fcf?: number
  capex?: number
  sbc?: number
  // Balance Sheet
  debt?: number
  netDebt?: number
  netDebtToEBITDA?: number
  interestCoverage?: number
  sharesOut?: number
  // Risk
  beta?: number
  volatility?: number
  // Classifications
  sector?: string
  industry?: string
  marketCap?: number
  portfolioWeight?: number
  // Derived
  roic?: number         // 0-1
  fcfMargin?: number    // 0-1
  // Any custom columns
  [key: string]: string | number | undefined
}

/** Column mapping: canonical field -> detected column name */
export interface ColumnMapping {
  ticker: string
  date: string
  periodType?: string
  revenue?: string
  ebitda?: string
  ebit?: string
  netIncome?: string
  eps?: string
  fcf?: string
  roic?: string
  grossMargin?: string
  operatingMargin?: string
  debt?: string
  netDebt?: string
  netDebtToEBITDA?: string
  interestCoverage?: string
  capex?: string
  sbc?: string
  sharesOut?: string
  beta?: string
  volatility?: string
  sector?: string
  industry?: string
  marketCap?: string
  portfolioWeight?: string
  [key: string]: string | undefined
}

export interface UnitSettings {
  roicAs100: boolean   // true = values are 0-100, false = 0-1
  marginsAs100: boolean
  betaRaw: boolean
}

// ============================================================
// Scoring output
// ============================================================

export interface QualityComponents {
  roicLevel: number
  roicStability: number
  fcfMarginLevel: number
  fcfConsistency: number
  marginLevel: number
  marginStability: number
  balanceSheetHealth: number
  capitalDiscipline: number
}

export interface GrowthComponents {
  revenueCagr: number
  earningsCagr: number
  ruleOfX?: number
}

export interface DefensiveComponents {
  betaScore: number
  leverageScore: number
  fcfConsistency: number
  marginStability: number
}

export interface FragilityComponents {
  leverageRisk: number
  fcfVolatility: number
  negativeFcfFreq: number
  marginDrawdown: number
}

export interface MoatComponents {
  roicTrend: number
  roicSpread: number
  persistence: number
  reinforcement: number
}

export type MoatBucket = 'Strengthening' | 'Stable' | 'Eroding' | 'Turnaround' | 'Insufficient Data'

export interface TickerScore {
  ticker: string
  quality: number         // 0-100
  growth: number          // 0-100
  defensive: number       // 0-100
  fragility: number       // 0-100
  moat: number            // 0-100
  moatBucket: MoatBucket
  composite: number       // weighted
  qualityComponents: QualityComponents
  growthComponents: GrowthComponents
  defensiveComponents: DefensiveComponents
  fragilityComponents: FragilityComponents
  moatComponents: MoatComponents
  dataPoints: number
  issues: string[]
  // Raw input metrics for table display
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

// ============================================================
// Weights & presets
// ============================================================

export interface ScoreWeights {
  quality: number
  growth: number
  defensive: number
  fragility: number   // negative contribution
  moat: number
}

export const DEFAULT_WEIGHTS: ScoreWeights = {
  quality: 30,
  growth: 20,
  defensive: 15,
  fragility: 15,
  moat: 20,
}

export const WEIGHT_PRESETS: Record<string, ScoreWeights> = {
  'Quality First': { quality: 40, growth: 15, defensive: 15, fragility: 15, moat: 15 },
  'GARP': { quality: 25, growth: 35, defensive: 10, fragility: 10, moat: 20 },
  'Defensive Compounders': { quality: 30, growth: 10, defensive: 30, fragility: 20, moat: 10 },
  'Moat Hunters': { quality: 20, growth: 15, defensive: 10, fragility: 10, moat: 45 },
  'Custom': { quality: 30, growth: 20, defensive: 15, fragility: 15, moat: 20 },
}

// ============================================================
// Validation
// ============================================================

export interface ValidationResult {
  coverageByTicker: Record<string, number>      // % fields present
  missingnessMatrix: Record<string, Record<string, boolean>> // ticker -> field -> missing
  duplicateDates: Array<{ ticker: string; date: string }>
  unitSuggestions: { roic: 'percent' | 'decimal'; margins: 'percent' | 'decimal' }
  winsorInfo: { lower: number; upper: number; clippedCount: number }
  issues: string[]
}

// ============================================================
// Session (persist / export)
// ============================================================

export interface Session {
  id: string
  name: string
  createdAt: string
  updatedAt: string
  rawData: FundamentalRow[]
  columnMapping: ColumnMapping
  unitSettings: UnitSettings
  weights: ScoreWeights
  waccDefault: number
  savedScreens: SavedScreen[]
}

export interface SavedScreen {
  id: string
  name: string
  filters: ScreenFilter[]
  createdAt: string
}

export interface ScreenFilter {
  field: keyof TickerScore | string
  op: 'gt' | 'lt' | 'gte' | 'lte' | 'eq' | 'contains'
  value: number | string
}

// ============================================================
// Chart helpers
// ============================================================

export interface TimeSeriesPoint {
  date: string
  value: number | null
}

export interface ScatterPoint {
  ticker: string
  x: number   // growth
  y: number   // quality
  moat: number
  moatBucket: MoatBucket
  size: number
  sector?: string
  portfolioWeight?: number
}
