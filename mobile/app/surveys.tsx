import { router, useNavigation } from 'expo-router'
import { useRef, useState } from 'react'
import { RefreshControl, SectionList, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { displayName, isDone, matches, rowState, street, surveySections, whenText } from '@/components/survey/job'
import { JobRow } from '@/components/survey/JobRow'
import { SyncStatus } from '@/components/survey/SyncStatus'
import { useNow } from '@/components/survey/useNow'
import { TextField } from '@/components/TextField'
import { useKeyboardHeight } from '@/components/useKeyboardHeight'
import { EmptyState, LargeTitle, SkeletonCard, Text } from '@/components/ui'
import { useJobs } from '@/lib/app'
import type { JobEntry } from '@/lib/repo'
import { useTheme } from '@/theme'

const open = (job: JobEntry) => router.push({ pathname: '/survey/[id]', params: { id: job.id } })

export default function AllSurveys() {
  const { jobs, loading, refreshing, refresh } = useJobs()
  const { colors, radius, space, size, gap } = useTheme()
  const keyboard = useKeyboardHeight()
  const insets = useSafeAreaInsets()
  const navigation = useNavigation()
  const now = useNow()
  const [query, setQuery] = useState('')
  const titled = useRef(false)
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
        placeholder="Name, address, postcode or number"
        value={query}
        onChangeText={setQuery}
        autoCorrect={false}
        returnKeyType="search"
        clearButtonMode="while-editing"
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
      stickySectionHeadersEnabled={false}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      scrollEventThrottle={16}
      onScroll={(e) => {
        const next = e.nativeEvent.contentOffset.y > space.huge
        if (next === titled.current) return
        titled.current = next
        navigation.setOptions({ title: next ? 'All surveys' : '' })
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
        loading ? (
          <SkeletonCard />
        ) : query.trim() ? (
          <EmptyState variant="search" title={`Nothing matches "${query.trim()}"`} />
        ) : (
          <EmptyState variant="clear" title="No surveys yet" />
        )
      }
      renderSectionHeader={({ section }) => (
        <Text variant="heading" accessibilityRole="header" style={{ paddingTop: space.xxl, paddingBottom: space.sm }}>
          {section.title}
        </Text>
      )}
      ItemSeparatorComponent={() => (
        <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.separator }} />
      )}
      renderItem={({ item, index, section }) => (
        <View
          style={[
            { backgroundColor: colors.surface, overflow: 'hidden' },
            index === 0 && { borderTopLeftRadius: radius.card, borderTopRightRadius: radius.card },
            index === section.data.length - 1 && {
              borderBottomLeftRadius: radius.card,
              borderBottomRightRadius: radius.card,
            },
          ]}
        >
          <JobRow
            job={item}
            title={displayName(item)}
            lines={[street(item), whenText(item, now)]}
            state={rowState(item)}
            done={isDone(item)}
            onPress={open}
          />
        </View>
      )}
    />
  )
}

const styles = StyleSheet.create({ column: { width: '100%', alignSelf: 'center' } })
