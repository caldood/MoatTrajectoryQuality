import React, { useState } from 'react'
import { X, RotateCcw } from 'lucide-react'
import type { ScoreWeights, UnitSettings } from '@/types'
import { DEFAULT_WEIGHTS, WEIGHT_PRESETS } from '@/types'

interface Props {
  weights: ScoreWeights
  onWeightsChange: (w: ScoreWeights) => void
  waccDefault: number
  onWaccChange: (v: number) => void
  unitSettings: UnitSettings
  onUnitSettingsChange: (u: UnitSettings) => void
  onClose: () => void
}

export function SettingsDrawer({ weights, onWeightsChange, waccDefault, onWaccChange, unitSettings, onUnitSettingsChange, onClose }: Props) {
  const [activePreset, setActivePreset] = useState<string>('Custom')

  const applyPreset = (name: string) => {
    setActivePreset(name)
    onWeightsChange(WEIGHT_PRESETS[name])
  }

  const totalWeight = Object.values(weights).reduce((s, v) => s + v, 0)

  const WeightSlider = ({ field, label, color }: { field: keyof ScoreWeights; label: string; color: string }) => (
    <div>
      <div className="flex justify-between mb-1">
        <label className="text-sm text-text-secondary">{label}</label>
        <span className="text-sm font-mono text-text-primary">{weights[field]}</span>
      </div>
      <input
        type="range"
        min={0}
        max={60}
        step={5}
        value={weights[field]}
        onChange={e => {
          setActivePreset('Custom')
          onWeightsChange({ ...weights, [field]: Number(e.target.value) })
        }}
        className={`w-full h-1.5 rounded appearance-none cursor-pointer bg-bg-border accent-${color}`}
        style={{ accentColor: color }}
      />
    </div>
  )

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative bg-bg-secondary border-l border-bg-border w-80 flex flex-col shadow-2xl">
        <div className="flex items-center justify-between px-4 py-3 border-b border-bg-border">
          <h2 className="font-semibold text-text-primary">Settings</h2>
          <button onClick={onClose} className="text-text-muted hover:text-text-primary">
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-6">
          {/* Weight presets */}
          <section>
            <h3 className="text-xs font-semibold text-text-muted uppercase tracking-wider mb-3">Score Weight Presets</h3>
            <div className="grid grid-cols-2 gap-2">
              {Object.keys(WEIGHT_PRESETS).map(name => (
                <button
                  key={name}
                  onClick={() => applyPreset(name)}
                  className={`text-xs py-2 px-3 rounded border transition-colors ${
                    activePreset === name
                      ? 'bg-accent-blue/20 border-accent-blue text-accent-blue'
                      : 'border-bg-border text-text-secondary hover:border-text-muted hover:text-text-primary'
                  }`}
                >
                  {name}
                </button>
              ))}
            </div>
          </section>

          {/* Weight sliders */}
          <section>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-semibold text-text-muted uppercase tracking-wider">Factor Weights</h3>
              <div className={`text-xs font-mono ${Math.abs(totalWeight - 100) > 1 ? 'text-accent-yellow' : 'text-accent-green'}`}>
                Total: {totalWeight}
              </div>
            </div>
            <div className="space-y-4">
              <WeightSlider field="quality" label="Quality" color="#1e88e5" />
              <WeightSlider field="growth" label="Growth" color="#00e676" />
              <WeightSlider field="defensive" label="Defensive" color="#00bcd4" />
              <WeightSlider field="fragility" label="Fragility (inverted)" color="#ef5350" />
              <WeightSlider field="moat" label="Moat Trajectory" color="#ffb300" />
            </div>
            <button
              onClick={() => { setActivePreset('Custom'); onWeightsChange(DEFAULT_WEIGHTS) }}
              className="mt-3 text-xs text-text-muted hover:text-text-primary flex items-center gap-1"
            >
              <RotateCcw size={12} />
              Reset to defaults
            </button>
          </section>

          {/* WACC */}
          <section>
            <h3 className="text-xs font-semibold text-text-muted uppercase tracking-wider mb-3">WACC</h3>
            <div>
              <div className="flex justify-between mb-1">
                <label className="text-sm text-text-secondary">Default WACC</label>
                <span className="text-sm font-mono text-text-primary">{(waccDefault * 100).toFixed(1)}%</span>
              </div>
              <input
                type="range"
                min={0.05}
                max={0.15}
                step={0.005}
                value={waccDefault}
                onChange={e => onWaccChange(Number(e.target.value))}
                className="w-full h-1.5 rounded appearance-none cursor-pointer"
                style={{ accentColor: '#ffb300' }}
              />
              <div className="flex justify-between text-xs text-text-muted mt-1">
                <span>5%</span>
                <span>15%</span>
              </div>
            </div>
          </section>

          {/* Units */}
          <section>
            <h3 className="text-xs font-semibold text-text-muted uppercase tracking-wider mb-3">Unit Settings</h3>
            <div className="space-y-3">
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={unitSettings.roicAs100}
                  onChange={e => onUnitSettingsChange({ ...unitSettings, roicAs100: e.target.checked })}
                  className="w-4 h-4"
                />
                <span className="text-sm text-text-secondary">ROIC in 0–100 (not 0–1)</span>
              </label>
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={unitSettings.marginsAs100}
                  onChange={e => onUnitSettingsChange({ ...unitSettings, marginsAs100: e.target.checked })}
                  className="w-4 h-4"
                />
                <span className="text-sm text-text-secondary">Margins in 0–100 (not 0–1)</span>
              </label>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
