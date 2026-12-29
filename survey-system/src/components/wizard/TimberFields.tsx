'use client'

import { useContext, useState } from 'react'
import { WizardReadOnlyContext } from './read-only'
import {
  TimberRoomData,
  TimberFloorType,
  FloorCondition,
  FloorAccess,
  SubFloorVentilation,
  JoistCondition,
  FungalFinding,
  FlooringType,
  JoistEntry,
  WallTreatment,
  MembraneHeight,
  FindingUrgency,
} from '@/types/survey-wizard.types'
import {
  TreeDeciduous,
  ChevronDown,
  ChevronUp,
  Layers,
  Bug,
  Hammer,
  Plus,
  Trash2,
  Clock,
  CheckSquare,
  Square,
  Wrench,
  Package,
  Droplets,
  PaintBucket,
  Syringe,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import UrgencySelector from './UrgencySelector'

interface TimberFieldsProps {
  data: Partial<TimberRoomData>
  onChange: (data: Partial<TimberRoomData>) => void
}

const JOIST_SIZES: { key: string; label: string }[] = [
  { key: '4x2', label: '4x2" (100×50mm)' },
  { key: '5x2', label: '5x2" (125×50mm)' },
  { key: '6x2', label: '6x2" (150×50mm)' },
  { key: '7x2', label: '7x2" (175×50mm)' },
  { key: '8x2', label: '8x2" (200×50mm)' },
  { key: '9x2', label: '9x2" (225×50mm)' },
]

export default function TimberFields({ data, onChange }: TimberFieldsProps) {
  // Collapsible section state
  const readOnly = useContext(WizardReadOnlyContext)
  const [expandedSections, setExpandedSections] = useState({
    floorInspection: true,
    fungalFindings: true,
    timberReplacement: readOnly || data.timber_replacement_needed || false,
  })

  const toggleSection = (section: keyof typeof expandedSections) => {
    setExpandedSections({ ...expandedSections, [section]: !expandedSections[section] })
  }

  const handleChange = (field: keyof TimberRoomData, value: any) => {
    onChange({ ...data, [field]: value })
  }

  // Fungal findings multi-select with "none" exclusivity
  const toggleFungalFinding = (finding: FungalFinding) => {
    const currentFindings = data.fungal_findings || []

    if (finding === 'none') {
      // Selecting "none" clears all others
      handleChange('fungal_findings', ['none'])
    } else {
      // Selecting any other removes "none" and toggles the selected one
      const withoutNone = currentFindings.filter((f) => f !== 'none')
      const hasIt = withoutNone.includes(finding)
      const newFindings = hasIt
        ? withoutNone.filter((f) => f !== finding)
        : [...withoutNone, finding]
      handleChange('fungal_findings', newFindings.length > 0 ? newFindings : ['none'])
    }
  }

  const isFungalFindingSelected = (finding: FungalFinding) => {
    return (data.fungal_findings || []).includes(finding)
  }

  const hasFungalIssues = () => {
    const findings = data.fungal_findings || []
    return findings.length > 0 && !findings.includes('none')
  }

  // Joist entries management
  const addJoistEntry = () => {
    const entries = data.joist_entries || []
    const newEntry: JoistEntry = {
      size: '4x2',
      quantity: 0,
      length: 0,
    }
    handleChange('joist_entries', [...entries, newEntry])
  }

  const updateJoistEntry = (index: number, updates: Partial<JoistEntry>) => {
    const entries = [...(data.joist_entries || [])]
    entries[index] = { ...entries[index], ...updates }
    handleChange('joist_entries', entries)
  }

  const removeJoistEntry = (index: number) => {
    const entries = [...(data.joist_entries || [])]
    entries.splice(index, 1)
    handleChange('joist_entries', entries)
  }

  // Membrane wall lengths management (wall treatment)
  const addMembraneLength = () => {
    const lengths = data.membrane_wall_lengths || []
    handleChange('membrane_wall_lengths', [...lengths, 0])
  }

  const updateMembraneLength = (index: number, value: number) => {
    const lengths = [...(data.membrane_wall_lengths || [])]
    lengths[index] = value
    handleChange('membrane_wall_lengths', lengths)
  }

  const removeMembraneLength = (index: number) => {
    const lengths = [...(data.membrane_wall_lengths || [])]
    lengths.splice(index, 1)
    handleChange('membrane_wall_lengths', lengths)
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="glass-card p-4">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-amber-500/20">
            <TreeDeciduous className="w-5 h-5 text-amber-300" />
          </div>
          <div>
            <h4 className="text-lg font-semibold text-white">Timber Decay Assessment</h4>
            <p className="text-sm text-white/60">Floor inspection and fungal findings</p>
          </div>
        </div>
      </div>

      {/* Finding Urgency */}
      <UrgencySelector
        value={data.urgency}
        onChange={(v: FindingUrgency) => handleChange('urgency', v)}
      />

      {/* Floor Inspection Section */}
      <div className="glass-card overflow-hidden">
        <button
          onClick={() => toggleSection('floorInspection')}
          className="w-full flex items-center justify-between p-4 hover:bg-white/5 transition-colors"
        >
          <div className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-amber-300" />
            <h5 className="font-semibold text-white">Floor Inspection</h5>
          </div>
          {expandedSections.floorInspection ? (
            <ChevronUp className="w-5 h-5 text-white/50" />
          ) : (
            <ChevronDown className="w-5 h-5 text-white/50" />
          )}
        </button>

        {expandedSections.floorInspection && (
          <div className="p-4 pt-0 space-y-4">
            {/* Floor Type */}
            <div>
              <label className="block text-sm font-medium text-white/70 mb-2">
                Floor Type
              </label>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                {(['suspended_timber', 'solid_concrete', 'chipboard', 'floorboards', 'other'] as TimberFloorType[]).map((type) => (
                  <button
                    key={type}
                    onClick={() => handleChange('floor_type', type)}
                    className={`
                      px-3 py-2 rounded-lg text-xs font-medium transition-all capitalize
                      ${
                        data.floor_type === type
                          ? 'bg-amber-500/30 border border-amber-400 text-white'
                          : 'bg-white/5 border border-white/10 text-white/70 hover:bg-white/10'
                      }
                    `}
                  >
                    {type.replace('_', ' ')}
                  </button>
                ))}
              </div>
            </div>

            {/* Floor Condition - shown when floor_type is suspended_timber */}
            {data.floor_type === 'suspended_timber' && (
              <div>
                <label className="block text-sm font-medium text-white/70 mb-2">
                  Floor Condition
                </label>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                  {(['good', 'fair', 'poor', 'failed'] as FloorCondition[]).map((condition) => (
                    <button
                      key={condition}
                      onClick={() => handleChange('floor_condition', condition)}
                      className={`
                        px-3 py-2 rounded-lg text-xs font-medium transition-all capitalize
                        ${
                          data.floor_condition === condition
                            ? 'bg-amber-500/30 border border-amber-400 text-white'
                            : 'bg-white/5 border border-white/10 text-white/70 hover:bg-white/10'
                        }
                      `}
                    >
                      {condition}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Floor Access */}
            <div>
              <label className="block text-sm font-medium text-white/70 mb-2">
                Floor Access
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(['full', 'partial', 'none'] as FloorAccess[]).map((access) => (
                  <button
                    key={access}
                    onClick={() => handleChange('floor_access', access)}
                    className={`
                      px-3 py-2 rounded-lg text-xs font-medium transition-all capitalize
                      ${
                        data.floor_access === access
                          ? 'bg-amber-500/30 border border-amber-400 text-white'
                          : 'bg-white/5 border border-white/10 text-white/70 hover:bg-white/10'
                      }
                    `}
                  >
                    {access}
                  </button>
                ))}
              </div>
            </div>

            {/* Sub-floor Inspected */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-white/5">
              <label className="text-sm font-medium text-white">Sub-floor Inspected</label>
              <button
                onClick={() => {
                  const newValue = !data.sub_floor_inspected
                  handleChange('sub_floor_inspected', newValue)
                  if (!newValue) {
                    handleChange('sub_floor_ventilation', undefined)
                  }
                }}
                className={`
                  relative inline-flex h-6 w-11 items-center rounded-full
                  transition-colors duration-300
                  ${data.sub_floor_inspected ? 'bg-brand-500' : 'bg-white/20'}
                `}
              >
                <span
                  className={`
                    inline-block h-4 w-4 transform rounded-full bg-[#fff] shadow-lg
                    transition-transform duration-300
                    ${data.sub_floor_inspected ? 'translate-x-6' : 'translate-x-1'}
                  `}
                />
              </button>
            </div>

            {/* Sub-floor Ventilation - shown when sub_floor_inspected is true */}
            {data.sub_floor_inspected && (
              <div className="pl-4">
                <label className="block text-sm font-medium text-white/70 mb-2">
                  Sub-floor Ventilation
                </label>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                  {(['adequate', 'inadequate', 'blocked', 'none'] as SubFloorVentilation[]).map((vent) => (
                    <button
                      key={vent}
                      onClick={() => handleChange('sub_floor_ventilation', vent)}
                      className={`
                        px-3 py-2 rounded-lg text-xs font-medium transition-all capitalize
                        ${
                          data.sub_floor_ventilation === vent
                            ? 'bg-amber-500/30 border border-amber-400 text-white'
                            : 'bg-white/5 border border-white/10 text-white/70 hover:bg-white/10'
                        }
                      `}
                    >
                      {vent}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Joist Condition */}
            <div>
              <label className="block text-sm font-medium text-white/70 mb-2">
                Joist Condition
              </label>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                {(['sound', 'minor_decay', 'moderate_decay', 'severe_decay'] as JoistCondition[]).map((condition) => (
                  <button
                    key={condition}
                    onClick={() => handleChange('joist_condition', condition)}
                    className={`
                      px-3 py-2 rounded-lg text-xs font-medium transition-all
                      ${
                        data.joist_condition === condition
                          ? 'bg-amber-500/30 border border-amber-400 text-white'
                          : 'bg-white/5 border border-white/10 text-white/70 hover:bg-white/10'
                      }
                    `}
                  >
                    {condition.replace('_', ' ')}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Fungal Findings Section */}
      <div className="glass-card overflow-hidden">
        <button
          onClick={() => toggleSection('fungalFindings')}
          className="w-full flex items-center justify-between p-4 hover:bg-white/5 transition-colors"
        >
          <div className="flex items-center gap-2">
            <Bug className="w-5 h-5 text-amber-300" />
            <h5 className="font-semibold text-white">Fungal Findings</h5>
          </div>
          {expandedSections.fungalFindings ? (
            <ChevronUp className="w-5 h-5 text-white/50" />
          ) : (
            <ChevronDown className="w-5 h-5 text-white/50" />
          )}
        </button>

        {expandedSections.fungalFindings && (
          <div className="p-4 pt-0 space-y-4">
            <label className="block text-sm font-medium text-white/70 mb-2">
              Select all observed (or "None")
            </label>

            <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
              {(['none', 'dry_rot', 'wet_rot', 'cellar_fungus', 'white_pore_fungus'] as FungalFinding[]).map(
                (finding) => {
                  const isSelected = isFungalFindingSelected(finding)
                  return (
                    <button
                      key={finding}
                      onClick={() => toggleFungalFinding(finding)}
                      className={`
                        flex items-start gap-2 p-3 rounded-lg text-left text-sm
                        transition-all duration-200
                        ${
                          isSelected
                            ? 'bg-amber-500/20 border border-amber-400/50'
                            : 'bg-white/5 border border-white/10 hover:bg-white/10'
                        }
                      `}
                    >
                      <div className="mt-0.5">
                        {isSelected ? (
                          <CheckSquare className="w-4 h-4 text-amber-300" />
                        ) : (
                          <Square className="w-4 h-4 text-white/40" />
                        )}
                      </div>
                      <span className={isSelected ? 'text-white font-medium' : 'text-white/70'}>
                        {finding.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase())}
                      </span>
                    </button>
                  )
                }
              )}
            </div>

            {/* Fungal Treatment Area - shown when any fungal type other than "none" is selected */}
            {hasFungalIssues() && (
              <div className="pt-2">
                <label className="block text-sm font-medium text-white/70 mb-2">
                  Fungal Treatment Area (m²)
                </label>
                <input
                  type="number"
                  value={data.fungal_treatment_area || ''}
                  onChange={(e) => handleChange('fungal_treatment_area', parseFloat(e.target.value) || undefined)}
                  className="input-field"
                  step="0.1"
                  min="0"
                  placeholder="Area requiring spray treatment"
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Timber Replacement Section */}
      <div className="glass-card overflow-hidden">
        <button
          onClick={() => toggleSection('timberReplacement')}
          className="w-full flex items-center justify-between p-4 hover:bg-white/5 transition-colors"
        >
          <div className="flex items-center gap-2">
            <Hammer className="w-5 h-5 text-amber-300" />
            <h5 className="font-semibold text-white">Timber Replacement</h5>
          </div>
          {expandedSections.timberReplacement ? (
            <ChevronUp className="w-5 h-5 text-white/50" />
          ) : (
            <ChevronDown className="w-5 h-5 text-white/50" />
          )}
        </button>

        {expandedSections.timberReplacement && (
          <div className="p-4 pt-0 space-y-4">
            {/* Timber Replacement Needed */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-white/5">
              <label className="text-sm font-medium text-white">Timber Replacement Needed</label>
              <button
                onClick={() => {
                  const newValue = !data.timber_replacement_needed
                  handleChange('timber_replacement_needed', newValue)
                  // Auto-expand section when enabled
                  if (newValue && !expandedSections.timberReplacement) {
                    setExpandedSections({ ...expandedSections, timberReplacement: true })
                  }
                }}
                className={`
                  relative inline-flex h-6 w-11 items-center rounded-full
                  transition-colors duration-300
                  ${data.timber_replacement_needed ? 'bg-brand-500' : 'bg-white/20'}
                `}
              >
                <span
                  className={`
                    inline-block h-4 w-4 transform rounded-full bg-[#fff] shadow-lg
                    transition-transform duration-300
                    ${data.timber_replacement_needed ? 'translate-x-6' : 'translate-x-1'}
                  `}
                />
              </button>
            </div>

            {/* Joist Entries - shown when timber_replacement_needed is true */}
            {data.timber_replacement_needed && (
              <div className="space-y-3">
                <label className="block text-sm font-medium text-white/70">
                  Joist Entries
                </label>

                {(data.joist_entries || []).map((entry, index) => (
                  <div key={index} className="p-3 rounded-xl bg-white/5 border border-white/10">
                    <div className="grid grid-cols-3 gap-3 mb-2">
                      <div>
                        <label className="block text-xs font-medium text-white/60 mb-1">
                          Size
                        </label>
                        <select
                          value={entry.size}
                          onChange={(e) => updateJoistEntry(index, { size: e.target.value })}
                          className="input-field text-sm"
                        >
                          {JOIST_SIZES.map(({ key, label }) => (
                            <option key={key} value={key}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-white/60 mb-1">
                          Quantity
                        </label>
                        <input
                          type="number"
                          value={entry.quantity || ''}
                          onChange={(e) => updateJoistEntry(index, { quantity: parseInt(e.target.value) || 0 })}
                          className="input-field text-sm"
                          min="0"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-white/60 mb-1">
                          Length (m)
                        </label>
                        <input
                          type="number"
                          value={entry.length || ''}
                          onChange={(e) => updateJoistEntry(index, { length: parseFloat(e.target.value) || 0 })}
                          className="input-field text-sm"
                          step="0.1"
                          min="0"
                        />
                      </div>
                    </div>

                    <button
                      onClick={() => removeJoistEntry(index)}
                      className="text-xs text-red-400 hover:text-red-300 flex items-center gap-1"
                    >
                      <Trash2 className="w-3 h-3" />
                      Remove
                    </button>
                  </div>
                ))}

                <Button
                  onClick={addJoistEntry}
                  variant="secondary"
                  size="sm"
                  className="w-full flex items-center justify-center gap-2"
                >
                  <Plus className="w-4 h-4" />
                  Add Joist Entry
                </Button>

                {/* Flooring Type and Area */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-medium text-white/70 mb-2">
                      Flooring Type
                    </label>
                    <select
                      value={data.flooring_type || ''}
                      onChange={(e) => handleChange('flooring_type', e.target.value as FlooringType)}
                      className="input-field"
                    >
                      <option value="">No replacement</option>
                      <option value="weyrock_18mm">Weyrock 18mm</option>
                      <option value="weyrock_22mm">Weyrock 22mm</option>
                      <option value="std_tg_floorboards">Standard T&G Floorboards</option>
                      <option value="victorian_tg_floorboards">Victorian T&G Floorboards</option>
                      <option value="engineered_flooring_sheet">Engineered Flooring Sheet</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-white/70 mb-2">
                      Flooring Area (m²)
                    </label>
                    <input
                      type="number"
                      value={data.flooring_area || ''}
                      onChange={(e) => handleChange('flooring_area', parseFloat(e.target.value) || undefined)}
                      className="input-field"
                      step="0.1"
                      min="0"
                    />
                  </div>
                </div>

                {/* Joist Accessories */}
                <div className="pt-2 border-t border-white/10">
                  <p className="text-xs font-medium text-white/40 uppercase tracking-wider mb-3">Joist Accessories</p>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-sm font-medium text-white/70 mb-2">
                        Endwrap Joists (LM)
                      </label>
                      <input
                        type="number"
                        value={data.endwrap_joists_lm || ''}
                        onChange={(e) => handleChange('endwrap_joists_lm', parseFloat(e.target.value) || undefined)}
                        className="input-field"
                        step="0.1"
                        min="0"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-white/70 mb-2">
                        Wall Plate 100×25 (LM)
                      </label>
                      <input
                        type="number"
                        value={data.wall_plate_lm || ''}
                        onChange={(e) => handleChange('wall_plate_lm', parseFloat(e.target.value) || undefined)}
                        className="input-field"
                        step="0.1"
                        min="0"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-white/70 mb-2">
                        Bower Beam Pairs
                      </label>
                      <input
                        type="number"
                        value={data.bower_beams_count || ''}
                        onChange={(e) => handleChange('bower_beams_count', parseInt(e.target.value) || undefined)}
                        className="input-field"
                        min="0"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-white/70 mb-2">
                        Flitch Plate Pairs
                      </label>
                      <input
                        type="number"
                        value={data.flitch_plates_count || ''}
                        onChange={(e) => handleChange('flitch_plates_count', parseInt(e.target.value) || undefined)}
                        className="input-field"
                        min="0"
                      />
                    </div>
                  </div>

                  <div className="mt-3">
                    <label className="block text-sm font-medium text-white/70 mb-2">
                      Warmline Insulation Area (m²)
                    </label>
                    <input
                      type="number"
                      value={data.warmline_insulation_area || ''}
                      onChange={(e) => handleChange('warmline_insulation_area', parseFloat(e.target.value) || undefined)}
                      className="input-field"
                      step="0.1"
                      min="0"
                      placeholder="Leave blank if not needed"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Ceiling Affected */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-white/5">
              <label className="text-sm font-medium text-white">Ceiling Affected</label>
              <button
                onClick={() => {
                  const newValue = !data.ceiling_affected
                  handleChange('ceiling_affected', newValue)
                  if (!newValue) {
                    handleChange('ceiling_area', undefined)
                  }
                }}
                className={`
                  relative inline-flex h-6 w-11 items-center rounded-full
                  transition-colors duration-300
                  ${data.ceiling_affected ? 'bg-brand-500' : 'bg-white/20'}
                `}
              >
                <span
                  className={`
                    inline-block h-4 w-4 transform rounded-full bg-[#fff] shadow-lg
                    transition-transform duration-300
                    ${data.ceiling_affected ? 'translate-x-6' : 'translate-x-1'}
                  `}
                />
              </button>
            </div>

            {/* Ceiling Area - shown when ceiling_affected is true */}
            {data.ceiling_affected && (
              <div className="pl-4">
                <label className="block text-sm font-medium text-white/70 mb-2">
                  Ceiling Area (m²)
                </label>
                <input
                  type="number"
                  value={data.ceiling_area || ''}
                  onChange={(e) => handleChange('ceiling_area', parseFloat(e.target.value) || undefined)}
                  className="input-field"
                  step="0.1"
                  min="0"
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Preparatory Work — timber workbook rows 21-24 */}
      <div className="glass-card p-4 space-y-3">
        <div className="flex items-center gap-2 mb-1">
          <Wrench className="w-5 h-5 text-amber-300" />
          <h5 className="font-semibold text-white">Preparatory Work</h5>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-white/70 mb-2">
              Radiators
            </label>
            <input
              type="number"
              value={data.radiator_count || ''}
              onChange={(e) => handleChange('radiator_count', parseInt(e.target.value) || undefined)}
              className="input-field"
              min="0"
              placeholder="0"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-white/70 mb-2">
              Sockets
            </label>
            <input
              type="number"
              value={data.socket_count || ''}
              onChange={(e) => handleChange('socket_count', parseInt(e.target.value) || undefined)}
              className="input-field"
              min="0"
              placeholder="0"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-white/70 mb-2">
              Skirting (LM)
            </label>
            <input
              type="number"
              value={data.skirting_length || ''}
              onChange={(e) => handleChange('skirting_length', parseFloat(e.target.value) || undefined)}
              className="input-field"
              step="0.1"
              min="0"
              placeholder="0"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-white/70 mb-2">
              Strip Wallpaper (m²)
            </label>
            <input
              type="number"
              value={data.wallpaper_area || ''}
              onChange={(e) => handleChange('wallpaper_area', parseFloat(e.target.value) || undefined)}
              className="input-field"
              step="0.1"
              min="0"
              placeholder="0"
            />
          </div>
        </div>
      </div>

      {/* Strip-Out — timber workbook rows 29-31, 33, 34 */}
      <div className="glass-card p-4 space-y-3">
        <div className="flex items-center gap-2 mb-1">
          <Hammer className="w-5 h-5 text-amber-300" />
          <h5 className="font-semibold text-white">Strip-Out</h5>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-white/70 mb-2">
              Remove Carpet/Tiles (m²)
            </label>
            <input
              type="number"
              value={data.carpet_tiles_area || ''}
              onChange={(e) => handleChange('carpet_tiles_area', parseFloat(e.target.value) || undefined)}
              className="input-field"
              step="0.1"
              min="0"
              placeholder="0"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-white/70 mb-2">
              Remove Wall Plaster (m²)
            </label>
            <input
              type="number"
              value={data.wall_plaster_removal_area || ''}
              onChange={(e) => handleChange('wall_plaster_removal_area', parseFloat(e.target.value) || undefined)}
              className="input-field"
              step="0.1"
              min="0"
              placeholder="0"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-white/70 mb-2">
              Remove Stud Walls (m²)
            </label>
            <input
              type="number"
              value={data.stud_walls_removal_area || ''}
              onChange={(e) => handleChange('stud_walls_removal_area', parseFloat(e.target.value) || undefined)}
              className="input-field"
              step="0.1"
              min="0"
              placeholder="0"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-white/70 mb-2">
              Strip Timber Floor (m²)
            </label>
            <input
              type="number"
              value={data.timber_floor_strip_area ?? ''}
              onChange={(e) => handleChange('timber_floor_strip_area', e.target.value === '' ? undefined : parseFloat(e.target.value) || 0)}
              className="input-field"
              step="0.1"
              min="0"
              placeholder="blank = flooring area"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-white/70 mb-2">
              Scrape Sub Floors (m²)
            </label>
            <input
              type="number"
              value={data.scrape_subfloor_area || ''}
              onChange={(e) => handleChange('scrape_subfloor_area', parseFloat(e.target.value) || undefined)}
              className="input-field"
              step="0.1"
              min="0"
              placeholder="0"
            />
          </div>
        </div>
      </div>

      {/* Brunosol/Wykabor Treatment — timber workbook row 42 */}
      <div className="glass-card p-4 space-y-3">
        <div className="flex items-center gap-2 mb-1">
          <Droplets className="w-5 h-5 text-amber-300" />
          <h5 className="font-semibold text-white">Brunosol/Wykabor Treatment</h5>
        </div>
        <div>
          <label className="block text-sm font-medium text-white/70 mb-2">
            Apply 2× Brunosol + 1× Wykabor (m²)
          </label>
          <input
            type="number"
            value={data.brunosol_area || ''}
            onChange={(e) => handleChange('brunosol_area', parseFloat(e.target.value) || undefined)}
            className="input-field"
            step="0.1"
            min="0"
            placeholder="0"
          />
        </div>
      </div>

      {/* Wall Treatment — timber workbook rows 43-54 (membrane) / 58-61 (tanking) */}
      <div className="glass-card p-4 space-y-4">
        <div className="flex items-center gap-2 mb-1">
          <Package className="w-5 h-5 text-amber-300" />
          <h5 className="font-semibold text-white">Wall Treatment</h5>
        </div>

        <div>
          <label className="block text-sm font-medium text-white/70 mb-2">
            Treatment Type
          </label>
          <div className="grid grid-cols-3 gap-2">
            {(['membrane', 'tanking', 'none'] as WallTreatment[]).map((type) => (
              <button
                key={type}
                onClick={() => handleChange('wall_treatment', type)}
                className={`
                  px-4 py-2 rounded-lg text-sm font-medium transition-all capitalize
                  ${
                    data.wall_treatment === type
                      ? 'bg-amber-500/30 border border-amber-400 text-white'
                      : 'bg-white/5 border border-white/10 text-white/70 hover:bg-white/10'
                  }
                `}
              >
                {type}
              </button>
            ))}
          </div>
        </div>

        {/* Membrane-specific fields */}
        {data.wall_treatment === 'membrane' && (
          <div className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-white/70 mb-2">
                Membrane Height
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(['1m', '1.2m', '2m'] as MembraneHeight[]).map((height) => (
                  <button
                    key={height}
                    onClick={() => handleChange('membrane_height', height)}
                    className={`
                      px-4 py-2 rounded-lg text-sm font-medium transition-all
                      ${
                        data.membrane_height === height
                          ? 'bg-amber-500/30 border border-amber-400 text-white'
                          : 'bg-white/5 border border-white/10 text-white/70 hover:bg-white/10'
                      }
                    `}
                  >
                    {height}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-white/70 mb-2">
                Wall Lengths Needing Membrane (LM)
              </label>
              {(data.membrane_wall_lengths || []).map((length, index) => (
                <div key={index} className="flex items-center gap-2 mb-2">
                  <input
                    type="number"
                    value={length || ''}
                    onChange={(e) => updateMembraneLength(index, parseFloat(e.target.value) || 0)}
                    className="input-field flex-1"
                    step="0.1"
                    min="0"
                    placeholder="Linear metres"
                  />
                  <button
                    onClick={() => removeMembraneLength(index)}
                    className="p-2 rounded-lg hover:bg-red-500/20 text-red-400"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
              <Button
                onClick={addMembraneLength}
                variant="secondary"
                size="sm"
                className="w-full flex items-center justify-center gap-2"
              >
                <Plus className="w-4 h-4" />
                Add Wall Length
              </Button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-white/70 mb-2">
                  Overtape Length (lm)
                </label>
                <input
                  type="number"
                  value={data.overtape_length || ''}
                  onChange={(e) => handleChange('overtape_length', parseFloat(e.target.value) || undefined)}
                  className="input-field"
                  step="0.1"
                  min="0"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-white/70 mb-2">
                  Overtape Height (m)
                </label>
                <input
                  type="number"
                  value={data.overtape_height || ''}
                  onChange={(e) => handleChange('overtape_height', parseFloat(e.target.value) || undefined)}
                  className="input-field"
                  step="0.1"
                  min="0"
                  placeholder="Total = length + 2 × height"
                />
              </div>
            </div>
          </div>
        )}

        {/* Tanking-specific fields */}
        {data.wall_treatment === 'tanking' && (
          <div className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-white/70 mb-2">
                Tanking Area (m²)
              </label>
              <input
                type="number"
                value={data.tanking_area || ''}
                onChange={(e) => handleChange('tanking_area', parseFloat(e.target.value) || undefined)}
                className="input-field"
                step="0.1"
                min="0"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-white/70 mb-2">
                  Dubbing Out Coat (m²)
                </label>
                <input
                  type="number"
                  value={data.dubbing_out_area ?? ''}
                  onChange={(e) => handleChange('dubbing_out_area', e.target.value === '' ? undefined : parseFloat(e.target.value) || 0)}
                  className="input-field"
                  step="0.1"
                  min="0"
                  placeholder="blank = same as tanking area"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-white/70 mb-2">
                  Renovating Plaster (m²)
                </label>
                <input
                  type="number"
                  value={data.renovating_plaster_area ?? ''}
                  onChange={(e) => handleChange('renovating_plaster_area', e.target.value === '' ? undefined : parseFloat(e.target.value) || 0)}
                  className="input-field"
                  step="0.1"
                  min="0"
                  placeholder="blank = same as tanking area"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-white/70 mb-2">
                Fillet Joint (lm)
              </label>
              <input
                type="number"
                value={data.fillet_joint_length || ''}
                onChange={(e) => handleChange('fillet_joint_length', parseFloat(e.target.value) || undefined)}
                className="input-field"
                step="0.1"
                min="0"
              />
            </div>
          </div>
        )}
      </div>

      {/* Floor Resin (whole packs) — timber workbook rows 65-67 */}
      <div className="glass-card p-4 space-y-3">
        <div className="flex items-center gap-2 mb-1">
          <Layers className="w-5 h-5 text-amber-300" />
          <h5 className="font-semibold text-white">Floor Resin (whole packs)</h5>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="block text-sm font-medium text-white/70 mb-2">
              Top Coat (m²)
            </label>
            <input
              type="number"
              value={data.resin_topcoat_area || ''}
              onChange={(e) => handleChange('resin_topcoat_area', parseFloat(e.target.value) || undefined)}
              className="input-field"
              step="0.1"
              min="0"
              placeholder="0"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-white/70 mb-2">
              Primer (m²)
            </label>
            <input
              type="number"
              value={data.resin_primer_area || ''}
              onChange={(e) => handleChange('resin_primer_area', parseFloat(e.target.value) || undefined)}
              className="input-field"
              step="0.1"
              min="0"
              placeholder="0"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-white/70 mb-2">
              Grip Grit (m²)
            </label>
            <input
              type="number"
              value={data.resin_grip_grit_area || ''}
              onChange={(e) => handleChange('resin_grip_grit_area', parseFloat(e.target.value) || undefined)}
              className="input-field"
              step="0.1"
              min="0"
              placeholder="0"
            />
          </div>
        </div>
      </div>

      {/* Plastering — timber workbook rows 71-74 */}
      <div className="glass-card p-4 space-y-3">
        <div className="flex items-center gap-2 mb-1">
          <PaintBucket className="w-5 h-5 text-amber-300" />
          <h5 className="font-semibold text-white">Plastering</h5>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-white/70 mb-2">
              Construct Stud Wall (m²)
            </label>
            <input
              type="number"
              value={data.stud_wall_area || ''}
              onChange={(e) => handleChange('stud_wall_area', parseFloat(e.target.value) || undefined)}
              className="input-field"
              step="0.1"
              min="0"
              placeholder="0"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-white/70 mb-2">
              Plasterboarding (m²)
            </label>
            <input
              type="number"
              value={data.plasterboard_area || ''}
              onChange={(e) => handleChange('plasterboard_area', parseFloat(e.target.value) || undefined)}
              className="input-field"
              step="0.1"
              min="0"
              placeholder="0"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-white/70 mb-2">
              Skimming (m²)
            </label>
            <input
              type="number"
              value={data.skim_area || ''}
              onChange={(e) => handleChange('skim_area', parseFloat(e.target.value) || undefined)}
              className="input-field"
              step="0.1"
              min="0"
              placeholder="0"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-white/70 mb-2">
              Warmline DC — Internal Wall Insulation (m²)
            </label>
            <input
              type="number"
              value={data.warmline_wall_area || ''}
              onChange={(e) => handleChange('warmline_wall_area', parseFloat(e.target.value) || undefined)}
              className="input-field"
              step="0.1"
              min="0"
              placeholder="0"
            />
          </div>
        </div>
      </div>

      {/* Gel Injection — timber workbook row 107 (whole-pack) */}
      <div className="glass-card p-4 space-y-3">
        <div className="flex items-center gap-2 mb-1">
          <Syringe className="w-5 h-5 text-amber-300" />
          <h5 className="font-semibold text-white">Gel Injection</h5>
        </div>
        <div>
          <label className="block text-sm font-medium text-white/70 mb-2">
            40.1 Gel Injection (m²)
          </label>
          <input
            type="number"
            value={data.paste_treatment_area || ''}
            onChange={(e) => handleChange('paste_treatment_area', parseFloat(e.target.value) || undefined)}
            className="input-field"
            step="0.1"
            min="0"
            placeholder="0"
          />
        </div>
      </div>

      {/* Masonry Preparation */}
      <div className="glass-card p-4 space-y-3">
        <div className="flex items-center gap-2 mb-1">
          <Hammer className="w-5 h-5 text-amber-300" />
          <h5 className="font-semibold text-white">Masonry Preparation</h5>
        </div>
        <p className="text-xs text-white/50">Labour-only prep before treating timber decay in masonry walls</p>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-white/70 mb-2">
              Clear Sub-Floor Debris (m²)
            </label>
            <input
              type="number"
              value={data.clear_sub_floor_debris_area || ''}
              onChange={(e) => handleChange('clear_sub_floor_debris_area', parseFloat(e.target.value) || undefined)}
              className="input-field"
              step="0.1"
              min="0"
              placeholder="0"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-white/70 mb-2">
              Grind Back Mortar Courses (m²)
            </label>
            <input
              type="number"
              value={data.grind_back_mortar_area || ''}
              onChange={(e) => handleChange('grind_back_mortar_area', parseFloat(e.target.value) || undefined)}
              className="input-field"
              step="0.1"
              min="0"
              placeholder="0"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-white/70 mb-2">
              Wire Scrub Brickwork (m²)
            </label>
            <input
              type="number"
              value={data.wire_scrub_area || ''}
              onChange={(e) => handleChange('wire_scrub_area', parseFloat(e.target.value) || undefined)}
              className="input-field"
              step="0.1"
              min="0"
              placeholder="0"
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-white/70 mb-2">
              Masonry Sterilant - Wykabor 20 (m²)
            </label>
            <input
              type="number"
              value={data.masonry_sterilant_area || ''}
              onChange={(e) => handleChange('masonry_sterilant_area', parseFloat(e.target.value) || undefined)}
              className="input-field"
              step="0.1"
              min="0"
              placeholder="0"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-white/70 mb-2">
              Protective Treatment - New Timbers (m²)
            </label>
            <input
              type="number"
              value={data.protective_treatment_area || ''}
              onChange={(e) => handleChange('protective_treatment_area', parseFloat(e.target.value) || undefined)}
              className="input-field"
              step="0.1"
              min="0"
              placeholder="0"
            />
          </div>
        </div>
      </div>

      {/* Staircase Fogging */}
      <div className="glass-card p-4 space-y-3">
        <div className="flex items-center gap-2 mb-1">
          <Hammer className="w-5 h-5 text-amber-300" />
          <h5 className="font-semibold text-white">Staircase Fogging</h5>
        </div>
        <p className="text-xs text-white/50">Enter step counts only where staircase fogging is required</p>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-white/70 mb-2">
              Open Rear Treads (steps)
            </label>
            <input
              type="number"
              value={data.staircase_open_rear_steps || ''}
              onChange={(e) => handleChange('staircase_open_rear_steps', parseInt(e.target.value) || undefined)}
              className="input-field"
              min="0"
              placeholder="0"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-white/70 mb-2">
              Closed Rear Treads — Drill &amp; Plug (steps)
            </label>
            <input
              type="number"
              value={data.staircase_closed_rear_steps || ''}
              onChange={(e) => handleChange('staircase_closed_rear_steps', parseInt(e.target.value) || undefined)}
              className="input-field"
              min="0"
              placeholder="0"
            />
          </div>
        </div>
      </div>

      {/* Difficulty Hours */}
      <div className="glass-card p-4">
        <div className="flex items-center gap-3 mb-3">
          <Clock className="w-5 h-5 text-amber-300" />
          <label className="text-sm font-semibold text-white">
            Difficulty Hours (Extra Labour)
          </label>
        </div>
        <input
          type="number"
          value={data.difficulty_hours || ''}
          onChange={(e) => handleChange('difficulty_hours', parseFloat(e.target.value) || undefined)}
          className="input-field"
          step="0.5"
          min="0"
          placeholder="Hours for difficult access/complexity"
        />
      </div>
    </div>
  )
}
