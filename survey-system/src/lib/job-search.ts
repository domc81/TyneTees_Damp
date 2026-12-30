// Global job search: shapes and pure rules shared by the API route and the palette.

import { ENQUIRY_STATUS_LABELS } from '@/lib/status-labels'

export const MIN_QUERY = 2
export const MAX_QUERY = 80

/** A row of the search_jobs SQL function. */
export interface SearchRow {
  enquiry_id: string
  enquiry_number: string | null
  status: string
  client_name: string | null
  address: string | null
  city: string | null
  postcode: string | null
  survey_id: string | null
  project_number: string | null
}

export interface SearchResult {
  enquiry_id: string
  survey_id: string | null
  title: string
  detail: string
  job_number: string
  status_label: string
  href: string
}

export function toSearchResult(row: SearchRow, role: string): SearchResult {
  return {
    enquiry_id: row.enquiry_id,
    survey_id: row.survey_id,
    title: row.client_name?.trim() || 'No name',
    detail: [row.address, row.city, row.postcode].map((part) => part?.trim()).filter(Boolean).join(', '),
    job_number: row.project_number || row.enquiry_number || '',
    status_label: ENQUIRY_STATUS_LABELS[row.status] ?? '',
    href: role === 'surveyor' ? `/surveys/${row.survey_id}` : `/jobs/${row.enquiry_id}`,
  }
}

export const cleanQuery = (value: string) => value.replace(/\0/g, '').trim().slice(0, MAX_QUERY).trim()

/** Splits text into runs, marking the letters that match a typed word. */
export function highlight(text: string, query: string): { text: string; match: boolean }[] {
  const lower = text.toLowerCase()
  const marked = new Array<boolean>(text.length).fill(false)
  for (const word of query.toLowerCase().split(/\s+/).filter(Boolean)) {
    for (let at = lower.indexOf(word); at !== -1; at = lower.indexOf(word, at + word.length)) {
      marked.fill(true, at, at + word.length)
    }
  }
  const runs: { text: string; match: boolean }[] = []
  for (let i = 0; i < text.length; i++) {
    const last = runs[runs.length - 1]
    if (last && last.match === marked[i]) last.text += text[i]
    else runs.push({ text: text[i], match: marked[i] })
  }
  return runs
}

// Recently opened jobs, per person, on this device only.

export interface RecentJob {
  id: string
  title: string
  detail: string
  href: string
}

const RECENT_PREFIX = 'ttdp-recent-jobs:'
const RECENT_LIMIT = 5

export const addRecent = (list: RecentJob[], job: RecentJob): RecentJob[] =>
  [job, ...list.filter((other) => other.id !== job.id)].slice(0, RECENT_LIMIT)

// Storage can be blocked or full; recent jobs are a convenience, so that is not an error to show.
export function readRecent(profileId: string): RecentJob[] {
  try {
    const list = JSON.parse(localStorage.getItem(RECENT_PREFIX + profileId) ?? '[]')
    return Array.isArray(list) ? list.slice(0, RECENT_LIMIT) : []
  } catch {
    return []
  }
}

export function saveRecent(profileId: string, job: RecentJob): void {
  try {
    localStorage.setItem(RECENT_PREFIX + profileId, JSON.stringify(addRecent(readRecent(profileId), job)))
  } catch {}
}

export function clearRecent(): void {
  try {
    Object.keys(localStorage)
      .filter((key) => key.startsWith(RECENT_PREFIX))
      .forEach((key) => localStorage.removeItem(key))
  } catch {}
}
