import { BUILD_ERAS, CONSTRUCTION_TYPES, PROPERTY_TYPES, WEATHER, type CaptureV2 } from '@core'
import { router } from 'expo-router'
import { Camera, ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react-native'
import { useEffect, useRef } from 'react'
import { Pressable, View } from 'react-native'
import { Field, NumberField, PhotoStrip, PhotoThumb, Section, usePhotoAdd, useUpdate } from '@/components/capture'
import { SyncStatus } from '@/components/survey/SyncStatus'
import { Button, ChipGroup, haptics, Screen, SkeletonCard, Text } from '@/components/ui'
import { useSurvey } from '@/lib/app'
import { dayKey, formatDay, isToday, parseDay } from '@/lib/dates'
import type { PhotoTarget } from '@/lib/types'
import { useTheme } from '@/theme'

const FRONT: PhotoTarget = { step: 'site_details', category: 'property_front' }

/** 'YYYY-MM-DD' -> 'Tue 29 Dec' */
const shortDay = (key: string) => {
  const [day, date, month] = formatDay(key).split(' ')
  return `${day.slice(0, 3)} ${date} ${month.slice(0, 3)}`
}

export function Property({ id }: { id: string }) {
  const { capture, photos, loading, save } = useSurvey(id)
  const update = useUpdate(save)
  const { colors, radius, space, size } = useTheme()
  const add = usePhotoAdd(id, FRONT)
  const front = photos.filter((p) => p.step === FRONT.step && p.category === FRONT.category)

  const dated = useRef(false)
  const undated = !!capture && !capture.site.inspection_date
  useEffect(() => {
    if (!undated || dated.current) return
    dated.current = true
    const today = dayKey(new Date())
    update((c) => (c.site.inspection_date ? c : { ...c, site: { ...c.site, inspection_date: today } }))
  }, [undated, update])

  if (!capture) {
    return (
      <Screen title="Property">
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
  const arrow = (Icon: LucideIcon, days: number, label: string, testID: string) => (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        haptics.select()
        shift(days)
      }}
      style={({ pressed }) => ({
        width: size.target,
        height: size.target,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: radius.pill,
        backgroundColor: pressed ? colors.accentSoft : colors.sunken,
      })}
    >
      <Icon size={size.icon.lg} color={colors.ink} />
    </Pressable>
  )
  // 0 with no weather is the untouched default, not a reading
  const temperature = site.temperature_c === 0 && !site.weather ? undefined : site.temperature_c
  const era = site.approx_build_year
  const eras = !era || BUILD_ERAS.some((o) => o.value === era) ? BUILD_ERAS : [...BUILD_ERAS, { value: era, label: era }]
  const floor = Number.parseInt(site.flat_floor_number ?? '', 10)

  return (
    <Screen
      title="Property"
      testID="stage-screen-property"
      footer={
        <Button
          label="Next: Outside"
          testID="property-next"
          onPress={() => router.replace({ pathname: '/survey/[id]/[stage]', params: { id, stage: 'outside' } })}
        />
      }
    >
      <SyncStatus />
      {front.length === 0 ? (
        <Pressable
          testID="front-photo"
          accessibilityRole="button"
          accessibilityLabel="Take a photo of the front of the property"
          onPress={() => {
            haptics.tap()
            add.open()
          }}
          style={({ pressed }) => ({
            minHeight: size.key * 3,
            alignItems: 'center',
            justifyContent: 'center',
            gap: space.md,
            padding: space.xl,
            borderRadius: radius.card,
            backgroundColor: pressed ? colors.sunken : colors.accentSoft,
          })}
        >
          <Camera size={size.icon.xl} color={colors.accentInk} />
          <Text variant="heading" color="accentInk" style={{ textAlign: 'center' }}>
            Take a photo of the front of the property.
          </Text>
        </Pressable>
      ) : (
        <PhotoThumb surveyId={id} photo={front[0]} style={{ width: '100%', aspectRatio: 4 / 3 }} />
      )}
      {add.element}
      {front.length ? <PhotoStrip surveyId={id} target={FRONT} photos={front} title="Front of the property" /> : null}

      <Section title="When, and what was it like?">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          {arrow(ChevronLeft, -1, 'Day before', 'date-back')}
          <View style={{ flex: 1, alignItems: 'center' }} accessibilityLiveRegion="polite">
            <Text variant="heading" testID="date-value">
              {shortDay(date)}
            </Text>
            {isToday(date) ? (
              <Text variant="caption" color="inkMuted">
                Today
              </Text>
            ) : null}
          </View>
          {arrow(ChevronRight, 1, 'Day after', 'date-forward')}
        </View>
        <ChipGroup
          testID="weather"
          accessibilityLabel="Weather"
          options={WEATHER}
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

      <Section title="What kind of building?">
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
        <Field label="How is it built?">
          <ChipGroup
            testID="construction"
            accessibilityLabel="Construction type"
            options={CONSTRUCTION_TYPES}
            value={site.construction_type || undefined}
            onChange={(v) => v && set({ construction_type: v })}
          />
        </Field>
        <Field label="Roughly when?">
          <ChipGroup
            testID="era"
            accessibilityLabel="Build years"
            options={eras}
            value={era || undefined}
            onChange={(v) => v && set({ approx_build_year: v })}
          />
        </Field>
      </Section>
    </Screen>
  )
}
