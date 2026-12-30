'use client'

import Layout from '@/components/layout'
import PriceBook from '@/components/prices/PriceBook'
import { ProtectedRoute } from '@/components/ProtectedRoute'

export default function PriceBookPage() {
  return (
    <ProtectedRoute>
      <Layout>
        <PriceBook />
      </Layout>
    </ProtectedRoute>
  )
}
