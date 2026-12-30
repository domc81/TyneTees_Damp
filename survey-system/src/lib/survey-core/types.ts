// =============================================================================
// survey-core: capture v2 — geometry + findings + work items.
// Spec: docs/specs/zero-training.md ("Capture v2").
// PURE: relative imports only; no React, Supabase, Node, Date.now or random.
// =============================================================================

import type {
  ConstructionType,
  DuctingComponent,
  ExternalInspection,
  FloorLevel,
  IssueType,
  JoistEntry,
  PropertyType,
  RoomType,
  WeatherCondition,
} from '../../types/survey-wizard.types'

export type FieldValue =
  | number
  | string
  | boolean
  | number[]
  | JoistEntry[]
  | DuctingComponent[]

/**
 * Provenance of a work-item value.
 * - `calculated`: geometric identity / mapping formula, kept in step with the
 *   geometry until the surveyor overrides it.
 * - `suggested`: NOT accepted. Never emitted by toLegacy (so never costed).
 *   Accepting a suggestion sets the source to `surveyor`.
 * - `surveyor`: typed or accepted by the surveyor.
 * - `ai`: an AI proposal the surveyor has ALREADY tapped to accept. Unaccepted
 *   AI proposals must never be written into `values`.
 */
export type ValueSource = 'calculated' | 'suggested' | 'surveyor' | 'ai'

export interface WorkItemState {
  on: boolean
  wall_ids?: string[] // for wall-scoped items
  values: Record<string, FieldValue> // keyed by legacy field name
  source: Record<string, ValueSource>
}

/** Observation answers for one issue, keyed by legacy field name. */
export type IssueFindings = Record<string, string | number | boolean | string[]>

// --- Passthrough bags --------------------------------------------------------
// Plain JSON holding whatever fromLegacy could not represent (deprecated fields,
// stale values of inactive items, unknown keys, original discriminator values,
// absent-key lists).

export type JsonValue = string | number | boolean | null | JsonValue[] | JsonObject
export interface JsonObject {
  [key: string]: JsonValue | undefined
}

export type SurveyPassthrough = JsonObject
export type RoomPassthrough = JsonObject
export type WallPassthrough = JsonObject
export type ReadingPassthrough = JsonObject

// --- Capture -----------------------------------------------------------------

export interface CaptureSite {
  inspection_date: string
  weather: WeatherCondition
  temperature_c: number
  property_type: PropertyType
  construction_type: ConstructionType
  approx_build_year: string
  flat_floor_number?: string
}

export interface CaptureReading {
  height_m: number
  value: number // % WME
  location?: string
  depth_mm?: number
  source?: 'ai' // taken from an accepted suggestion
  passthrough?: ReadingPassthrough
}

export type WallSide = 'front' | 'right' | 'rear' | 'left'

export interface CaptureWall {
  id: string
  side?: WallSide // absent on imported walls and extra walls
  label: string
  length_m: number
  height_m?: number // undefined = room height
  affected: IssueType[]
  has_wallpaper: boolean
  radiators: number
  sockets: number
  skirting_length?: number // undefined = wall length (the wizard's prefill)
  readings: CaptureReading[] // profile up the wall
  passthrough?: WallPassthrough
}

export interface RoomShape {
  length_m?: number
  width_m?: number
  height_m?: number
  walls_made?: boolean // sides are explicit; a removed wall is never recreated
  cleared?: { length_m?: number; width_m?: number } // last value of an emptied dimension
}

export interface CaptureRoom {
  id: string
  name: string
  room_type?: RoomType
  floor_level: FloorLevel
  shape: RoomShape
  walls: CaptureWall[]
  rh_reading?: number
  issues: IssueType[]
  findings: Partial<Record<IssueType, IssueFindings>> // observation fields only
  work: Record<string, WorkItemState> // room-level work items keyed by catalogue id
  /** Accepted findings and wall marks: `finding:<issue>.<field>` -> value, `wall:<wallId>:<issue>` -> true. */
  ai?: Record<string, JsonValue>
  notes?: string // <-> SurveyRoomRow.findings
  raw_notes?: string // <-> SurveyRoomRow.surveyor_notes
  passthrough?: RoomPassthrough
}

export interface CaptureTravel {
  distance_from_office?: number // miles
  num_men_travelling?: number
}

export interface CaptureV2 {
  version: 2
  site: CaptureSite
  external: ExternalInspection
  rooms: CaptureRoom[]
  property_works: Record<string, WorkItemState> // whole-property work items
  proposal_items: string[]
  limitations: string[]
  comments?: string
  travel: CaptureTravel
  passthrough?: SurveyPassthrough
}
