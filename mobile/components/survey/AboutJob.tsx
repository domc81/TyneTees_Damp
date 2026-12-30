import { Navigation, Phone, StickyNote } from 'lucide-react-native'
import { StyleSheet, View } from 'react-native'
import { ListRow, Text } from '@/components/ui'
import type { Job } from '@/lib/types'
import { useTheme } from '@/theme'
import { Group } from './Group'
import { fullAddress } from './job'
import { useOpenLink } from './useOpenLink'

export function AboutJob({ job }: { job: Job }) {
  const { colors, radius, space, size } = useTheme()
  const { navigate, call } = useOpenLink()
  const address = fullAddress(job)
  const phone = job.customer?.phone
  const note = job.booking?.notes
  if (!job.reported_problem && !note && !phone && !address) return null
  return (
    <Group title="About this job">
      {job.reported_problem ? (
        <View style={{ gap: space.xs, padding: space.lg }}>
          <Text variant="overline" color="inkSubtle">
            Reported problem
          </Text>
          <Text>{job.reported_problem}</Text>
        </View>
      ) : null}
      {note ? (
        <View style={{ padding: space.md }}>
          <View style={{ gap: space.xs, padding: space.md, borderRadius: radius.md, backgroundColor: colors.sunken }}>
            <View style={[styles.head, { gap: space.sm }]}>
              <StickyNote size={size.icon.xs} color={colors.inkMuted} />
              <Text variant="overline" color="inkMuted">
                Office note
              </Text>
            </View>
            <Text>{note}</Text>
          </View>
        </View>
      ) : null}
      {phone ? (
        <ListRow title={phone} icon={Phone} onPress={() => call(phone)} accessibilityLabel={`Call ${phone}`} />
      ) : null}
      {address ? <ListRow title="Navigate" icon={Navigation} onPress={() => navigate(address)} /> : null}
    </Group>
  )
}

const styles = StyleSheet.create({ head: { flexDirection: 'row', alignItems: 'center' } })
