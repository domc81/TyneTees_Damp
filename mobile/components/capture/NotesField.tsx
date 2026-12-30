import { CloudUpload, Clock, Mic, MicOff, Square, TriangleAlert, X } from 'lucide-react-native'
import { useState } from 'react'
import { Alert, Linking, TextInput, View } from 'react-native'
import { Button, Card, IconButton, Numeral, Text, useToast } from '@/components/ui'
import { useVoice } from '@/lib/app'
import type { VoiceTarget } from '@/lib/types'
import { useTheme } from '@/theme'
import { useDraft } from './useDraft'

export type NotesFieldProps = {
  label: string
  placeholder: string
  value: string
  onChange: (value: string) => void
  voice?: { surveyId: string; target: VoiceTarget }
  testID?: string
}

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

export function NotesField({ label, placeholder, value, onChange, voice, testID = 'notes' }: NotesFieldProps) {
  const { colors, radius, space, size, type, fontScale } = useTheme()
  const { text, setText, flush } = useDraft(value, onChange)
  const [focused, setFocused] = useState(false)
  const edge = focused ? size.stroke : size.hairline
  return (
    <View style={{ gap: space.sm }}>
      <Text variant="label" color="inkMuted">
        {label}
      </Text>
      <TextInput
        testID={testID}
        accessibilityLabel={label}
        value={text}
        onChangeText={setText}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false)
          flush()
        }}
        multiline
        textAlignVertical="top"
        placeholder={placeholder}
        placeholderTextColor={colors.inkSubtle}
        selectionColor={colors.accent}
        maxFontSizeMultiplier={fontScale.body}
        style={[
          type.body,
          {
            minHeight: size.key * 2,
            borderRadius: radius.md,
            borderWidth: edge,
            borderColor: focused ? colors.accent : colors.border,
            // The text stays put as the border thickens
            padding: space.lg - edge,
            color: colors.ink,
            backgroundColor: colors.surface,
            boxShadow: focused ? `0px 0px 0px 4px ${colors.focusRing}` : undefined,
          },
        ]}
      />
      {voice ? <Voice {...voice} testID={testID} /> : null}
    </View>
  )
}

const NOTE = {
  waiting: { icon: Clock, text: 'Saved. It will be typed up when there is signal.' },
  sending: { icon: CloudUpload, text: 'Saved. It will be typed up when there is signal.' },
  failed: { icon: TriangleAlert, text: 'A recording could not be typed up. It is still on this phone.' },
  empty: { icon: MicOff, text: 'Nothing was heard in this recording' },
}

function Voice({ surveyId, target, testID }: { surveyId: string; target: VoiceTarget; testID: string }) {
  const { colors, radius, space, size } = useTheme()
  const toast = useToast()
  const { recording, seconds, level, start, stop, cancel, notes, retry, discard } = useVoice(surveyId, target)
  const [blocked, setBlocked] = useState<'denied' | 'blocked'>()
  const guard = (work: Promise<unknown>) =>
    void work.catch(() =>
      toast.show({ message: 'That could not be saved. Check the phone has free space.', tone: 'error' })
    )

  // Without this, a recording the server never accepts would hold the survey up for good.
  const remove = (id: string) =>
    Alert.alert('Remove this recording?', 'What you said in it will be lost.', [
      { text: 'Keep it', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => guard(discard(id)) },
    ])

  const talk = async () => {
    const result = await start().catch(() => 'failed' as const)
    setBlocked(result === 'blocked' || result === 'denied' ? result : undefined)
    if (result === 'failed') toast.show({ message: 'Recording could not start. Try again.', tone: 'error' })
  }

  // The newest recording reports where the dictate button is, so it is seen without scrolling
  const latest = notes.at(-1)
  const earlier = notes.slice(0, -1)

  const noteCard = (note: (typeof notes)[number], talkButton?: boolean) => {
    const { icon: Icon, text } = NOTE[note.status]
    return (
      <Card key={note.id} variant="inset" padding="md">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <Icon size={size.icon.md} color={note.status === 'failed' ? colors.tone.amber.solid : colors.inkMuted} />
          <Text variant="label" color="inkMuted" style={{ flex: 1 }}>
            {text}
          </Text>
          {talkButton ? <IconButton icon={Mic} label="Dictate a note" onPress={talk} testID={`${testID}-talk`} /> : null}
        </View>
        {note.status === 'failed' ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            <Button label="Try again" variant="outline" size={48} onPress={() => guard(retry(note.id))} />
            <Button label="Remove" variant="quiet" size={48} onPress={() => remove(note.id)} />
          </View>
        ) : note.status === 'empty' ? (
          <Button label="Remove" variant="quiet" size={48} onPress={() => guard(discard(note.id))} />
        ) : null}
      </Card>
    )
  }

  return (
    <View style={{ gap: space.sm }}>
      {recording ? (
        <View
          testID={`${testID}-recording`}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: space.sm,
            minHeight: size.key,
            padding: space.sm,
            borderRadius: radius.lg,
            backgroundColor: colors.accentSoft,
          }}
        >
          <View
            style={{
              width: size.tile,
              height: size.tile,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: radius.pill,
              backgroundColor: colors.accentFill,
            }}
          >
            <Mic size={size.icon.md} color={colors.onAccent} />
          </View>
          <Numeral value={clock(seconds)} roll={false} accessibilityLabel={`Recording, ${clock(seconds)}`} />
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={{ flex: 1, height: space.sm, borderRadius: radius.pill, backgroundColor: colors.surface }}
          >
            <View
              style={{
                width: `${Math.round(Math.min(1, Math.max(0.04, level)) * 100)}%`,
                height: space.sm,
                borderRadius: radius.pill,
                backgroundColor: colors.accent,
              }}
            />
          </View>
          <Button
            label="Finish"
            variant="outline"
            icon={Square}
            size={48}
            onPress={() => guard(stop())}
            testID={`${testID}-finish`}
            style={{ paddingHorizontal: space.md }}
          />
          <IconButton
            icon={X}
            label="Cancel recording"
            onPress={() => guard(cancel())}
            style={{ width: size.targetSm, height: size.targetSm }}
          />
        </View>
      ) : latest ? (
        noteCard(latest, true)
      ) : (
        <Button label="Dictate a note" icon={Mic} variant="secondary" onPress={talk} testID={`${testID}-talk`} />
      )}
      {blocked ? (
        <Card variant="inset" padding="md">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <MicOff size={size.icon.lg} color={colors.inkMuted} />
            <Text variant="label" accessibilityRole="alert" style={{ flex: 1 }}>
              The app needs the microphone to record what you say.
            </Text>
          </View>
          {blocked === 'blocked' ? (
            <Button label="Open settings" variant="outline" size={48} onPress={() => void Linking.openSettings()} />
          ) : null}
        </Card>
      ) : null}
      {earlier.map((note) => noteCard(note))}
    </View>
  )
}
