import { extractProposals } from '@/lib/mobile-assistant'
import { mobileRoute } from '@/lib/mobile-auth'

export const dynamic = 'force-dynamic'

export const POST = mobileRoute(async (request, user) => extractProposals(request, user))
