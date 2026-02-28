import React, { useState, useCallback, useEffect } from 'react'
import { UploadPage } from '@/pages/UploadPage'
import { UniverseOverview } from '@/pages/UniverseOverview'
import { MoatTrajectoryLab } from '@/pages/MoatTrajectoryLab'
import { FactorDecomposition } from '@/pages/FactorDecomposition'
import { PortfolioView } from '@/pages/PortfolioView'
import { ScreeningPage } from '@/pages/ScreeningPage'
import { SettingsDrawer } from '@/components/SettingsDrawer'
import { DefinitionsDrawer } from '@/components/DefinitionsDrawer'
import { SessionBar } from '@/components/SessionBar'
import { computeAllScores } from '@/engine/scoring'
import { deduplicateRows, groupByTicker } from '@/engine/validator'
import { saveSession, listSessions } from '@/storage/db'
import type {
  FundamentalRow, TickerScore, ScoreWeights,
  Session, ColumnMapping, UnitSettings, SavedScreen,
} from '@/types'
import { DEFAULT_WEIGHTS } from '@/types'
import { generateId } from '@/storage/db'
import {
  BarChart2, TrendingUp, Layers, Briefcase,
  Filter, Upload, Settings, BookOpen, Menu, X,
} from 'lucide-react'

type Tab = 'upload' | 'overview' | 'moat' | 'factors' | 'portfolio' | 'screening'

const NAV_ITEMS: { id: Tab; label: string; icon: React.ReactNode }[] = [
  { id: 'upload', label: 'Upload', icon: <Upload size={16} /> },
  { id: 'overview', label: 'Universe', icon: <BarChart2 size={16} /> },
  { id: 'moat', label: 'Moat Lab', icon: <TrendingUp size={16} /> },
  { id: 'factors', label: 'Factors', icon: <Layers size={16} /> },
  { id: 'portfolio', label: 'Portfolio', icon: <Briefcase size={16} /> },
  { id: 'screening', label: 'Screening', icon: <Filter size={16} /> },
]

export default function App() {
  const [tab, setTab] = useState<Tab>('upload')
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [definitionsOpen, setDefinitionsOpen] = useState(false)

  // Data state
  const [rawData, setRawData] = useState<FundamentalRow[]>([])
  const [columnMapping, setColumnMapping] = useState<ColumnMapping>({ ticker: '', date: '' })
  const [unitSettings, setUnitSettings] = useState<UnitSettings>({ roicAs100: false, marginsAs100: false, betaRaw: true })
  const [weights, setWeights] = useState<ScoreWeights>(DEFAULT_WEIGHTS)
  const [waccDefault, setWaccDefault] = useState(0.09)
  const [scores, setScores] = useState<TickerScore[]>([])
  const [savedScreens, setSavedScreens] = useState<SavedScreen[]>([])
  const [sessionId] = useState(() => generateId())
  const [sessionName, setSessionName] = useState('New Session')
  const [recentSessions, setRecentSessions] = useState<Session[]>([])

  // Recompute scores when data or weights change
  useEffect(() => {
    if (rawData.length === 0) { setScores([]); return }
    const deduped = deduplicateRows(rawData)
    const grouped = groupByTicker(deduped)
    const computed = computeAllScores(grouped, weights, waccDefault)
    setScores(computed)
  }, [rawData, weights, waccDefault])

  // Autosave session
  useEffect(() => {
    if (rawData.length === 0) return
    const session: Session = {
      id: sessionId,
      name: sessionName,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      rawData,
      columnMapping,
      unitSettings,
      weights,
      waccDefault,
      savedScreens,
    }
    saveSession(session).catch(console.error)
  }, [rawData, weights, waccDefault, savedScreens, sessionId, sessionName, columnMapping, unitSettings])

  // Load recent sessions on mount
  useEffect(() => {
    listSessions().then(setRecentSessions).catch(console.error)
  }, [])

  const handleDataLoaded = useCallback((
    data: FundamentalRow[],
    mapping: ColumnMapping,
    units: UnitSettings,
  ) => {
    setRawData(data)
    setColumnMapping(mapping)
    setUnitSettings(units)
    setTab('overview')
  }, [])

  const handleLoadSession = useCallback((session: Session) => {
    setRawData(session.rawData)
    setColumnMapping(session.columnMapping)
    setUnitSettings(session.unitSettings)
    setWeights(session.weights)
    setWaccDefault(session.waccDefault)
    setSavedScreens(session.savedScreens || [])
    setTab('overview')
  }, [])

  const hasData = rawData.length > 0
  const hasPortfolio = hasData && rawData.some(r => r.portfolioWeight !== undefined && r.portfolioWeight > 0)

  return (
    <div className="flex h-screen bg-bg-primary overflow-hidden">
      {/* Sidebar */}
      <aside
        className={`flex-shrink-0 flex flex-col bg-bg-secondary border-r border-bg-border transition-all duration-200 ${
          sidebarOpen ? 'w-48' : 'w-12'
        }`}
      >
        {/* Logo */}
        <div className="flex items-center gap-2 px-3 py-4 border-b border-bg-border">
          <button
            onClick={() => setSidebarOpen(o => !o)}
            className="text-text-muted hover:text-text-primary transition-colors"
          >
            {sidebarOpen ? <X size={16} /> : <Menu size={16} />}
          </button>
          {sidebarOpen && (
            <span className="text-sm font-semibold text-text-primary tracking-tight">
              Moat<span className="text-accent-blue">TQ</span>
            </span>
          )}
        </div>

        {/* Nav */}
        <nav className="flex-1 py-2">
          {NAV_ITEMS.map(item => {
            const disabled = !hasData && item.id !== 'upload'
            return (
              <button
                key={item.id}
                onClick={() => !disabled && setTab(item.id)}
                disabled={disabled}
                title={item.label}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm transition-colors
                  ${tab === item.id
                    ? 'bg-bg-card text-accent-blue border-r-2 border-accent-blue'
                    : disabled
                      ? 'text-text-muted cursor-not-allowed opacity-40'
                      : 'text-text-secondary hover:bg-bg-hover hover:text-text-primary'
                  }`}
              >
                {item.icon}
                {sidebarOpen && <span>{item.label}</span>}
              </button>
            )
          })}
        </nav>

        {/* Bottom actions */}
        <div className="border-t border-bg-border py-2">
          <button
            onClick={() => setDefinitionsOpen(true)}
            title="Definitions"
            className="w-full flex items-center gap-3 px-3 py-2.5 text-sm text-text-secondary hover:bg-bg-hover hover:text-text-primary transition-colors"
          >
            <BookOpen size={16} />
            {sidebarOpen && <span>Definitions</span>}
          </button>
          <button
            onClick={() => setSettingsOpen(true)}
            title="Settings"
            className="w-full flex items-center gap-3 px-3 py-2.5 text-sm text-text-secondary hover:bg-bg-hover hover:text-text-primary transition-colors"
          >
            <Settings size={16} />
            {sidebarOpen && <span>Settings</span>}
          </button>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top bar */}
        <header className="flex-shrink-0 flex items-center justify-between px-4 py-2 border-b border-bg-border bg-bg-secondary">
          <div className="flex items-center gap-4">
            <h1 className="text-sm font-semibold text-text-primary">
              {NAV_ITEMS.find(n => n.id === tab)?.label ?? 'Dashboard'}
            </h1>
            {hasData && (
              <span className="text-xs text-text-muted">
                {[...new Set(rawData.map(r => r.ticker))].length} tickers · {rawData.length} rows
              </span>
            )}
          </div>
          <SessionBar
            sessionName={sessionName}
            onNameChange={setSessionName}
            recentSessions={recentSessions}
            rawData={rawData}
            columnMapping={columnMapping}
            unitSettings={unitSettings}
            weights={weights}
            waccDefault={waccDefault}
            savedScreens={savedScreens}
            sessionId={sessionId}
            onLoadSession={handleLoadSession}
          />
        </header>

        {/* Page */}
        <main className="flex-1 overflow-auto">
          {tab === 'upload' && (
            <UploadPage onDataLoaded={handleDataLoaded} recentSessions={recentSessions} onLoadSession={handleLoadSession} />
          )}
          {tab === 'overview' && hasData && (
            <UniverseOverview scores={scores} rawData={rawData} />
          )}
          {tab === 'moat' && hasData && (
            <MoatTrajectoryLab scores={scores} rawData={rawData} waccDefault={waccDefault} onWaccChange={setWaccDefault} />
          )}
          {tab === 'factors' && hasData && (
            <FactorDecomposition scores={scores} weights={weights} />
          )}
          {tab === 'portfolio' && hasData && (
            <PortfolioView scores={scores} hasPortfolio={hasPortfolio} />
          )}
          {tab === 'screening' && hasData && (
            <ScreeningPage scores={scores} savedScreens={savedScreens} onSaveScreens={setSavedScreens} />
          )}
        </main>
      </div>

      {/* Drawers */}
      {settingsOpen && (
        <SettingsDrawer
          weights={weights}
          onWeightsChange={setWeights}
          waccDefault={waccDefault}
          onWaccChange={setWaccDefault}
          unitSettings={unitSettings}
          onUnitSettingsChange={setUnitSettings}
          onClose={() => setSettingsOpen(false)}
        />
      )}
      {definitionsOpen && (
        <DefinitionsDrawer onClose={() => setDefinitionsOpen(false)} />
      )}
    </div>
  )
}
