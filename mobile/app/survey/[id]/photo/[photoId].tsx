import type { CaptureV2 } from '@core'
import { router, Stack, useLocalSearchParams } from 'expo-router'
import { ArrowUpRight, Circle, Pencil, Trash2, Undo2 } from 'lucide-react-native'
import { useEffect, useRef, useState } from 'react'
import { BackHandler, ScrollView, TextInput, useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { PHOTO_CATEGORIES } from '../../../../../survey-system/src/types/survey-photo.types'
import { Field, useDraft } from '@/components/capture'
import { Markup } from '@/components/capture/Markup'
import { Button, Chip, ChipGroup, Text, useToast } from '@/components/ui'
import { usePhotos, useSurvey } from '@/lib/app'
import type { PhotoStep, PhotoView, Stroke, Visibility } from '@/lib/types'
import { markupInk, palette, useTheme } from '@/theme'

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
  const { space } = useTheme()
  const insets = useSafeAreaInsets()
  const window = useWindowDimensions()
  const wide = window.width > window.height

  const [strokes, setStrokes] = useState<Stroke[]>()
  const [tool, setTool] = useState<Stroke['tool']>('arrow')
  const [colour, setColour] = useState<string>(markupInk[0].value)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [loaded, setLoaded] = useState<number>()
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
    try {
      await remove(photoId)
    } catch {
      return failed()
    }
    leave()
    toast.show({ message: 'Photo deleted', actionLabel: 'Undo', onAction: () => void restore(photoId).catch(failed) })
  }

  const dark = palette.dark.ground
  if (!photo) {
    return (
      <View style={{ flex: 1, backgroundColor: dark, justifyContent: 'center', padding: space.xxl }}>
        <Stack.Screen options={{ title: 'Photo' }} />
        <Text style={{ color: palette.dark.ink, textAlign: 'center' }}>
          {loading ? 'Opening the photo' : 'This photo is not on this phone.'}
        </Text>
      </View>
    )
  }

  const aspect = photo.width && photo.height ? photo.width / photo.height : (loaded ?? 4 / 3)
  return (
    <View
      style={{
        flex: 1,
        flexDirection: wide ? 'row' : 'column',
        backgroundColor: dark,
        paddingTop: marking ? insets.top : 0,
        paddingLeft: insets.left,
        paddingRight: insets.right,
      }}
    >
      <Stack.Screen options={{ title: 'Photo', headerShown: !marking, gestureEnabled: !marking }} />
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
      </View>
      <Panel wide={wide}>
        {marking ? (
          <>
            <ChoiceRow>
              {TOOLS.map((t) => (
                <Chip
                  key={t.value}
                  testID={`tool-${t.value}`}
                  label={t.label}
                  icon={t.icon}
                  role="radio"
                  selected={tool === t.value}
                  onPress={() => setTool(t.value)}
                />
              ))}
            </ChoiceRow>
            <ChoiceRow>
              {markupInk.map((ink) => (
                <Chip
                  key={ink.value}
                  testID={`ink-${ink.name}`}
                  label={ink.name}
                  role="radio"
                  selected={colour === ink.value}
                  onPress={() => setColour(ink.value)}
                />
              ))}
            </ChoiceRow>
            <ChoiceRow>
              <Button
                label="Undo"
                icon={Undo2}
                variant="quiet"
                size={48}
                disabled={!strokes.length}
                onPress={() => setStrokes(strokes.slice(0, -1))}
                testID="markup-undo"
              />
              <Button
                label="Clear"
                variant="quiet"
                size={48}
                disabled={!strokes.length}
                onPress={() => setStrokes([])}
                testID="markup-clear"
              />
            </ChoiceRow>
            {error ? (
              <Text variant="label" color="red" accessibilityRole="alert">
                {error}
              </Text>
            ) : null}
            <Button label="Done" loading={busy} onPress={() => void done()} testID="markup-done" />
          </>
        ) : (
          <>
            {photo.status === 'failed' ? (
              <View style={{ gap: space.sm }}>
                <Text variant="label" color="red" accessibilityRole="alert">
                  {photo.error ?? 'This photo could not be sent.'}
                </Text>
                <Button
                  label="Try again"
                  variant="secondary"
                  size={48}
                  onPress={() => void retry(photoId).catch(failed)}
                />
              </View>
            ) : null}
            <Button
              label="Draw on this photo"
              icon={Pencil}
              variant="secondary"
              onPress={() => {
                setError(undefined)
                setStrokes(photo.strokes)
              }}
              testID="photo-markup"
            />
            <Details
              key={photo.id}
              photo={photo}
              defect={defectName(photo, capture)}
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
          </>
        )}
      </Panel>
    </View>
  )
}

function ChoiceRow({ children }: { children: React.ReactNode }) {
  const { gap } = useTheme()
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: gap.row }}>{children}</View>
}

function Panel({ wide, children }: { wide: boolean; children: React.ReactNode }) {
  const { colors, radius, space, size } = useTheme()
  const insets = useSafeAreaInsets()
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      style={{
        flexGrow: 0,
        flexShrink: 0,
        ...(wide ? { width: size.contentMax * 0.45 } : { maxHeight: '55%' }),
        backgroundColor: colors.surface,
        borderTopLeftRadius: radius.sheet,
        ...(wide ? { borderBottomLeftRadius: radius.sheet } : { borderTopRightRadius: radius.sheet }),
      }}
      contentContainerStyle={{ padding: space.lg, paddingBottom: insets.bottom + space.lg, gap: space.md }}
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
      {defect !== undefined ? <Text variant="bodyStrong">Defect: {defect}</Text> : null}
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
