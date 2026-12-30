import type { CaptureV2 } from '@core'
import { router, Stack, useLocalSearchParams } from 'expo-router'
import { ArrowUpRight, Circle, Ellipsis, Eye, Pencil, Trash2, Undo2, X } from 'lucide-react-native'
import { useEffect, useRef, useState } from 'react'
import { BackHandler, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { PHOTO_CATEGORIES } from '../../../../../survey-system/src/types/survey-photo.types'
import { Field, useDraft } from '@/components/capture'
import { Markup } from '@/components/capture/Markup'
import { Button, Card, ChipGroup, IconButton, PressableScale, Sheet, Text, useToast } from '@/components/ui'
import { usePhotos, useSurvey } from '@/lib/app'
import type { PhotoStep, PhotoView, Stroke, Visibility } from '@/lib/types'
import { markupInk, useMotion, useTheme } from '@/theme'

const VISIBILITY: { value: Visibility; label: string }[] = [
  { value: 'customer', label: 'Customer report' },
  { value: 'technician', label: 'Technicians only' },
  { value: 'office', label: 'Office only' },
]

const TOOLS = [
  { value: 'arrow', label: 'Arrow', icon: ArrowUpRight },
  { value: 'circle', label: 'Circle', icon: Circle },
  { value: 'pen', label: 'Pen', icon: Pencil },
] as const

/** Set when the category is what ties the photo to an outside defect. */
function defectName(photo: PhotoView, capture: CaptureV2 | null) {
  if (photo.category === 'external_defect') return photo.description
  if (!photo.category.startsWith('custom_defect_')) return
  const id = photo.category.slice('custom_defect_'.length)
  return capture?.external.custom_defects?.find((d) => d.id === id)?.title || 'Custom defect'
}

export default function PhotoScreen() {
  const { id, photoId } = useLocalSearchParams<{ id: string; photoId: string }>()
  const { capture, loading } = useSurvey(id)
  const { photos, update, annotate, remove, restore, retry } = usePhotos(id)
  const photo = photos.find((p) => p.id === photoId)
  const toast = useToast()
  const { colors, space, size } = useTheme()
  const insets = useSafeAreaInsets()
  const window = useWindowDimensions()
  const wide = window.width > window.height

  const [strokes, setStrokes] = useState<Stroke[]>()
  const [tool, setTool] = useState<Stroke['tool']>('arrow')
  const [colour, setColour] = useState<string>(markupInk[0].value)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [loaded, setLoaded] = useState<number>()
  const [more, setMore] = useState(false)
  const marking = !!strokes
  const changed = !!strokes && !!photo && JSON.stringify(strokes) !== JSON.stringify(photo.strokes)

  const failed = () => toast.show({ message: 'That was not saved. Check the phone has free space.', tone: 'error' })

  // Drawing that has not been saved yet goes when the screen does
  const unsaved = useRef<Stroke[]>(undefined)
  const keep = useRef(annotate)
  useEffect(() => {
    unsaved.current = changed && !busy ? strokes : undefined
    keep.current = annotate
  })
  useEffect(
    () => () => {
      if (unsaved.current) {
        void keep.current(photoId, unsaved.current).then(
          (r) => !r.ok && toast.show({ message: r.message, tone: 'error' }),
          () => toast.show({ message: 'The drawing was not saved.', tone: 'error' })
        )
      }
    },
    [photoId, toast]
  )

  const done = async () => {
    if (!strokes || busy) return
    if (!changed) return setStrokes(undefined)
    setBusy(true)
    setError(undefined)
    unsaved.current = undefined
    const result = await annotate(photoId, strokes).catch(() => ({
      ok: false as const,
      message: 'The drawing could not be saved. Try again.',
    }))
    setBusy(false)
    if (result.ok) setStrokes(undefined)
    else setError(result.message)
  }

  const back = useRef(done)
  useEffect(() => {
    back.current = done
  })
  useEffect(() => {
    if (!marking) return
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      void back.current()
      return true
    })
    return () => sub.remove()
  }, [marking])

  const leave = () =>
    router.canGoBack() ? router.back() : router.replace({ pathname: '/survey/[id]', params: { id } })

  const erase = async () => {
    setMore(false)
    try {
      await remove(photoId)
    } catch {
      return failed()
    }
    leave()
    toast.show({ message: 'Photo deleted', actionLabel: 'Undo', onAction: () => void restore(photoId).catch(failed) })
  }

  if (!photo) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.shade, justifyContent: 'center', padding: space.xxl }}>
        <Stack.Screen options={{ title: 'Photo' }} />
        <Text style={{ color: colors.scrimInk, textAlign: 'center' }}>
          {loading ? 'Opening the photo' : 'This photo is not on this phone.'}
        </Text>
      </View>
    )
  }

  const aspect = photo.width && photo.height ? photo.width / photo.height : (loaded ?? 4 / 3)
  const defect = defectName(photo, capture)
  return (
    <View
      collapsable={false}
      style={{
        flex: 1,
        flexDirection: wide ? 'row' : 'column',
        backgroundColor: colors.shade,
        paddingTop: marking ? insets.top : 0,
        paddingLeft: insets.left,
        paddingRight: insets.right,
      }}
    >
      <Stack.Screen options={{ title: 'Photo', headerShown: false, gestureEnabled: !marking }} />
      <View style={{ flex: 1 }}>
        <Markup
          uri={marking ? photo.originalUri : photo.uri}
          aspect={aspect}
          strokes={strokes ?? []}
          onLoadSize={(w, h) => h && setLoaded(w / h)}
          draw={
            strokes && !busy
              ? { tool, colour, onStroke: (s) => setStrokes((all) => [...(all ?? []), s]) }
              : undefined
          }
        />
        {/* Out of the way while drawing, so the corners of the photo can be reached */}
        {marking ? null : (
          <View
            pointerEvents="box-none"
            style={[styles.top, { top: insets.top + space.sm, left: space.md, right: space.md }]}
          >
            <IconButton icon={X} label="Close" variant="scrim" onPress={leave} testID="photo-close" />
            <IconButton
              icon={Ellipsis}
              label="More about this photo"
              variant="scrim"
              onPress={() => setMore(true)}
              testID="photo-more"
            />
          </View>
        )}
      </View>
      <Panel wide={wide}>
        {marking ? (
          <>
            <View style={[styles.wrap, { gap: space.sm }]}>
              {TOOLS.map((t) => (
                <Tool
                  key={t.value}
                  testID={`tool-${t.value}`}
                  label={t.label}
                  icon={t.icon}
                  selected={tool === t.value}
                  onPress={() => setTool(t.value)}
                />
              ))}
            </View>
            <View style={[styles.wrap, { gap: space.md }]}>
              {markupInk.map((ink) => (
                <Swatch
                  key={ink.value}
                  testID={`ink-${ink.name}`}
                  name={ink.name}
                  colour={ink.value}
                  selected={colour === ink.value}
                  onPress={() => setColour(ink.value)}
                />
              ))}
              <View style={styles.spring} />
              <Tool
                testID="markup-undo"
                label="Undo"
                icon={Undo2}
                disabled={!strokes.length}
                onPress={() => setStrokes(strokes.slice(0, -1))}
              />
              <Tool testID="markup-clear" label="Clear" disabled={!strokes.length} onPress={() => setStrokes([])} />
            </View>
            {error ? (
              <Card tone="red" padding="md">
                <Text variant="label" color="red" accessibilityRole="alert">
                  {error}
                </Text>
              </Card>
            ) : null}
            <Button label="Done" loading={busy} onPress={() => void done()} testID="markup-done" />
          </>
        ) : (
          <>
            {photo.status === 'failed' ? (
              <Card tone="red" padding="md">
                <Text variant="label" color="red" accessibilityRole="alert">
                  {photo.error ?? 'This photo could not be sent.'}
                </Text>
                <Button
                  label="Try again"
                  variant="outline"
                  size={48}
                  onPress={() => void retry(photoId).catch(failed)}
                />
              </Card>
            ) : null}
            <View style={{ gap: space.xs }}>
              {defect !== undefined ? (
                <Text variant="bodyStrong" style={{ color: colors.scrimInk }}>
                  Defect: {defect}
                </Text>
              ) : photo.description ? (
                <Text variant="bodyStrong" style={{ color: colors.scrimInk }}>
                  {photo.description}
                </Text>
              ) : null}
              <View style={[styles.wrap, { gap: space.sm }]}>
                <Eye size={size.icon.sm} color={colors.scrimInk} />
                <Text variant="label" style={{ color: colors.scrimInk }}>
                  {VISIBILITY.find((v) => v.value === photo.visibility)?.label}
                </Text>
              </View>
            </View>
            <Button
              label="Draw on this photo"
              icon={Pencil}
              onPress={() => {
                setError(undefined)
                setStrokes(photo.strokes)
              }}
              testID="photo-markup"
            />
          </>
        )}
      </Panel>
      <Sheet visible={more && !marking} onClose={() => setMore(false)} title="Photo" testID="photo-details">
        <Details
          key={photo.id}
          photo={photo}
          defect={defect}
          onChange={(patch) => void update(photoId, patch).catch(failed)}
        />
        <Button
          label="Delete photo"
          icon={Trash2}
          variant="danger"
          size={48}
          onPress={() => void erase()}
          testID="photo-delete"
        />
      </Sheet>
    </View>
  )
}

/** A choice or action on the black bar under the photo. */
function Tool({
  label,
  icon: Icon,
  selected,
  disabled,
  onPress,
  testID,
}: {
  label: string
  icon?: typeof Pencil
  /** Set for one of a group of tools; left out for an action */
  selected?: boolean
  disabled?: boolean
  onPress: () => void
  testID: string
}) {
  const { colors, radius, space, size } = useTheme()
  const fg = selected ? colors.shade : colors.scrimInk
  return (
    <PressableScale
      testID={testID}
      haptic="select"
      accessibilityRole={selected === undefined ? 'button' : 'radio'}
      accessibilityLabel={label}
      accessibilityState={selected === undefined ? { disabled } : { checked: selected }}
      disabled={disabled}
      onPress={onPress}
      style={(pressed) => [
        styles.tool,
        {
          minHeight: size.targetSm,
          minWidth: size.targetSm,
          gap: space.xs,
          paddingHorizontal: space.md,
          borderRadius: radius.pill,
          backgroundColor: selected ? colors.scrimInk : pressed ? colors.heroTrack : colors.heroTile,
          opacity: disabled ? 0.35 : 1,
        },
      ]}
    >
      {Icon ? <Icon size={size.icon.md} color={fg} /> : null}
      <Text variant="label" style={{ color: fg }}>
        {label}
      </Text>
    </PressableScale>
  )
}

/** An ink. The one in use has a white ring and stands a little higher. */
function Swatch({
  name,
  colour,
  selected,
  onPress,
  testID,
}: {
  name: string
  colour: string
  selected: boolean
  onPress: () => void
  testID: string
}) {
  const { colors, radius, space, size } = useTheme()
  const motion = useMotion()
  const lift = useSharedValue(0)
  useEffect(() => {
    lift.set(motion.spring('snappy')(selected && !motion.reduced ? -space.xs : 0))
  }, [selected, motion, space, lift])
  const raised = useAnimatedStyle(() => ({ transform: [{ translateY: lift.get() }] }))
  return (
    <Animated.View collapsable={false} style={raised}>
      <PressableScale
        testID={testID}
        haptic="select"
        accessibilityRole="radio"
        accessibilityLabel={name}
        accessibilityState={{ checked: selected }}
        onPress={onPress}
        style={[
          styles.tool,
          {
            width: size.targetSm,
            height: size.targetSm,
            borderRadius: radius.pill,
            // 3dp, the same whether chosen or not so nothing shifts
            borderWidth: size.border * 2,
            borderColor: selected ? colors.scrimInk : 'transparent',
          },
        ]}
      >
        <View
          style={{
            width: size.avatar,
            height: size.avatar,
            borderRadius: radius.pill,
            borderWidth: size.hairline,
            borderColor: colors.heroTrack,
            backgroundColor: colour,
          }}
        />
      </PressableScale>
    </Animated.View>
  )
}

function Panel({ wide, children }: { wide: boolean; children: React.ReactNode }) {
  const { space, size } = useTheme()
  const insets = useSafeAreaInsets()
  return (
    <ScrollView
      style={{ flexGrow: 0, flexShrink: 0, ...(wide ? { width: size.contentMax * 0.45 } : { maxHeight: '55%' }) }}
      contentContainerStyle={{
        padding: space.lg,
        paddingBottom: insets.bottom + space.lg,
        gap: space.md,
        ...(wide ? { flexGrow: 1, justifyContent: 'flex-end' } : null),
      }}
    >
      {children}
    </ScrollView>
  )
}

function Details({
  photo,
  defect,
  onChange,
}: {
  photo: PhotoView
  defect?: string
  onChange: (patch: { description?: string; visibility?: Visibility; category?: string }) => void
}) {
  const { colors, radius, space, size, type, fontScale } = useTheme()
  const caption = useDraft(photo.description, (description) => onChange({ description }))
  const categories = (PHOTO_CATEGORIES[photo.step as PhotoStep] ?? []).filter((c) => c.value !== 'external_defect')
  return (
    <>
      {photo.category !== 'external_defect' ? (
        <TextInput
          testID="photo-caption"
          accessibilityLabel="Caption"
          placeholder="Add a caption"
          placeholderTextColor={colors.inkMuted}
          selectionColor={colors.accent}
          maxFontSizeMultiplier={fontScale.body}
          value={caption.text}
          onChangeText={caption.setText}
          onBlur={caption.flush}
          multiline
          style={{
            fontSize: type.body.fontSize,
            minHeight: size.target,
            borderRadius: radius.md,
            borderWidth: size.hairline,
            borderColor: colors.border,
            padding: space.lg,
            color: colors.ink,
            backgroundColor: colors.sunken,
          }}
        />
      ) : null}
      <Field label="Who sees it?">
        <ChipGroup
          testID="visibility"
          options={VISIBILITY}
          value={photo.visibility}
          onChange={(visibility) => visibility && onChange({ visibility })}
        />
      </Field>
      {defect === undefined ? (
        <Field label="What does it show?">
          <ChipGroup
            testID="category"
            options={categories}
            value={categories.find((c) => c.value === photo.category)?.value}
            onChange={(category) => category && onChange({ category })}
          />
        </Field>
      ) : null}
    </>
  )
}

const styles = StyleSheet.create({
  top: { position: 'absolute', flexDirection: 'row', justifyContent: 'space-between' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  spring: { flex: 1 },
  tool: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
})
