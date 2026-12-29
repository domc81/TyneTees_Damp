import type { CaptureV2 } from '@core'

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
  init?: { method?: string; headers?: Record<string, string>; body?: string; signal?: AbortSignal }
) => Promise<FetchResponse>

export interface SecureStore {
  get(key: string): Promise<string | null>
  set(key: string, value: string): Promise<void>
  remove(key: string): Promise<void>
}

export interface PhotoFiles {
  remove(uri: string): Promise<void>
  wipeAll(): Promise<void>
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
