'use client'

import { useEffect, useState } from 'react'
import DashboardHome from '@/components/dashboard/DashboardHome'
import Layout from '@/components/layout'
import { ProtectedRoute } from '@/components/ProtectedRoute'
import TodayHome from '@/components/today/TodayHome'
import { TodaySkeleton } from '@/components/today/Placeholders'
import { useAuth } from '@/context/AuthContext'

export default function HomePage() {
  const { session, profile, role, isLoading, mustChangePassword } = useAuth()
  // The profile arrives a moment after sign-in. If it never does, fall back to the old home.
  const awaitingProfile = !!session && !profile
  const [gaveUp, setGaveUp] = useState(false)

  useEffect(() => {
    if (!awaitingProfile) return
    const timer = setTimeout(() => setGaveUp(true), 5000)
    return () => clearTimeout(timer)
  }, [awaitingProfile])

  if (isLoading || (awaitingProfile && !gaveUp)) {
    return (
      <div className="min-h-screen p-4 lg:p-8">
        <TodaySkeleton />
      </div>
    )
  }

  if (session && !mustChangePassword && (role === 'admin' || role === 'office')) {
    return (
      <ProtectedRoute>
        <Layout>
          <TodayHome />
        </Layout>
      </ProtectedRoute>
    )
  }

  // Surveyors, and anyone signed out (DashboardHome's ProtectedRoute redirects).
  return <DashboardHome />
}
