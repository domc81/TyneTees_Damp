import { Redirect, useLocalSearchParams } from 'expo-router'
import { Outside } from '@/components/stages/Outside'
import { Outstanding } from '@/components/stages/Outstanding'
import { Property } from '@/components/stages/Property'
import { Rooms } from '@/components/stages/Rooms'

export default function StageScreen() {
  const { id, stage } = useLocalSearchParams<{ id: string; stage: string }>()
  if (stage === 'property') return <Property id={id} />
  if (stage === 'outside') return <Outside id={id} />
  if (stage === 'rooms') return <Rooms id={id} />
  if (stage === 'whole' || stage === 'check') return <Outstanding id={id} stage={stage} />
  return <Redirect href={{ pathname: '/survey/[id]', params: { id } }} />
}
