import { Navigation, Phone } from 'lucide-react-native'
import { View } from 'react-native'
import { ListRow, Text } from '@/components/ui'
import type { Job } from '@/lib/types'
import { useTheme } from '@/theme'
import { Group } from './Group'
import { fullAddress } from './job'
import { useOpenLink } from './useOpenLink'

function Note({ label, text }: { label: string; text: string }) {
  const { space } = useTheme()
  return (
    <View style={{ gap: space.xs, padding: space.lg }}>
      <Text variant="caption" color="inkMuted">
        {label}
      </Text>
      <Text>{text}</Text>
    </View>
  )
}

export function AboutJob({ job }: { job: Job }) {
  const { navigate, call } = useOpenLink()
  const address = fullAddress(job)
  const phone = job.customer?.phone
  const note = job.booking?.notes
  if (!job.reported_problem && !note && !phone && !address) return null
  return (
    <Group title="About this job">
      {job.reported_problem ? <Note label="Reported problem" text={job.reported_problem} /> : null}
      {note ? <Note label="Office note" text={note} /> : null}
      {phone ? (
        <ListRow title={phone} icon={Phone} onPress={() => call(phone)} accessibilityLabel={`Call ${phone}`} />
      ) : null}
      {address ? <ListRow title="Navigate" icon={Navigation} onPress={() => navigate(address)} /> : null}
    </Group>
  )
}
