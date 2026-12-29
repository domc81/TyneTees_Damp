import { mobileRoute } from '@/lib/mobile-auth'

export const dynamic = 'force-dynamic'

export const GET = mobileRoute(async (_request, { profile }) => {
  const { id, display_name, email, role, is_surveyor, must_change_password } = profile
  return { profile: { id, display_name, email, role, is_surveyor, must_change_password } }
})
