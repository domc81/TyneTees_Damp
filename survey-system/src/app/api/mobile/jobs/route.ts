import { mobileRoute } from '@/lib/mobile-auth'
import { listJobs } from '@/lib/mobile-surveys'

export const dynamic = 'force-dynamic'

export const GET = mobileRoute(async (_request, { service, profile }) => ({
  jobs: await listJobs(service, profile),
}))
