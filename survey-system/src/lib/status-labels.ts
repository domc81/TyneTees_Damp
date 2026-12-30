// ============================================================================
// Job stage names. The only place they are written: every screen reads this map.
//
// Activity rows store raw status slugs in their titles ("Status changed from
// awaiting_payment to booked") so the data stays machine-parseable. Map slugs
// to display labels at render time — this also fixes historic rows.
// ============================================================================

export const ENQUIRY_STATUS_LABELS: Record<string, string> = {
  new: 'New',
  awaiting_payment: 'Awaiting payment',
  booked: 'Booked',
  survey_complete: 'Surveyed',
  sent: 'Sent',
  won: 'Won',
  closed: 'Handed over',
  on_hold: 'On hold',
  lost: 'Lost',
  // Legacy statuses that may still appear in old activity rows
  contacted: 'Contacted',
  survey_booked: 'Booked',
  completed: 'Completed',
  handed_over: 'Handed over',
}

/**
 * Rewrites the stored titles this app writes into words for the screen. Each
 * pattern is anchored: a blanket replacement would corrupt ordinary words like
 * "sent" or "new" in other titles.
 */
export function humanizeActivityTitle(title: string): string {
  return title
    .replace(
      /^Status changed from (\S+) to (\S+)$/,
      (_match, from: string, to: string) =>
        `Status changed from ${ENQUIRY_STATUS_LABELS[from] ?? from} to ${ENQUIRY_STATUS_LABELS[to] ?? to}`
    )
    // Rows written before the pipeline object was called a job
    .replace(/^Enquiry (?=\S+ created for |assigned to )/, 'Job ')
}
