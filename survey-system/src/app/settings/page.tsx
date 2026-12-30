'use client'

import Link from 'next/link'
import {
  Settings,
  Database,
  Bell,
  Building2,
  ChevronRight,
} from 'lucide-react'
import { ProtectedRoute } from '@/components/ProtectedRoute'
import Layout from '@/components/layout'
import { useAuth } from '@/context/AuthContext'

const settingsSections = [
  {
    id: 'admin',
    title: 'Admin',
    description: 'Prices, team, availability and setup',
    icon: Database,
    href: '/admin',
    color: 'text-purple-400',
    bgColor: 'bg-purple-500/10',
  },
  {
    id: 'company',
    title: 'Company Profile',
    description: 'Update company name, logo, and contact details',
    icon: Building2,
    href: '/settings/company',
    color: 'text-blue-400',
    bgColor: 'bg-blue-500/10',
  },
  {
    id: 'notifications',
    title: 'Notifications',
    description: 'Email alerts and notification preferences',
    icon: Bell,
    href: '/settings/notifications',
    color: 'text-amber-400',
    bgColor: 'bg-amber-500/10',
  },
]

export default function SettingsIndexPage() {
  const { isAdmin, isOffice } = useAuth()
  const sections = settingsSections.filter((s) => s.id !== 'admin' || isAdmin || isOffice)

  return (
    <ProtectedRoute>
      <Layout>
        <div className="space-y-6">
          {/* Page Header */}
          <div>
            <h2 className="text-2xl font-bold text-white flex items-center gap-3">
              <Settings className="w-6 h-6 text-brand-400" />
              Settings
            </h2>
            <p className="text-sm text-white/60 mt-1">System configuration and preferences</p>
          </div>

          {/* Settings Sections */}
          <div className="space-y-3">
            {sections.map((section) => {
              const Icon = section.icon
              return (
                <Link
                  key={section.id}
                  href={section.href}
                  className="section-card p-5 flex items-center gap-4 transition-all duration-200 hover:shadow-md group"
                >
                  <div className={`p-3 rounded-xl ${section.bgColor}`}>
                    <Icon className={`w-6 h-6 ${section.color}`} />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-3">
                      <h3 className="font-semibold text-white group-hover:text-brand-300 transition-colors">
                        {section.title}
                      </h3>
                    </div>
                    <p className="text-sm text-white/50 mt-0.5">{section.description}</p>
                  </div>
                  <ChevronRight className="w-5 h-5 text-white/30 group-hover:text-brand-400 transition-colors" />
                </Link>
              )
            })}
          </div>
        </div>
      </Layout>
    </ProtectedRoute>
  )
}
