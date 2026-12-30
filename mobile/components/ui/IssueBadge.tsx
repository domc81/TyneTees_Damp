import { Bug, CloudFog, Droplets, TreePine, type LucideIcon } from 'lucide-react-native'
import { StyleSheet, View } from 'react-native'
import { useTheme, type IssueKey } from '@/theme'
import { Text } from './Text'

export const ISSUE_META: Record<IssueKey, { letter: string; name: string; icon: LucideIcon }> = {
  damp: { letter: 'D', name: 'Damp', icon: Droplets },
  condensation: { letter: 'C', name: 'Condensation', icon: CloudFog },
  timber_decay: { letter: 'T', name: 'Timber', icon: TreePine },
  woodworm: { letter: 'W', name: 'Woodworm', icon: Bug },
}

export function IssueBadge({ issue, testID }: { issue: IssueKey; testID?: string }) {
  const { colors, radius, size } = useTheme()
  const { letter, name } = ISSUE_META[issue]
  return (
    <View
      testID={testID}
      accessible
      accessibilityLabel={name}
      style={[
        styles.badge,
        {
          minWidth: size.badge,
          minHeight: size.badge,
          borderRadius: radius.xs,
          backgroundColor: colors.tone[issue].soft,
        },
      ]}
    >
      <Text variant="overline" color={issue}>
        {letter}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({ badge: { alignItems: 'center', justifyContent: 'center' } })
