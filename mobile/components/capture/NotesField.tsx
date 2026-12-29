import { Mic, Square } from 'lucide-react-native'
import { useState } from 'react'
import { Alert, Linking, TextInput, View } from 'react-native'
import { Button, Text, useToast } from '@/components/ui'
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
  return (
    <View style={{ gap: space.sm }}>
      <Text variant="bodyStrong">{label}</Text>
      <TextInput
        testID={testID}
        accessibilityLabel={label}
        value={text}
        onChangeText={setText}
        onBlur={flush}
        multiline
        textAlignVertical="top"
        placeholder={placeholder}
        placeholderTextColor={colors.inkMuted}
        selectionColor={colors.accent}
        maxFontSizeMultiplier={fontScale.body}
        style={[
          type.body,
          {
            minHeight: size.key * 2,
            borderRadius: radius.lg,
            padding: space.lg,
            color: colors.ink,
            backgroundColor: colors.sunken,
          },
        ]}
      />
      {voice ? <Voice {...voice} testID={testID} /> : null}
    </View>
  )
}

function Voice({ surveyId, target, testID }: { surveyId: string; target: VoiceTarget; testID: string }) {
  const { colors, radius, space } = useTheme()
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

  return (
    <View style={{ gap: space.sm }}>
      {recording ? (
        <View style={{ gap: space.sm }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <Text variant="numeralSmall" accessibilityLabel={`Recording, ${clock(seconds)}`}>
              {clock(seconds)}
            </Text>
            <View
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={{ flex: 1, height: space.md, borderRadius: radius.pill, backgroundColor: colors.sunken }}
            >
              <View
                style={{
                  width: `${Math.round(Math.min(1, Math.max(0.04, level)) * 100)}%`,
                  height: space.md,
                  borderRadius: radius.pill,
                  backgroundColor: colors.tone.red.solid,
                }}
              />
            </View>
          </View>
          <Button label="Finish" icon={Square} onPress={() => guard(stop())} testID={`${testID}-finish`} />
          <Button label="Cancel recording" variant="quiet" size={48} onPress={() => guard(cancel())} />
        </View>
      ) : (
        <Button label="Talk" icon={Mic} variant="secondary" onPress={talk} testID={`${testID}-talk`} />
      )}
      {blocked ? (
        <View style={{ gap: space.sm }}>
          <Text variant="label" accessibilityRole="alert">
            The app needs the microphone to record what you say.
          </Text>
          {blocked === 'blocked' ? (
            <Button label="Open settings" variant="secondary" size={48} onPress={() => void Linking.openSettings()} />
          ) : null}
        </View>
      ) : null}
      {notes.map((note) => (
        <View key={note.id} style={{ gap: space.xs }}>
          <Text variant="label" color="inkMuted">
            {note.status === 'failed'
              ? 'A recording could not be typed up. It is still on this phone.'
              : note.status === 'empty'
                ? 'Nothing was heard in this recording'
                : 'Saved. It will be typed up when there is signal.'}
          </Text>
          {note.status === 'failed' ? (
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <Button label="Try again" variant="secondary" size={48} onPress={() => guard(retry(note.id))} />
              <Button label="Remove" variant="quiet" size={48} onPress={() => remove(note.id)} />
            </View>
          ) : note.status === 'empty' ? (
            <Button label="Remove" variant="quiet" size={48} onPress={() => guard(discard(note.id))} />
          ) : null}
        </View>
      ))}
    </View>
  )
}
