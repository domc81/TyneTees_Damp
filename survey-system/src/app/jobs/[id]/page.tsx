'use client'

import JobScreen from '@/components/job/JobScreen'
import Layout from '@/components/layout'
import { ProtectedRoute } from '@/components/ProtectedRoute'

export default function JobPage({ params }: { params: { id: string } }) {
  return (
    <ProtectedRoute>
      <Layout>
        <JobScreen key={params.id} enquiryId={params.id} />
      </Layout>
    </ProtectedRoute>
  )
}
