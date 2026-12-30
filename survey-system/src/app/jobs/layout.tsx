import type { Metadata } from 'next'
import { RoleGuard } from '@/components/RoleGuard'

export const metadata: Metadata = {
  title: 'Review and send — Tyne Tees Damp Proofing',
}

export default function JobsLayout({ children }: { children: React.ReactNode }) {
  return <RoleGuard allowedRoles={['admin', 'office']}>{children}</RoleGuard>
}
