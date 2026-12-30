'use client'

import Layout from '@/components/layout'
import { ProtectedRoute } from '@/components/ProtectedRoute'
import ReviewScreen from '@/components/review/ReviewScreen'

export default function ReviewPage({ params }: { params: { id: string } }) {
  return (
    <ProtectedRoute>
      <Layout>
        <ReviewScreen key={params.id} enquiryId={params.id} />
      </Layout>
    </ProtectedRoute>
  )
}
