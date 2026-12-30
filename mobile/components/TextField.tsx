import { Eye, EyeOff, OctagonAlert, X, type LucideIcon } from 'lucide-react-native'
import { useState, type Ref } from 'react'
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native'
import { Text } from '@/components/ui'
import { useTheme } from '@/theme'

export type TextFieldProps = TextInputProps & {
  label: string
  /** Hides the text and offers a show/hide control */
  password?: boolean
  hideLabel?: boolean
  error?: string
  /** Leading icon, e.g. for search */
  icon?: LucideIcon
  /** Offers a button that empties the field through onChangeText */
  clearable?: boolean
  ref?: Ref<TextInput>
}

export function TextField(props: TextFieldProps) {
  const { label, password, hideLabel, error, icon: Leading, clearable, style, onFocus, onBlur, ref, ...rest } = props
  const { colors, radius, space, size, type, fontScale } = useTheme()
  const [focused, setFocused] = useState(false)
  const [shown, setShown] = useState(false)
  const Reveal = shown ? EyeOff : Eye
  const borderWidth = error || focused ? size.stroke : size.hairline
  const inset = space.lg - borderWidth
  const trailing = [styles.trailing, { width: size.targetSm, height: size.targetSm }]
  return (
    <View style={{ gap: space.sm }}>
      {hideLabel ? null : (
        <Text variant="label" color="inkMuted">
          {label}
        </Text>
      )}
      <View
        collapsable={false}
        style={[
          styles.box,
          {
            minHeight: size.target,
            borderRadius: radius.md,
            borderWidth,
            borderColor: error ? colors.tone.red.solid : focused ? colors.accent : colors.border,
            backgroundColor: colors.surface,
            boxShadow: focused ? `0px 0px 0px 4px ${colors.focusRing}` : undefined,
          },
        ]}
      >
        {Leading ? (
          <View style={{ paddingLeft: inset }}>
            <Leading size={size.icon.md} color={colors.inkMuted} />
          </View>
        ) : null}
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          placeholderTextColor={colors.inkSubtle}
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
            { fontFamily: type.body.fontFamily, fontSize: type.body.fontSize, color: colors.ink, paddingHorizontal: Leading ? space.md : inset },
            rest.multiline && { paddingVertical: space.md },
            style,
          ]}
        />
        {clearable && rest.value ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Clear ${label}`}
            onPress={() => rest.onChangeText?.('')}
            style={trailing}
          >
            <X size={size.icon.md} color={colors.inkMuted} />
          </Pressable>
        ) : null}
        {password ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={shown ? 'Hide password' : 'Show password'}
            onPress={() => setShown(!shown)}
            style={trailing}
          >
            <Reveal size={size.icon.lg} color={colors.inkMuted} />
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <View style={[styles.error, { gap: space.xs }]}>
          <OctagonAlert size={size.icon.xs} color={colors.tone.red.solid} />
          <Text variant="caption" color="red" style={styles.message}>
            {error}
          </Text>
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center' },
  input: { flex: 1, alignSelf: 'stretch' },
  trailing: { alignItems: 'center', justifyContent: 'center' },
  error: { flexDirection: 'row', alignItems: 'center' },
  message: { flex: 1 },
})
