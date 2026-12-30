'use client'

import Layout from '@/components/layout'
import { ProtectedRoute } from '@/components/ProtectedRoute'
import SetupList from '@/components/setup/SetupList'

export default function SetupPage() {
  return (
    <ProtectedRoute>
      <Layout>
        <SetupList />
      </Layout>
    </ProtectedRoute>
  )
}
