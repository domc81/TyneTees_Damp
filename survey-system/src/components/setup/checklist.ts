// What still needs setting up, worked out from real rows each time. Pure.

export interface SetupItem {
  id: string
  label: string
  done: boolean
  detail: string
  href: string
}

export interface SetupFacts {
  company: {
    name: string | null
    trading_name: string | null
    phone_primary: string | null
    email_primary: string | null
    registered_address_line1: string | null
    logo_url: string | null
    terms_and_conditions: string | null
  } | null
  locations: number
  surveyorIds: string[]
  surveyorIdsWithHours: string[]
  emailSettings: Record<string, string | null>
  labourRate: number
  zeroPricedMaterials: number
}

const filled = (v: string | null | undefined) => !!v?.trim()

export function buildChecklist(f: SetupFacts): SetupItem[] {
  const c = f.company
  const withHours = new Set(f.surveyorIdsWithHours)
  const sender = f.emailSettings.email_mode === 'custom' ? 'custom_from_email' : 'platform_from_email'
  const item = (id: string, label: string, href: string, done: boolean, yes: string, no: string): SetupItem => ({
    id,
    label,
    href,
    done,
    detail: done ? yes : no,
  })

  return [
    item('company', 'Company details', '/settings/company',
      !!c && (filled(c.name) || filled(c.trading_name)) && filled(c.phone_primary) && filled(c.email_primary) && filled(c.registered_address_line1),
      'Name, address, phone and email are filled in.', 'Add the company name, address, phone and email.'),
    item('logo', 'Logo', '/settings/company', filled(c?.logo_url),
      'Your logo is on quotes and reports.', 'Upload a logo for quotes and reports.'),
    item('locations', 'Office locations', '/settings/company', f.locations > 0,
      'At least one location is listed.', 'Add the places you work from.'),
    item('surveyor', 'Surveyors', '/admin/team', f.surveyorIds.length > 0,
      'At least one person can be booked for surveys.', 'Mark at least one team member as a surveyor.'),
    item('hours', 'Working hours', '/admin/availability',
      f.surveyorIds.length > 0 && f.surveyorIds.every((id) => withHours.has(id)),
      'Every surveyor has working hours.', 'Set working hours for every surveyor.'),
    item('email', 'Email sending', '/settings/notifications', filled(f.emailSettings[sender]),
      'A sending address is set.', 'Set the address your emails are sent from.'),
    item('prices', 'Prices', '/admin/prices', f.labourRate > 0 && f.zeroPricedMaterials === 0,
      'The labour rate and materials all have a price.', 'Give the labour rate and every material a price.'),
    item('terms', 'Terms and conditions', '/settings/company', filled(c?.terms_and_conditions),
      'Your terms are added.', 'Add the terms that go with a quote.'),
  ]
}
