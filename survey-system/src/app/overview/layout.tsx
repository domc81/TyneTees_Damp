import type { Metadata } from 'next'
import { RoleGuard } from '@/components/RoleGuard'

export const metadata: Metadata = {
  title: 'Overview — Tyne Tees Damp Proofing',
}

export default function OverviewLayout({ children }: { children: React.ReactNode }) {
  return <RoleGuard allowedRoles={['admin', 'office']}>{children}</RoleGuard>
}
