import type { IssueType } from '../../../types/survey-wizard.types'
import { condensation } from './condensation'
import { damp } from './damp'
import { property } from './property'
import { timber } from './timber'
import type {
  CatalogueModule,
  Discriminator,
  FindingField,
  IfaceId,
  StructuralBinding,
  WorkItem,
} from './types'
import { woodworm } from './woodworm'

export * from './types'

const MODULES: CatalogueModule[] = [damp, condensation, timber, woodworm, property]

export const CATALOGUE: WorkItem[] = MODULES.flatMap((m) => m.items)

export const FINDINGS: Record<IssueType, FindingField[]> = {
  damp: damp.findings,
  condensation: condensation.findings,
  timber_decay: timber.findings,
  woodworm: woodworm.findings,
}

export const DISCRIMINATORS: Discriminator[] = MODULES.flatMap((m) => m.discriminators)

export const STRUCTURAL: StructuralBinding[] = MODULES.flatMap((m) => m.structural)

export function getItem(id: string): WorkItem | undefined {
  return CATALOGUE.find((item) => item.id === id)
}

export function itemsForIssue(issue: IssueType): WorkItem[] {
  return CATALOGUE.filter((item) => item.issue === issue)
}

export function propertyItems(): WorkItem[] {
  return CATALOGUE.filter((item) => item.issue === 'property')
}

export interface Binding {
  binding: string // `<iface>.<field>`
  via: string
}

/** Every binding declared by the catalogue, NOT de-duplicated. */
export function allBindings(): Binding[] {
  const out: Binding[] = []
  const add = (iface: IfaceId, field: string, via: string) =>
    out.push({ binding: `${iface}.${field}`, via })

  for (const item of CATALOGUE) {
    for (const f of item.fields) add(f.iface ?? item.iface, f.field, `field:${item.id}`)
    if (item.onField) add(item.iface, item.onField, `onField:${item.id}`)
  }
  for (const d of DISCRIMINATORS) {
    add(d.iface, d.field, 'discriminator')
    if (d.gateField) add(d.iface, d.gateField, `gate:${d.field}`)
  }
  for (const [issue, fields] of Object.entries(FINDINGS) as [IssueType, FindingField[]][]) {
    for (const f of fields) add(issue, f.field, `finding:${issue}`)
  }
  for (const s of STRUCTURAL) add(s.iface, s.field, `structural:${s.to}`)
  return out
}
