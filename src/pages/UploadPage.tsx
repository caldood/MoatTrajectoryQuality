import React, { useState, useCallback } from 'react'
import { Upload, FileSpreadsheet, Download, Clock, AlertCircle } from 'lucide-react'
import { parseFile, autoDetectMapping, mapToFundamentals, convertWideToLong, generateTemplate } from '@/engine/parser'
import { validateData } from '@/engine/validator'
import { ColumnMapper } from '@/components/ColumnMapper'
import { ValidationPanel } from '@/components/ValidationPanel'
import { importSession } from '@/storage/db'
import type { FundamentalRow, ColumnMapping, UnitSettings, Session } from '@/types'

interface Props {
  onDataLoaded: (data: FundamentalRow[], mapping: ColumnMapping, units: UnitSettings) => void
  recentSessions: Session[]
  onLoadSession: (session: Session) => void
}

type Step = 'drop' | 'mapping' | 'validation' | 'done'

export function UploadPage({ onDataLoaded, recentSessions, onLoadSession }: Props) {
  const [step, setStep] = useState<Step>('drop')
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  // Parsed state
  const [headers, setHeaders] = useState<string[]>([])
  const [rawRows, setRawRows] = useState<Record<string, unknown>[]>([])
  const [detectedFormat, setDetectedFormat] = useState<'long' | 'wide' | 'unknown'>('unknown')
  const [mapping, setMapping] = useState<ColumnMapping>({ ticker: '', date: '' })
  const [unitSettings, setUnitSettings] = useState<UnitSettings>({ roicAs100: false, marginsAs100: false, betaRaw: true })
  const [validationData, setValidationData] = useState<FundamentalRow[]>([])
  const [validationResult, setValidationResult] = useState<ReturnType<typeof validateData> | null>(null)

  const processFile = useCallback(async (file: File) => {
    setLoading(true)
    setError(null)
    try {
      const result = await parseFile(file)
      setHeaders(result.headers)
      setRawRows(result.rows as Record<string, unknown>[])
      setDetectedFormat(result.format)
      const detected = autoDetectMapping(result.headers)
      setMapping(prev => ({ ...prev, ...detected }))
      setStep('mapping')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to parse file')
    } finally {
      setLoading(false)
    }
  }, [])

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) processFile(file)
  }, [processFile])

  const onFileInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) processFile(file)
  }, [processFile])

  const handleMappingConfirm = useCallback((finalMapping: ColumnMapping, units: UnitSettings) => {
    setUnitSettings(units)

    let fundamentals: FundamentalRow[]
    if (detectedFormat === 'wide' && finalMapping.ticker) {
      const longRows = convertWideToLong(rawRows as Record<string, string | number | null | undefined>[], finalMapping.ticker)
      fundamentals = longRows
    } else {
      fundamentals = mapToFundamentals(rawRows as Record<string, string | number | null | undefined>[], finalMapping, units)
    }

    const validation = validateData(fundamentals)
    setValidationData(fundamentals)
    setValidationResult(validation)
    setMapping(finalMapping)
    setStep('validation')
  }, [rawRows, detectedFormat])

  const handleImportSession = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const session = await importSession(file)
      onLoadSession(session)
    } catch {
      setError('Invalid session file')
    }
  }

  return (
    <div className="p-6 max-w-5xl mx-auto">
      {step === 'drop' && (
        <>
          <div className="mb-8">
            <h2 className="text-xl font-semibold text-text-primary mb-1">Upload Fundamentals</h2>
            <p className="text-sm text-text-secondary">
              Upload an Excel (.xlsx/.xls) or CSV file with ticker fundamentals. Supports long format (Ticker, Date, Metrics…) or wide format (Ticker, Metric_YYYY…).
            </p>
          </div>

          {/* Drop zone */}
          <div
            onDrop={onDrop}
            onDragOver={e => { e.preventDefault(); setDragging(true) }}
            onDragLeave={() => setDragging(false)}
            className={`relative border-2 border-dashed rounded-xl p-12 text-center transition-colors ${
              dragging ? 'border-accent-blue bg-accent-blue/5' : 'border-bg-border hover:border-text-muted'
            }`}
          >
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={onFileInput}
              className="absolute inset-0 opacity-0 cursor-pointer"
            />
            <div className="flex flex-col items-center gap-4">
              {loading ? (
                <div className="text-text-secondary">Parsing file…</div>
              ) : (
                <>
                  <Upload size={40} className="text-text-muted" />
                  <div>
                    <p className="text-text-primary font-medium">Drop file here or click to browse</p>
                    <p className="text-sm text-text-muted mt-1">Supports .xlsx, .xls, .csv</p>
                  </div>
                  <button className="btn-primary">Choose File</button>
                </>
              )}
            </div>
          </div>

          {error && (
            <div className="mt-4 p-3 bg-accent-red/10 border border-accent-red/30 rounded flex items-center gap-2 text-sm text-accent-red">
              <AlertCircle size={16} />
              {error}
            </div>
          )}

          {/* Actions row */}
          <div className="mt-6 flex gap-3">
            <button
              onClick={generateTemplate}
              className="btn-secondary flex items-center gap-2"
            >
              <Download size={14} />
              Download Template
            </button>
            <label className="btn-secondary flex items-center gap-2 cursor-pointer">
              <FileSpreadsheet size={14} />
              Import Session JSON
              <input type="file" accept=".json" className="hidden" onChange={handleImportSession} />
            </label>
          </div>

          {/* Recent sessions */}
          {recentSessions.length > 0 && (
            <div className="mt-8">
              <h3 className="text-sm font-semibold text-text-muted uppercase tracking-wider mb-3 flex items-center gap-2">
                <Clock size={14} />
                Recent Sessions
              </h3>
              <div className="space-y-2">
                {recentSessions.slice(0, 5).map(s => (
                  <button
                    key={s.id}
                    onClick={() => onLoadSession(s)}
                    className="w-full card text-left hover:bg-bg-hover transition-colors"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-text-primary">{s.name}</span>
                      <span className="text-xs text-text-muted">
                        {new Date(s.updatedAt).toLocaleDateString()}
                      </span>
                    </div>
                    <div className="text-xs text-text-muted mt-0.5">
                      {[...new Set(s.rawData.map(r => r.ticker))].length} tickers · {s.rawData.length} rows
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {step === 'mapping' && (
        <ColumnMapper
          headers={headers}
          detectedMapping={mapping}
          detectedFormat={detectedFormat}
          rowCount={rawRows.length}
          onConfirm={handleMappingConfirm}
          onBack={() => setStep('drop')}
        />
      )}

      {step === 'validation' && validationResult && (
        <ValidationPanel
          data={validationData}
          validation={validationResult}
          unitSettings={unitSettings}
          onUnitSettingsChange={units => {
            setUnitSettings(units)
            // Reapply mapping with new units
            const recomputed = mapToFundamentals(rawRows as Record<string, string | number | null | undefined>[], mapping, units)
            const revalidated = validateData(recomputed)
            setValidationData(recomputed)
            setValidationResult(revalidated)
          }}
          onConfirm={() => {
            onDataLoaded(validationData, mapping, unitSettings)
            setStep('done')
          }}
          onBack={() => setStep('mapping')}
        />
      )}

      {step === 'done' && (
        <div className="text-center py-16">
          <div className="text-accent-green text-4xl mb-4">✓</div>
          <h2 className="text-xl font-semibold text-text-primary mb-2">Data loaded successfully</h2>
          <p className="text-text-secondary mb-6">Navigate to the dashboard tabs to explore your universe.</p>
          <button
            onClick={() => setStep('drop')}
            className="btn-secondary"
          >
            Upload Another File
          </button>
        </div>
      )}
    </div>
  )
}
