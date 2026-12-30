import type { TaskKey } from '@/lib/today-rules'

export const GROUPS: { title: string; keys: TaskKey[] }[] = [
  { title: 'Take payment', keys: ['fee'] },
  { title: 'Quotes running out', keys: ['expiring'] },
  { title: 'Ready to send', keys: ['review_send'] },
  { title: 'Chase', keys: ['chase_viewed', 'chase_unviewed'] },
  { title: 'Hand over', keys: ['handover'] },
  { title: 'Book a survey', keys: ['book'] },
]
