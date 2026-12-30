// "What was sent": the survey read back. Nothing here can change it.
import {
  FINDINGS,
  LIMITATION_ITEMS,
  PROPOSAL_ITEMS,
  describeValue,
  type CaptureRoom,
  type CaptureV2,
  type WorkField,
} from '@core'
import { Image } from 'expo-image'
import { Check, CloudUpload, TriangleAlert } from 'lucide-react-native'
import { StyleSheet, View } from 'react-native'
import { formatNumber } from '@/components/capture/format'
import { issueInfo, wallName } from '@/components/room/model'
import { Button, Card, StatStrip, Text } from '@/components/ui'
import type { PhotoView, Submission } from '@/lib/types'
import { useTheme } from '@/theme'
import { counts } from './model'
import { QuoteList } from './QuoteList'

const many = (n: number, one: string, more = `${one}s`) => (n ? `${n} ${n === 1 ? one : more}` : null)

export function stillGoing({ answers, photos, voice }: Submission['waitingFor']) {
  const parts = [many(photos, 'photo'), many(voice, 'voice note'), answers ? 'your answers' : null].filter(Boolean)
  return parts.length ? `Still to go: ${parts.join(', ')}.` : 'It will send when you have signal.'
}

function StatusCard({
  submission,
  onEdit,
  busy,
}: {
  submission: Submission
  onEdit: () => void
  busy: boolean
}) {
  const { colors, radius, space, size } = useTheme()
  const { state } = submission
  const tone = state === 'sent' ? 'green' : 'amber'
  const Icon = state === 'sent' ? Check : state === 'stuck' ? TriangleAlert : CloudUpload
  const title = {
    sent: 'Sent to the office',
    sending: 'Sending to the office',
    stuck: 'Not sent yet',
    waiting: 'Waiting to send',
    none: 'Waiting to send',
    rejected: 'Not sent yet',
  }[state]
  const detail =
    state === 'stuck' ? submission.reason : state === 'waiting' ? stillGoing(submission.waitingFor) : undefined
  return (
    <Card testID="send-status" tone={tone}>
      <View style={[styles.row, { gap: space.md }]}>
        <View
          style={[
            styles.disc,
            { width: size.tile, height: size.tile, borderRadius: radius.pill, backgroundColor: colors.tone[tone].solid },
          ]}
        >
          <Icon size={size.icon.lg} color={colors.scrimInk} strokeWidth={size.stroke + 0.5} />
        </View>
        <View style={[styles.fill, { gap: space.xxs }]}>
          <Text variant="bodyStrong" color={tone}>
            {title}
          </Text>
          {detail ? <Text variant="label">{detail}</Text> : null}
        </View>
      </View>
      {state === 'waiting' || state === 'stuck' ? (
        <Button testID="keep-editing" variant="quiet" size={48} label="Keep editing" loading={busy} onPress={onEdit} />
      ) : null}
    </Card>
  )
}

function answer(field: (typeof FINDINGS)['damp'][number], value: unknown) {
  if (field.kind === 'multi') {
    return (value as string[]).map((v) => field.options?.find((o) => o.value === v)?.label ?? v).join(', ')
  }
  return describeValue(field as unknown as WorkField, value as string | number | boolean)
}

function roomFacts(room: CaptureRoom): string[] {
  const found = room.issues.flatMap((issue) => {
    const values = (room.findings[issue] ?? {}) as Record<string, unknown>
    const said = FINDINGS[issue].flatMap((f) => {
      const value = values[f.field]
      if (value === undefined || value === '' || (Array.isArray(value) && !value.length)) return []
      return [`${f.label.replace(/\?$/, '')}: ${answer(f, value)}`]
    })
    const name = issueInfo(issue).label
    return said.length ? said.map((line) => `${name}. ${line}`) : [name]
  })
  const readings = room.walls.flatMap((wall) =>
    wall.readings.map(
      (r) => `${wallName(wall, wall.side)}: ${formatNumber(r.value)}% WME at ${formatNumber(r.height_m)} m`
    )
  )
  const rh = room.rh_reading !== undefined ? [`Relative humidity: ${formatNumber(room.rh_reading)}%`] : []
  return [...found, ...readings, ...rh]
}

function Words({ title, lines }: { title: string; lines: string[] }) {
  const { space } = useTheme()
  if (!lines.length) return null
  return (
    <View style={{ gap: space.md }}>
      <Text variant="heading" accessibilityRole="header">
        {title}
      </Text>
      <Card>
        {lines.map((line, i) => (
          <Text key={i}>{line}</Text>
        ))}
      </Card>
    </View>
  )
}

const picked = (items: { id: string; label: string }[], ids: string[]) =>
  items.filter((i) => ids.includes(i.id)).map((i) => i.label)

export function Review({
  capture,
  photos,
  submission,
  onEdit,
  busy,
}: {
  capture: CaptureV2
  photos: PhotoView[]
  submission: Submission
  onEdit: () => void
  busy: boolean
}) {
  const { colors, radius, space, size, gap } = useTheme()
  const across = space.giant + space.xxxl
  const notes = [
    ...capture.rooms.flatMap((r) => (r.notes ? [`${r.name}: ${r.notes}`] : [])),
    ...(capture.external.notes ? [`Outside: ${capture.external.notes}`] : []),
  ]
  return (
    <View style={{ gap: gap.group }}>
      <StatusCard submission={submission} onEdit={onEdit} busy={busy} />
      <StatStrip items={counts(capture, photos)} />
      <QuoteList capture={capture} title="Work to be quoted" />
      {capture.rooms.map((room) => (
        <Words key={room.id} title={`${room.name} findings`} lines={roomFacts(room)} />
      ))}
      {photos.length ? (
        <View style={{ gap: space.md }}>
          <Text variant="heading" accessibilityRole="header">
            Photos
          </Text>
          <View style={[styles.wrap, { gap: space.sm }]}>
            {photos.map((photo) => (
              <View
                key={photo.id}
                testID={`sent-photo-${photo.id}`}
                accessible
                accessibilityRole="image"
                accessibilityLabel={photo.description || 'Photo'}
                style={[
                  styles.clip,
                  {
                    width: across,
                    height: across,
                    borderRadius: radius.md,
                    borderWidth: size.hairline,
                    borderColor: colors.hairline,
                    backgroundColor: colors.sunken,
                  },
                ]}
              >
                <Image source={{ uri: photo.uri }} contentFit="cover" style={StyleSheet.absoluteFill} />
              </View>
            ))}
          </View>
        </View>
      ) : null}
      <Words title="Proposal items" lines={picked(PROPOSAL_ITEMS, capture.proposal_items)} />
      <Words title="Limitations" lines={picked(LIMITATION_ITEMS, capture.limitations)} />
      <Words title="Comments" lines={capture.comments ? [capture.comments] : []} />
      <Words title="Notes" lines={notes} />
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  disc: { alignItems: 'center', justifyContent: 'center' },
  clip: { overflow: 'hidden' },
  fill: { flex: 1 },
})
