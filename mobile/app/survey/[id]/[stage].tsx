import { Redirect, useLocalSearchParams } from 'expo-router'
import { Check } from '@/components/stages/Check'
import { Outside } from '@/components/stages/Outside'
import { Property } from '@/components/stages/Property'
import { Rooms } from '@/components/stages/Rooms'
import { Whole } from '@/components/stages/Whole'
import { useSurvey } from '@/lib/app'

export default function StageScreen() {
  const { id, stage } = useLocalSearchParams<{ id: string; stage: string }>()
  const { readOnly } = useSurvey(id)
  // Check submits, so it leaves for the sent screen itself
  if (stage === 'check') return <Check id={id} />
  if (readOnly) return <Redirect href={{ pathname: '/survey/[id]/sent', params: { id } }} />
  if (stage === 'property') return <Property id={id} />
  if (stage === 'outside') return <Outside id={id} />
  if (stage === 'rooms') return <Rooms id={id} />
  if (stage === 'whole') return <Whole id={id} />
  return <Redirect href={{ pathname: '/survey/[id]', params: { id } }} />
}
