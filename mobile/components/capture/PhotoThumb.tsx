import { Image } from 'expo-image'
import { router } from 'expo-router'
import { Clock, TriangleAlert } from 'lucide-react-native'
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import type { PhotoView } from '@/lib/types'
import { useTheme } from '@/theme'

const STATUS = {
  uploaded: '',
  waiting: 'waiting to send',
  uploading: 'sending',
  failed: 'could not be sent',
}

export const openPhoto = (surveyId: string, photoId: string) =>
  router.push({ pathname: '/survey/[id]/photo/[photoId]', params: { id: surveyId, photoId } })

export function PhotoThumb({
  surveyId,
  photo,
  style,
}: {
  surveyId: string
  photo: PhotoView
  style: StyleProp<ViewStyle>
}) {
  const { colors, radius, space, size } = useTheme()
  const Icon = photo.status === 'failed' ? TriangleAlert : photo.status === 'uploaded' ? null : Clock
  return (
    <Pressable
      testID={`photo-${photo.id}`}
      accessibilityRole="imagebutton"
      accessibilityLabel={['Photo', photo.description, STATUS[photo.status]].filter(Boolean).join(', ')}
      onPress={() => openPhoto(surveyId, photo.id)}
      style={[{ borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.sunken }, style]}
    >
      <Image source={{ uri: photo.uri }} recyclingKey={photo.id} contentFit="cover" style={StyleSheet.absoluteFill} />
      {Icon ? (
        <View
          style={{
            position: 'absolute',
            right: space.xs,
            bottom: space.xs,
            padding: space.xs,
            borderRadius: radius.pill,
            backgroundColor: colors.surface,
          }}
        >
          <Icon
            size={size.icon.sm}
            color={photo.status === 'failed' ? colors.tone.red.solid : colors.inkMuted}
          />
        </View>
      ) : null}
    </Pressable>
  )
}
