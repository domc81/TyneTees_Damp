import { BUILD_ERAS, CONSTRUCTION_TYPES, PROPERTY_TYPES, WEATHER, type CaptureV2 } from '@core'
import { Image } from 'expo-image'
import { router } from 'expo-router'
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Cloud,
  CloudDrizzle,
  CloudRain,
  CloudSnow,
  Snowflake,
  Sun,
  SunDim,
  ThermometerSnowflake,
  type LucideIcon,
} from 'lucide-react-native'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withSequence } from 'react-native-reanimated'
import { NumberField, PhotoStrip, Section, usePhotoAdd, useUpdate } from '@/components/capture'
import { openPhoto, PhotoBadge, photoLabel, statusIcon } from '@/components/capture/PhotoThumb'
import { stageFrame } from '@/components/stages/stageFrame'
import { Button, ChipGroup, PressableScale, Screen, Scrim, SkeletonCard, StepCapsule, Text } from '@/components/ui'
import { useSurvey } from '@/lib/app'
import { dayKey, formatDay, isToday, parseDay } from '@/lib/dates'
import type { PhotoTarget, PhotoView } from '@/lib/types'
import { useMotion, useTheme } from '@/theme'

const FRONT: PhotoTarget = { step: 'site_details', category: 'property_front' }

const WEATHER_ICONS: Record<string, LucideIcon> = {
  dry: SunDim,
  light_rain: CloudDrizzle,
  heavy_rain: CloudRain,
  overcast: Cloud,
  sunny: Sun,
  cold: ThermometerSnowflake,
  frost: Snowflake,
  snow: CloudSnow,
}
const WEATHER_CHIPS = WEATHER.map((o) => ({ ...o, icon: WEATHER_ICONS[o.value] ?? Cloud }))

/** 'YYYY-MM-DD' -> 'Tue 29 Dec' */
const shortDay = (key: string) => {
  const [day, date, month] = formatDay(key).split(' ')
  return `${day.slice(0, 3)} ${date} ${month.slice(0, 3)}`
}

export function Property({ id }: { id: string }) {
  const { capture, photos, stages, loading, save } = useSurvey(id)
  const update = useUpdate(save)
  const add = usePhotoAdd(id, FRONT)
  const front = photos.filter((p) => p.step === FRONT.step && p.category === FRONT.category)
  const { space } = useTheme()

  const dated = useRef(false)
  const undated = !!capture && !capture.site.inspection_date
  useEffect(() => {
    if (!undated || dated.current) return
    dated.current = true
    const today = dayKey(new Date())
    update((c) => (c.site.inspection_date ? c : { ...c, site: { ...c.site, inspection_date: today } }))
  }, [undated, update])

  const frame = stageFrame(stages, 'property')

  if (!capture) {
    return (
      <Screen title="Property" {...frame}>
        {loading ? <SkeletonCard /> : <Text color="inkMuted">This survey is not on this phone yet.</Text>}
      </Screen>
    )
  }

  const site = capture.site
  const set = (patch: Partial<CaptureV2['site']>) => update((c) => ({ ...c, site: { ...c.site, ...patch } }))
  const date = site.inspection_date || dayKey(new Date())
  const shift = (days: number) => {
    const d = parseDay(date)
    set({ inspection_date: dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + days)) })
  }
  // 0 is the untouched default, and the report leaves it out as not recorded
  const temperature = site.temperature_c || undefined
  const era = site.approx_build_year
  const eras = !era || BUILD_ERAS.some((o) => o.value === era) ? BUILD_ERAS : [...BUILD_ERAS, { value: era, label: era }]
  const floor = Number.parseInt(site.flat_floor_number ?? '', 10)

  return (
    <Screen
      title="Property"
      testID="stage-screen-property"
      {...frame}
      footer={
        <Button
          label="Next: Outside"
          testID="property-next"
          onPress={() => router.replace({ pathname: '/survey/[id]/[stage]', params: { id, stage: 'outside' } })}
        />
      }
    >
      <View style={{ gap: space.md }}>
        <FrontHero surveyId={id} photos={front} onAdd={add.open} />
        {add.element}
        {front.length ? (
          <PhotoStrip surveyId={id} target={FRONT} photos={front} title="Front of the property" hideTitle />
        ) : null}
      </View>

      <Apart>
        <Section title="When, and what was it like?">
          <DayPicker date={date} onShift={shift} />
          <ChipGroup
            testID="weather"
            accessibilityLabel="Weather"
            options={WEATHER_CHIPS}
            value={site.weather || undefined}
            onChange={(v) => v && set({ weather: v })}
          />
          <NumberField
            testID="temperature"
            label="Temperature"
            unit="°C"
            decimals={0}
            min={-30}
            max={50}
            signed
            value={temperature}
            onChange={(v) => set({ temperature_c: v ?? 0 })}
          />
        </Section>
      </Apart>

      <Question title="What kind of building?">
        <ChipGroup
          testID="property-type"
          accessibilityLabel="Property type"
          options={PROPERTY_TYPES}
          value={site.property_type || undefined}
          onChange={(v) => v && set({ property_type: v })}
        />
        {site.property_type === 'flat' ? (
          <NumberField
            testID="flat-floor"
            label="Which floor is the flat on?"
            unit="floor"
            decimals={0}
            min={0}
            max={99}
            value={Number.isNaN(floor) ? undefined : floor}
            placeholder={site.flat_floor_number || '–'}
            onChange={(v) => set({ flat_floor_number: v === undefined ? '' : String(v) })}
          />
        ) : null}
      </Question>

      <Question title="How is it built?">
        <ChipGroup
          testID="construction"
          accessibilityLabel="Construction type"
          options={CONSTRUCTION_TYPES}
          value={site.construction_type || undefined}
          onChange={(v) => v && set({ construction_type: v })}
        />
      </Question>

      <Question title="Roughly when?">
        <ChipGroup
          testID="era"
          accessibilityLabel="Build years"
          options={eras}
          value={era || undefined}
          onChange={(v) => v && set({ approx_build_year: v })}
        />
      </Question>
    </Screen>
  )
}

/** The wider space between one question and the next. */
function Apart({ children }: { children: ReactNode }) {
  const { gap } = useTheme()
  return <View style={{ paddingTop: gap.section - gap.group }}>{children}</View>
}

function Question({ title, children }: { title: string; children: ReactNode }) {
  const { space } = useTheme()
  return (
    <Apart>
      <View style={{ gap: space.md }}>
        <Text variant="heading" accessibilityRole="header">
          {title}
        </Text>
        {children}
      </View>
    </Apart>
  )
}

/** The front of the property: an invitation until there is a photo, then the photo with its caption. */
function FrontHero({ surveyId, photos, onAdd }: { surveyId: string; photos: PhotoView[]; onAdd: () => void }) {
  const { colors, radius, space, size, level } = useTheme()
  const motion = useMotion()
  const photo = photos[0]
  const scale = useSharedValue(1)
  const [emptyOnEntry] = useState(!photo)
  const pulsed = useRef(false)
  useEffect(() => {
    if (!emptyOnEntry || pulsed.current || motion.reduced) return
    pulsed.current = true
    const half = motion.timing(motion.duration.count / 2)
    scale.set(withSequence(half(1.02), half(1)))
  }, [emptyOnEntry, motion, scale])
  const pulse = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }))
  const frame = { width: '100%', aspectRatio: 4 / 3, borderRadius: radius.card } as const

  if (!photo) {
    return (
      <Animated.View collapsable={false} style={pulse}>
        <PressableScale
          testID="front-photo"
          kind="card"
          haptic="tap"
          accessibilityRole="button"
          accessibilityLabel="Take a photo of the front of the property"
          onPress={onAdd}
          style={(pressed) => [
            styles.empty,
            {
              width: '100%',
              minHeight: size.key * 3,
              aspectRatio: 4 / 3,
              borderRadius: radius.card,
              gap: space.lg,
              padding: space.xl,
              borderWidth: size.border,
              borderColor: colors.accent,
              backgroundColor: pressed ? colors.sunken : colors.accentSoft,
            },
          ]}
        >
          <View
            style={[
              styles.centre,
              { width: size.target, height: size.target, borderRadius: radius.pill, backgroundColor: colors.accent },
            ]}
          >
            <Camera size={size.icon.lg} color={colors.onAccent} />
          </View>
          <Text variant="heading" color="accentInk" style={{ textAlign: 'center' }}>
            Take a photo of the front of the property.
          </Text>
        </PressableScale>
      </Animated.View>
    )
  }

  const status = statusIcon(photo.status)
  return (
    <PressableScale
      testID={`photo-${photo.id}`}
      kind="card"
      accessibilityRole="imagebutton"
      accessibilityLabel={photoLabel(photo)}
      onPress={() => openPhoto(surveyId, photo.id)}
      style={[level.raised, frame]}
    >
      <View collapsable={false} style={[StyleSheet.absoluteFill, styles.clip, { borderRadius: radius.card }]}>
        <Image source={{ uri: photo.uri }} recyclingKey={photo.id} contentFit="cover" style={StyleSheet.absoluteFill} />
        <Scrim>
          <Text variant="bodyStrong" style={[styles.caption, { color: colors.scrimInk }]}>
            Front of the property
          </Text>
          <View
            style={{
              marginLeft: space.sm,
              paddingHorizontal: space.sm,
              paddingVertical: space.xxs,
              borderRadius: radius.pill,
              backgroundColor: colors.scrim,
            }}
          >
            <Text variant="caption" testID="front-count" style={[styles.figures, { color: colors.scrimInk }]}>
              {`1 / ${photos.length}`}
            </Text>
          </View>
        </Scrim>
        {status ? (
          <PhotoBadge
            testID="front-status"
            icon={status}
            alert={photo.status === 'failed'}
            size={size.disc}
            style={{ top: space.md, right: space.md }}
          />
        ) : null}
      </View>
    </PressableScale>
  )
}

function DayPicker({ date, onShift }: { date: string; onShift: (days: number) => void }) {
  const { space } = useTheme()
  const motion = useMotion()
  const x = useSharedValue(0)
  const opacity = useSharedValue(1)
  const step = (days: number) => {
    onShift(days)
    // The new day comes in from the side it lies on
    if (!motion.reduced) {
      x.set(days * space.md)
      x.set(motion.timing(motion.duration.base)(0))
    }
    opacity.set(0)
    opacity.set(motion.fade(1, motion.duration.base))
  }
  const slide = useAnimatedStyle(() => ({ opacity: opacity.get(), transform: [{ translateX: x.get() }] }))
  return (
    <StepCapsule
      prevLabel="Day before"
      nextLabel="Day after"
      prevTestID="date-back"
      nextTestID="date-forward"
      prevIcon={ChevronLeft}
      nextIcon={ChevronRight}
      onPrev={() => step(-1)}
      onNext={() => step(1)}
      style={{ alignSelf: 'stretch' }}
    >
      <Animated.View
        collapsable={false}
        accessibilityLiveRegion="polite"
        style={[styles.centre, { paddingVertical: space.sm }, slide]}
      >
        <Text variant="bodyStrong" testID="date-value">
          {shortDay(date)}
        </Text>
        {isToday(date) ? (
          <Text variant="caption" color="accentInk">
            Today
          </Text>
        ) : null}
      </Animated.View>
    </StepCapsule>
  )
}

const styles = StyleSheet.create({
  empty: { alignItems: 'center', justifyContent: 'center', borderStyle: 'dashed' },
  centre: { alignItems: 'center', justifyContent: 'center' },
  clip: { overflow: 'hidden' },
  caption: { flexShrink: 1 },
  figures: { fontVariant: ['tabular-nums'] },
})
