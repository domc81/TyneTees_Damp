import { Mic, Square } from 'lucide-react-native'
import { StyleSheet } from 'react-native'
import { PressableScale } from '@/components/ui'
import { useTheme } from '@/theme'
import { useTalkScreen } from './Talk'

// A finger that drifts while talking must not end the recording
const KEEP = { top: 2000, bottom: 2000, left: 2000, right: 2000 }

/** Hold to talk; tap to talk until tapped again. Sits beside the screen's primary button. */
export function TalkButton() {
  const { phase, held, pressIn, pressOut, activate, toggle } = useTalkScreen()
  const { colors, radius, size } = useTheme()
  const recording = phase === 'recording'
  const Icon = recording && !held ? Square : Mic
  return (
    <PressableScale
      testID="talk"
      accessibilityRole="button"
      accessibilityLabel={recording ? 'Finish talking' : 'Talk it through'}
      accessibilityHint={recording ? undefined : 'Hold while you talk, or tap once to start and again to finish'}
      accessibilityActions={[{ name: 'talk', label: recording ? 'Finish talking' : 'Start talking' }]}
      onAccessibilityAction={(e) => e.nativeEvent.actionName === 'talk' && toggle()}
      onPressIn={pressIn}
      onPressOut={pressOut}
      onPress={activate}
      pressRetentionOffset={KEEP}
      style={[
        styles.button,
        {
          width: size.target,
          height: size.target,
          borderRadius: radius.lg,
          borderWidth: size.border,
          borderColor: recording || held ? colors.accentFill : colors.borderStrong,
          backgroundColor: recording || held ? colors.accentFill : colors.surface,
        },
      ]}
    >
      <Icon size={size.icon.lg} color={recording || held ? colors.onAccent : colors.ink} />
    </PressableScale>
  )
}

const styles = StyleSheet.create({ button: { alignItems: 'center', justifyContent: 'center' } })
