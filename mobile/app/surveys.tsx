import { router, useNavigation } from 'expo-router'
import { Search } from 'lucide-react-native'
import { useRef, useState } from 'react'
import { RefreshControl, SectionList, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { columnWhen, matches, street, surveySections, whenText } from '@/components/survey/job'
import { JobRow } from '@/components/survey/JobRow'
import { SyncStatus } from '@/components/survey/SyncStatus'
import { useNow } from '@/components/survey/useNow'
import { TextField } from '@/components/TextField'
import { useKeyboardHeight } from '@/components/useKeyboardHeight'
import { EmptyState, LargeTitle, SkeletonCard, Text, useMinimumLoading } from '@/components/ui'
import { useJobs } from '@/lib/app'
import type { JobEntry } from '@/lib/repo'
import { useTheme } from '@/theme'

// Longer lists drop the card shadows
const SHADOWED = 8

const open = (job: JobEntry) => router.push({ pathname: '/survey/[id]', params: { id: job.id } })

export default function AllSurveys() {
  const { jobs, loading, refreshing, refresh } = useJobs()
  const { colors, space, size, gap } = useTheme()
  const keyboard = useKeyboardHeight()
  const insets = useSafeAreaInsets()
  const navigation = useNavigation()
  const now = useNow()
  const [query, setQuery] = useState('')
  const titled = useRef(false)
  const waiting = useMinimumLoading(loading && !jobs.length)
  const sections = surveySections(
    jobs.filter((j) => matches(j, query)),
    now
  )

  const header = (
    <View style={{ gap: space.lg, paddingBottom: space.sm }}>
      <LargeTitle title="All surveys" />
      <SyncStatus />
      <TextField
        testID="surveys-search"
        label="Search surveys"
        hideLabel
        icon={Search}
        clearable
        placeholder="Name, address, postcode or number"
        value={query}
        onChangeText={setQuery}
        autoCorrect={false}
        returnKeyType="search"
      />
    </View>
  )

  return (
    <SectionList
      style={{ backgroundColor: colors.ground }}
      contentContainerStyle={[
        styles.column,
        {
          maxWidth: size.contentMax,
          paddingHorizontal: gap.gutter,
          paddingTop: space.sm,
          paddingBottom: (keyboard || insets.bottom) + space.xxl,
        },
      ]}
      sections={sections}
      keyExtractor={(job) => job.id}
      stickySectionHeadersEnabled
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      scrollEventThrottle={16}
      onScroll={(e) => {
        const next = e.nativeEvent.contentOffset.y > space.huge
        if (next === titled.current) return
        titled.current = next
        navigation.setOptions({
          title: next ? 'All surveys' : '',
          headerRight: next ? () => <SyncStatus compact /> : undefined,
        })
      }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => void refresh()}
          tintColor={colors.accent}
          colors={[colors.accent]}
          progressBackgroundColor={colors.surface}
        />
      }
      ListHeaderComponent={header}
      ListEmptyComponent={
        waiting ? (
          <View style={{ gap: gap.row, paddingTop: space.lg }}>
            <SkeletonCard />
            <SkeletonCard />
          </View>
        ) : query.trim() ? (
          <EmptyState variant="search" title={`Nothing matches "${query.trim()}"`} />
        ) : (
          <EmptyState variant="clear" title="No surveys yet" />
        )
      }
      renderSectionHeader={({ section }) => (
        // Opaque, so cards pass under it while it is stuck to the top
        <View style={{ backgroundColor: colors.ground, paddingTop: space.lg, paddingBottom: space.sm }}>
          <Text variant="overline" color="inkSubtle" accessibilityRole="header">
            {section.title}
          </Text>
        </View>
      )}
      ItemSeparatorComponent={() => <View style={{ height: gap.row }} />}
      renderItem={({ item }) => (
        <JobRow
          job={item}
          when={columnWhen(item, now)}
          spoken={{ after: [street(item), whenText(item, now)] }}
          flat={jobs.length > SHADOWED}
          onPress={open}
        />
      )}
    />
  )
}

const styles = StyleSheet.create({ column: { width: '100%', alignSelf: 'center' } })
