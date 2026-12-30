import { Camera } from 'lucide-react-native'
import { useState } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { PressableScale, Text } from '@/components/ui'
import type { PhotoTarget, PhotoView } from '@/lib/types'
import { useTheme } from '@/theme'
import { PhotoThumb } from './PhotoThumb'
import { usePhotoAdd } from './usePhotoAdd'

export type PhotoStripProps = {
  surveyId: string
  /** Where new photos go */
  target: PhotoTarget
  /** Shown exactly as given: the caller filters */
  photos: PhotoView[]
  title?: string
  /** The title is still spoken, but something nearby already shows it */
  hideTitle?: boolean
  testID?: string
}

export function PhotoStrip({ surveyId, target, photos, title, hideTitle, testID = 'photos' }: PhotoStripProps) {
  const { colors, radius, space, size } = useTheme()
  const { open, element } = usePhotoAdd(surveyId, target)
  const [present] = useState(() => new Set(photos.map((p) => p.id)))
  const across = space.giant + space.xxxl
  const tile = { width: across, height: across }
  return (
    <View testID={testID} style={{ gap: space.sm }}>
      {title && !hideTitle ? <Text variant="bodyStrong">{title}</Text> : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
        <PressableScale
          testID={`${testID}-add`}
          kind="tile"
          haptic="tap"
          accessibilityRole="button"
          accessibilityLabel={title ? `Add a photo, ${title}` : 'Add a photo'}
          onPress={open}
          style={(pressed) => [
            styles.add,
            {
              // Grows with the words at large text sizes
              minWidth: across,
              minHeight: across,
              gap: space.xs,
              padding: space.xs,
              borderRadius: radius.md,
              borderWidth: size.border,
              borderColor: colors.accent,
              backgroundColor: pressed ? colors.sunken : colors.accentSoft,
            },
          ]}
        >
          <Camera size={size.icon.lg} color={colors.accentInk} />
          {photos.length ? null : (
            <Text variant="caption" color="accentInk">
              Add photo
            </Text>
          )}
        </PressableScale>
        {photos.map((photo) => (
          <PhotoThumb key={photo.id} surveyId={surveyId} photo={photo} style={tile} arrive={!present.has(photo.id)} />
        ))}
      </ScrollView>
      {element}
    </View>
  )
}

const styles = StyleSheet.create({ add: { alignItems: 'center', justifyContent: 'center', borderStyle: 'dashed' } })
