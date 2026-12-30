'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import Layout from '@/components/layout'
import { ProtectedRoute } from '@/components/ProtectedRoute'
import { loadPriceBook } from '@/components/prices/load'
import { useSetup } from '@/components/setup/useSetup'
import { focusRing, plural } from '@/components/today/format'
import { useAuth } from '@/context/AuthContext'
import { formatPrice, isUsed, LABOUR_RATE } from '@/lib/price-book'

interface Entry {
  title: string
  href: string
  detail: string
}

function Row({ title, href, detail }: Entry) {
  return (
    <li>
      <Link href={href} className={`flex min-h-16 items-center gap-4 rounded py-3 hover:bg-white/5 ${focusRing}`}>
        <span className="min-w-0 flex-1">
          <span className="block text-base font-medium text-white">{title}</span>
          <span className="block text-sm text-white/60">{detail}</span>
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-white/60" aria-hidden="true" />
      </Link>
    </li>
  )
}

/** The two live facts under Price book. Left out if they cannot be read; the link still works. */
function usePriceFacts() {
  const [facts, setFacts] = useState<{ rate: number; materials: number } | null>(null)
  useEffect(() => {
    loadPriceBook()
      .then((data) =>
        setFacts({
          rate: data.config[LABOUR_RATE.key],
          materials: data.materials.filter((m) => isUsed(m, data.used)).length,
        })
      )
      .catch((err) => console.error('Price facts failed:', err))
  }, [])
  return facts
}

function AdminHome() {
  const { isAdmin } = useAuth()
  const facts = usePriceFacts()
  const { items } = useSetup()

  const rows: Entry[] = [
    ...(isAdmin ? [{ title: 'Team', href: '/admin/team', detail: 'Who can sign in and what they can do' }] : []),
    { title: 'Availability', href: '/admin/availability', detail: 'When surveyors can be booked' },
    { title: 'Company', href: '/settings/company', detail: 'Name, logo, addresses and terms' },
    { title: 'Notifications', href: '/settings/notifications', detail: 'Emails and alerts' },
    {
      title: 'Setup',
      href: '/admin/setup',
      detail: items ? `${items.filter((i) => i.done).length} of ${items.length} done` : 'What still needs setting up',
    },
  ]

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-2xl font-semibold tracking-tight text-white">Admin</h1>

      <Link href="/admin/prices" className={`mt-4 flex items-end justify-between gap-4 rounded border-y border-white/10 py-6 hover:bg-white/5 ${focusRing}`}>
        <span className="min-w-0">
          <span className="block text-lg font-semibold text-white">Price book</span>
          {facts ? (
            <>
              <span className="mt-2 block text-white">
                <span className="text-5xl font-semibold tabular-nums tracking-tighter">{formatPrice(facts.rate)}</span>{' '}
                <span className="text-lg font-medium">an hour</span>
              </span>
              <span className="mt-1 block text-sm text-white/70">
                Labour rate, markups and {facts.materials} {plural(facts.materials, 'material', 'materials')}
              </span>
            </>
          ) : (
            <span className="mt-1 block text-sm text-white/70">Labour rate, markups and material prices</span>
          )}
        </span>
        <ChevronRight className="h-5 w-5 shrink-0 text-white/60" aria-hidden="true" />
      </Link>

      <ul className="divide-y divide-white/10">
        {rows.map((row) => (
          <Row key={row.href} {...row} />
        ))}
      </ul>

      {isAdmin && (
        <details className="mt-8 border-t border-white/10">
          <summary className={`flex min-h-11 cursor-pointer items-center rounded text-sm text-white/70 ${focusRing}`}>Advanced</summary>
          <ul className="divide-y divide-white/10">
            <Row title="All rates" href="/admin/rates" detail="Every rate, including travel and contractor figures" />
            <Row title="All materials" href="/admin/materials" detail="Add, edit or switch off materials" />
            <Row title="Costing templates" href="/admin/costing" detail="How each line of a quote is worked out" />
          </ul>
        </details>
      )}
    </div>
  )
}

export default function AdminPage() {
  return (
    <ProtectedRoute>
      <Layout>
        <AdminHome />
      </Layout>
    </ProtectedRoute>
  )
}
