import { Image } from 'expo-image'
import { router } from 'expo-router'
import { Clock, PenLine, TriangleAlert, type LucideIcon } from 'lucide-react-native'
import { useEffect, useState } from 'react'
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated'
import { PressableScale } from '@/components/ui'
import type { PhotoView } from '@/lib/types'
import { useMotion, useTheme } from '@/theme'

const STATUS = {
  uploaded: '',
  waiting: 'waiting to send',
  uploading: 'sending',
  failed: 'could not be sent',
}

export const openPhoto = (surveyId: string, photoId: string) =>
  router.push({ pathname: '/survey/[id]/photo/[photoId]', params: { id: surveyId, photoId } })

export const photoLabel = (photo: PhotoView) =>
  ['Photo', photo.description, STATUS[photo.status]].filter(Boolean).join(', ')

/** A small mark on a photo: how it is doing, or that it has been drawn on. Nothing is shown once sent. */
export function PhotoBadge({
  icon: Icon,
  alert,
  size: across,
  style,
  testID,
}: {
  icon: LucideIcon
  alert?: boolean
  size?: number
  style?: StyleProp<ViewStyle>
  testID?: string
}) {
  const { colors, radius, size, space } = useTheme()
  const box = across ?? size.badge
  return (
    <View
      testID={testID}
      collapsable={false}
      pointerEvents="none"
      style={[
        styles.badge,
        {
          width: box,
          height: box,
          borderRadius: radius.pill,
          backgroundColor: alert ? colors.tone.amber.solid : colors.scrim,
        },
        style,
      ]}
    >
      <Icon size={across ? size.icon.xs : size.icon.xs - space.xxs} color={colors.scrimInk} />
    </View>
  )
}

export const statusIcon = (status: PhotoView['status']) =>
  status === 'failed' ? TriangleAlert : status === 'uploaded' ? null : Clock

export function PhotoThumb({
  surveyId,
  photo,
  style,
  arrive = false,
}: {
  surveyId: string
  photo: PhotoView
  style: StyleProp<ViewStyle>
  /** Springs in: for a photo added while the screen is open */
  arrive?: boolean
}) {
  const { colors, radius, space, size } = useTheme()
  const motion = useMotion()
  const [enter] = useState(arrive)
  const scale = useSharedValue(enter && !motion.reduced ? 0.8 : 1)
  const opacity = useSharedValue(enter ? 0 : 1)
  useEffect(() => {
    scale.set(motion.spring('pop')(1))
    opacity.set(motion.fade(1))
  }, [motion, scale, opacity])
  const animated = useAnimatedStyle(() => ({ opacity: opacity.get(), transform: [{ scale: scale.get() }] }))
  const status = statusIcon(photo.status)

  return (
    <Animated.View collapsable={false} style={animated}>
      <PressableScale
        testID={`photo-${photo.id}`}
        kind="tile"
        accessibilityRole="imagebutton"
        accessibilityLabel={photoLabel(photo)}
        onPress={() => openPhoto(surveyId, photo.id)}
        style={[
          styles.tile,
          {
            borderRadius: radius.md,
            borderWidth: size.hairline,
            borderColor: colors.hairline,
            backgroundColor: colors.sunken,
          },
          style,
        ]}
      >
        <Image source={{ uri: photo.uri }} recyclingKey={photo.id} contentFit="cover" style={StyleSheet.absoluteFill} />
        {photo.strokes.length ? <PhotoBadge icon={PenLine} style={{ left: space.xs, bottom: space.xs }} /> : null}
        {status ? (
          <PhotoBadge icon={status} alert={photo.status === 'failed'} style={{ right: space.xs, bottom: space.xs }} />
        ) : null}
      </PressableScale>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  tile: { overflow: 'hidden' },
  badge: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
})
