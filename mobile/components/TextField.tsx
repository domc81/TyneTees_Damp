import { Eye, EyeOff } from 'lucide-react-native'
import { useState, type Ref } from 'react'
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native'
import { Text } from '@/components/ui'
import { useTheme } from '@/theme'

export type TextFieldProps = TextInputProps & {
  label: string
  /** Hides the text and offers a show/hide control */
  password?: boolean
  hideLabel?: boolean
  ref?: Ref<TextInput>
}

export function TextField({ label, password, hideLabel, style, onFocus, onBlur, ref, ...rest }: TextFieldProps) {
  const { colors, radius, space, size, type, fontScale } = useTheme()
  const [focused, setFocused] = useState(false)
  const [shown, setShown] = useState(false)
  const Icon = shown ? EyeOff : Eye
  return (
    <View style={{ gap: space.sm }}>
      {hideLabel ? null : <Text variant="label">{label}</Text>}
      <View
        style={[
          styles.box,
          {
            minHeight: size.target,
            borderRadius: radius.md,
            borderWidth: size.stroke,
            borderColor: focused ? colors.accent : 'transparent',
            backgroundColor: colors.sunken,
          },
        ]}
      >
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          placeholderTextColor={colors.inkMuted}
          selectionColor={colors.accent}
          maxFontSizeMultiplier={fontScale.body}
          secureTextEntry={password && !shown}
          {...rest}
          onFocus={(e) => {
            setFocused(true)
            onFocus?.(e)
          }}
          onBlur={(e) => {
            setFocused(false)
            onBlur?.(e)
          }}
          style={[
            styles.input,
            { fontSize: type.body.fontSize, color: colors.ink, paddingHorizontal: space.lg },
            style,
          ]}
        />
        {password ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={shown ? 'Hide password' : 'Show password'}
            onPress={() => setShown(!shown)}
            style={[styles.reveal, { width: size.targetSm, height: size.targetSm }]}
          >
            <Icon size={size.icon.lg} color={colors.inkMuted} />
          </Pressable>
        ) : null}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center' },
  input: { flex: 1, alignSelf: 'stretch' },
  reveal: { alignItems: 'center', justifyContent: 'center' },
})
