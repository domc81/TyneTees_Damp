import { worksView, type CaptureV2, type ItemView } from '@core'
import { router, useLocalSearchParams } from 'expo-router'
import { ChevronDown, ChevronUp } from 'lucide-react-native'
import { useRef, useState } from 'react'
import { Pressable, StyleSheet, View, type ScrollView } from 'react-native'
import { NumberField, useUpdate } from '@/components/capture'
import { stageFrame } from '@/components/stages/stageFrame'
import { PendingRow, TalkButton, TalkProvider, TalkTray } from '@/components/talk'
import { Button, Card, haptics, ISSUE_META, Screen, SkeletonCard, StepCapsule, Text } from '@/components/ui'
import { useWorkActions } from '@/components/works/useWorkActions'
import { Flag, WorkList, type Focus } from '@/components/works/WorkList'
import { useSurvey } from '@/lib/app'
import { useTheme } from '@/theme'

const HEADINGS: [string, string[]][] = [
  ['Ventilation', ['piv', 'loft_hatch_new', 'loft_hatch_enlarge', 'ducting', 'airbricks']],
  ['Floors and timber', ['joist_extras', 'floor_insulation', 'floor_protection']],
  ['Finishing', ['plastering_extras']],
  ['Treatments', ['spray_treatment', 'spray_difficulty']],
  ['Ground and drainage', ['drains', 'aquaban']],
  ['Safety and waste', ['asbestos_tests', 'skips']],
]

const headingOf = (view: ItemView) =>
  HEADINGS.find(([, ids]) => ids.includes(view.item.id.replace('property.', '')))?.[0] ?? 'Other'

/** The reason an item costs nothing on this job, if it does. */
function notCharged(capture: CaptureV2, view: ItemView): string | undefined {
  const needs = view.item.pricedForIssues
  if (!needs || capture.rooms.some((r) => r.issues.some((i) => needs.includes(i)))) return undefined
  const names = needs.map((i) => ISSUE_META[i].name.toLowerCase())
  const last = names.pop()
  return `Only charged on jobs with ${names.length ? `${names.join(', ')} or ${last}` : last}.`
}

export function Whole({ id }: { id: string }) {
  const { capture, stages, loading } = useSurvey(id)
  const frame = stageFrame(stages, 'whole')
  if (!capture) {
    return (
      <Screen title="Whole property" {...frame}>
        {loading ? <SkeletonCard /> : <Text color="inkMuted">This survey is not on this phone yet.</Text>}
      </Screen>
    )
  }
  return <Loaded id={id} capture={capture} />
}

function Loaded({ id, capture }: { id: string; capture: CaptureV2 }) {
  const { stages, save } = useSurvey(id)
  const { item, field } = useLocalSearchParams<{ item?: string; field?: string }>()
  const update = useUpdate(save)
  const actions = useWorkActions(save)
  const scrollRef = useRef<ScrollView>(null)
  const { space, gap } = useTheme()

  const views = worksView(capture)
  const [apart] = useState(
    () => new Set(views.filter((v) => !v.active && notCharged(capture, v)).map((v) => v.item.id))
  )
  const [showApart, setShowApart] = useState(() => !!item && apart.has(item))
  const { distance_from_office: miles, num_men_travelling: people } = capture.travel
  const travel = (patch: CaptureV2['travel']) => update((c) => ({ ...c, travel: { ...c.travel, ...patch } }))
  const needs = views.find(
    (v) => v.active && v.fields.some((f) => f.state === 'suggested' || (f.state === 'empty' && f.field.required))
  )?.item.id
  const flag = miles === undefined ? 'miles' : !people ? 'people' : needs
  const focus: Focus = { item, field, scrollRef }
  const shared = {
    actions,
    surveyId: id,
    focus,
    flag,
    warning: (v: ItemView) => notCharged(capture, v),
  }
  // Catalogue order within a heading, headings in the order above
  const ordered = [...views].sort(
    (a, b) =>
      HEADINGS.findIndex(([h]) => h === headingOf(a)) - HEADINGS.findIndex(([h]) => h === headingOf(b))
  )

  return (
    <TalkProvider surveyId={id}>
      <Screen
        title="Whole property"
        testID="stage-screen-whole"
        scrollRef={scrollRef}
        {...stageFrame(stages, 'whole')}
        footerLeading={<TalkButton />}
        footerTop={<TalkTray />}
        footer={
          <Button
            label="Next: Check & submit"
            testID="whole-next"
            onPress={() => router.replace({ pathname: '/survey/[id]/[stage]', params: { id, stage: 'check' } })}
          />
        }
      >
        <PendingRow />
        <Card>
          <NumberField
            testID="distance"
            label="How far is it from the office?"
            unit="miles"
            decimals={1}
            min={0}
            value={miles}
            onChange={(v) => travel({ distance_from_office: v })}
          />
          <Text variant="caption" color="inkMuted" style={{ paddingTop: space.sm }}>
            Miles, one way. Needed to price travel.
          </Text>
          {flag === 'miles' ? <Flag /> : null}
        </Card>
        <Card>
          <View style={{ gap: space.sm }}>
            <Text variant="label" color="inkMuted">
              How many people are travelling?
            </Text>
            <StepCapsule
              prevLabel="One fewer person"
              nextLabel="One more person"
              prevTestID="people-less"
              nextTestID="people-more"
              prevDisabled={!people || people <= 1}
              onPrev={() => travel({ num_men_travelling: Math.max(1, (people ?? 1) - 1) })}
              onNext={() => travel({ num_men_travelling: (people ?? 0) + 1 })}
              style={styles.stretch}
            >
              <Text
                variant="heading"
                color={people ? 'ink' : 'inkMuted'}
                testID="people-value"
                accessibilityLiveRegion="polite"
                style={{ paddingVertical: space.sm }}
              >
                {people ? `${people} ${people === 1 ? 'person' : 'people'}` : 'Not set'}
              </Text>
            </StepCapsule>
          </View>
          {flag === 'people' ? <Flag /> : null}
        </Card>

        <View style={{ paddingTop: gap.section - gap.group, gap: gap.group }}>
          <Text variant="title" accessibilityRole="header">
            Work for the whole property
          </Text>
          <WorkList {...shared} views={ordered.filter((v) => !apart.has(v.item.id))} groupOf={headingOf} />
        </View>

        {apart.size ? (
          <View style={{ gap: gap.group }}>
            <NotChargedToggle open={showApart} count={apart.size} onPress={() => setShowApart(!showApart)} />
            {showApart ? (
              <WorkList {...shared} views={ordered.filter((v) => apart.has(v.item.id))} groupOf={headingOf} />
            ) : null}
          </View>
        ) : null}
      </Screen>
    </TalkProvider>
  )
}

function NotChargedToggle({ open, count, onPress }: { open: boolean; count: number; onPress: () => void }) {
  const { colors, space, size } = useTheme()
  const Icon = open ? ChevronUp : ChevronDown
  return (
    <Pressable
      testID="not-charged"
      accessibilityRole="button"
      accessibilityLabel={`Not charged on this job, ${count} items`}
      accessibilityState={{ expanded: open }}
      onPress={() => {
        haptics.tap()
        onPress()
      }}
      style={[styles.toggle, { minHeight: size.target, gap: space.md }]}
    >
      <Text variant="bodyStrong" color="inkMuted" style={styles.grow}>
        {`Not charged on this job (${count})`}
      </Text>
      <Icon size={size.icon.md} color={colors.inkMuted} />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  stretch: { alignSelf: 'stretch' },
  toggle: { flexDirection: 'row', alignItems: 'center' },
  grow: { flex: 1 },
})
