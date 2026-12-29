import { Camera } from 'lucide-react-native'
import { Pressable, ScrollView, View } from 'react-native'
import { haptics, Text } from '@/components/ui'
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
  testID?: string
}

export function PhotoStrip({ surveyId, target, photos, title, testID = 'photos' }: PhotoStripProps) {
  const { colors, radius, space, size } = useTheme()
  const { open, element } = usePhotoAdd(surveyId, target)
  const tile = { width: size.key * 1.5, height: size.key * 1.5 }
  return (
    <View testID={testID} style={{ gap: space.sm }}>
      {title ? <Text variant="bodyStrong">{title}</Text> : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
        <Pressable
          testID={`${testID}-add`}
          accessibilityRole="button"
          accessibilityLabel={title ? `Add a photo, ${title}` : 'Add a photo'}
          onPress={() => {
            haptics.tap()
            open()
          }}
          style={({ pressed }) => [
            tile,
            {
              alignItems: 'center',
              justifyContent: 'center',
              gap: space.xs,
              borderRadius: radius.lg,
              backgroundColor: pressed ? colors.sunken : colors.accentSoft,
            },
          ]}
        >
          <Camera size={size.icon.xl} color={colors.accentInk} />
          <Text variant="caption" color="accentInk">
            Add photo
          </Text>
        </Pressable>
        {photos.map((photo) => (
          <PhotoThumb key={photo.id} surveyId={surveyId} photo={photo} style={tile} />
        ))}
      </ScrollView>
      {element}
    </View>
  )
}
