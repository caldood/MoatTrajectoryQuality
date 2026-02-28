import React, { useState } from 'react'
import { Download, Upload, Edit2, Check, X } from 'lucide-react'
import { exportSession, importSession, saveSession } from '@/storage/db'
import type { FundamentalRow, ColumnMapping, UnitSettings, ScoreWeights, Session, SavedScreen } from '@/types'

interface Props {
  sessionName: string
  onNameChange: (name: string) => void
  recentSessions: Session[]
  rawData: FundamentalRow[]
  columnMapping: ColumnMapping
  unitSettings: UnitSettings
  weights: ScoreWeights
  waccDefault: number
  savedScreens: SavedScreen[]
  sessionId: string
  onLoadSession: (session: Session) => void
}

export function SessionBar({
  sessionName, onNameChange, rawData, columnMapping,
  unitSettings, weights, waccDefault, savedScreens, sessionId, onLoadSession,
}: Props) {
  const [editing, setEditing] = useState(false)
  const [editName, setEditName] = useState(sessionName)

  const handleExport = () => {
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
    exportSession(session)
  }

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const session = await importSession(file)
      await saveSession(session)
      onLoadSession(session)
    } catch {
      alert('Invalid session file')
    }
  }

  const commitName = () => {
    onNameChange(editName)
    setEditing(false)
  }

  return (
    <div className="flex items-center gap-3">
      {/* Session name */}
      {editing ? (
        <div className="flex items-center gap-1">
          <input
            autoFocus
            value={editName}
            onChange={e => setEditName(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') commitName(); if (e.key === 'Escape') setEditing(false) }}
            className="text-xs px-2 py-1 w-40 bg-bg-card border border-accent-blue rounded"
          />
          <button onClick={commitName} className="text-accent-green hover:text-green-400"><Check size={14} /></button>
          <button onClick={() => setEditing(false)} className="text-text-muted hover:text-text-primary"><X size={14} /></button>
        </div>
      ) : (
        <button
          onClick={() => { setEditName(sessionName); setEditing(true) }}
          className="flex items-center gap-1 text-xs text-text-muted hover:text-text-primary transition-colors"
        >
          <span className="font-mono">{sessionName}</span>
          <Edit2 size={11} />
        </button>
      )}

      <div className="flex items-center gap-2">
        <button
          onClick={handleExport}
          disabled={rawData.length === 0}
          title="Export session JSON"
          className="btn-secondary flex items-center gap-1.5 text-xs py-1 px-2.5 disabled:opacity-40"
        >
          <Download size={13} />
          Export
        </button>
        <label
          title="Import session JSON"
          className="btn-secondary flex items-center gap-1.5 text-xs py-1 px-2.5 cursor-pointer"
        >
          <Upload size={13} />
          Import
          <input type="file" accept=".json" className="hidden" onChange={handleImport} />
        </label>
      </div>
    </div>
  )
}
