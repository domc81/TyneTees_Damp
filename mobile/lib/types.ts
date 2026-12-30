import type { CaptureV2, CheckItem } from '@core'

export interface Job {
  id: string
  enquiry_id: string | null
  project_number: string | null
  survey_type: string | null
  survey_tags: string[] | null
  status: string | null
  survey_completed: boolean | null
  capture_source: string | null
  survey_date: string | null
  client_name: string | null
  site_address: string | null
  site_address_line2: string | null
  site_city: string | null
  site_county: string | null
  site_postcode: string | null
  reported_problem: string | null
  notes: string | null
  updated_at: string
  customer: { id: string; name: string; phone: string | null; email: string | null } | null
  booking: {
    id: string
    booking_date: string
    start_time: string
    end_time: string | null
    status: string
    notes: string | null
  } | null
}

export interface Profile {
  id: string
  display_name: string
  email: string
  role: string
  is_surveyor: boolean
  must_change_password: boolean
}

export interface Photo {
  id: string
  step: string
  category: string
  [key: string]: unknown
}

export interface SurveyResponse {
  survey: Job
  capture: CaptureV2
  updated_at: string
  photos: Photo[]
}

export interface Config {
  apiBaseUrl: string
  supabaseUrl: string
  supabaseAnonKey: string
}

export interface FetchResponse {
  status: number
  json(): Promise<any>
}

export type FetchLike = (
  url: string,
  init?: { method?: string; headers?: Record<string, string>; body?: string | FormData; signal?: AbortSignal }
) => Promise<FetchResponse>

export interface SecureStore {
  get(key: string): Promise<string | null>
  set(key: string, value: string): Promise<void>
  remove(key: string): Promise<void>
}

export interface PhotoFiles {
  wipeAll(): Promise<void>
}

export type MediaKind = 'photos' | 'voice'

/** Files are known by name only: iOS moves the app's folder on update. */
export interface MediaFiles extends PhotoFiles {
  uri(kind: MediaKind, name: string): string
  exists(kind: MediaKind, name: string): boolean
  /** Copies into our folder; throws if it cannot be written, leaving nothing behind. */
  save(kind: MediaKind, name: string, sourceUri: string): Promise<void>
  remove(kind: MediaKind, name: string): Promise<void>
  list(kind: MediaKind): Promise<string[]>
  /** Deletes a temporary copy made by the camera, picker, resizer or recorder. */
  discard(uri: string): Promise<void>
  download(url: string, name: string): Promise<void>
  append(form: FormData, field: string, kind: MediaKind, name: string, filename: string, type: string): void
  /** As append, for a temporary file that is not kept. */
  appendTemp(form: FormData, field: string, uri: string, filename: string, type: string): void
}

export interface PickedAsset {
  uri: string
  takenAt?: string
}

export type PickResult =
  | { status: 'picked'; assets: PickedAsset[] }
  | { status: 'cancelled' }
  | { status: 'denied'; canAskAgain: boolean }

export interface Picker {
  camera(): Promise<PickResult>
  library(): Promise<PickResult>
  /** What the camera returned after Android killed the app, if anything. */
  pending(): Promise<PickedAsset[]>
}

export interface RenderedImage {
  uri: string
  width: number
  height: number
}

export interface Imaging {
  compress(uri: string): Promise<RenderedImage>
  flatten(originalUri: string, strokes: Stroke[]): Promise<RenderedImage>
}

export interface Recorder {
  permission(): Promise<'ok' | 'denied' | 'blocked'>
  start(): Promise<void>
  poll(): { seconds: number; level: number }
  stop(): Promise<{ uri: string; seconds: number }>
}

export type PhotoStep = 'site_details' | 'external_inspection' | 'room_inspection'
export type Visibility = 'customer' | 'technician' | 'office'

export interface PhotoTarget {
  step: PhotoStep
  category: string
  room_id?: string
  description?: string
}

export interface Stroke {
  tool: 'arrow' | 'circle' | 'pen'
  colour: string
  /** x, y and width are fractions of the original image's width. */
  width: number
  points: { x: number; y: number }[]
}

export interface PhotoView {
  id: string
  step: string
  category: string
  room_id?: string
  description: string
  visibility: Visibility
  uri: string
  originalUri: string
  width: number
  height: number
  taken_at?: string
  strokes: Stroke[]
  status: 'waiting' | 'uploading' | 'uploaded' | 'failed'
  error?: string
}

export type AddResult =
  | { status: 'added'; ids: string[] }
  | { status: 'cancelled' }
  | { status: 'denied'; canAskAgain: boolean }
  | { status: 'failed'; message: string }

export type VoiceTarget =
  | { kind: 'room'; roomId: string }
  | { kind: 'external' }
  | { kind: 'custom_defect'; defectId: string }
  /** Spoken to fill the form: a room, or the whole property. */
  | { kind: 'talk'; roomId?: string }

export interface VoiceNote {
  id: string
  target: VoiceTarget
  seconds: number
  status: 'waiting' | 'sending' | 'failed' | 'empty'
  error?: string
}

export interface Submission {
  state: 'none' | 'waiting' | 'sending' | 'stuck' | 'rejected' | 'sent'
  waitingFor: { answers: number; photos: number; voice: number }
  /** Why it is stuck, in plain English. */
  reason?: string
  /** Why the server rejected it. */
  checks: CheckItem[]
}

export class NetworkError extends Error {
  constructor() {
    super('No connection')
    this.name = 'NetworkError'
  }
}

export class AuthError extends Error {
  constructor(public kind: 'expired' | 'offline' | 'signed_out') {
    super(`Auth: ${kind}`)
    this.name = 'AuthError'
  }
}
