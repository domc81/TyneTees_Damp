import * as Haptics from 'expo-haptics'
import { Platform } from 'react-native'

// Android uses the view haptics engine: crisper than the vibrator and needs no permission
const run = (android: Haptics.AndroidHaptics, ios: () => Promise<void>) => {
  const p = Platform.OS === 'android' ? Haptics.performAndroidHapticsAsync(android) : ios()
  p?.catch(() => {})
}

const notify = (type: Haptics.NotificationFeedbackType) => Haptics.notificationAsync(type)

export const haptics = {
  tap: () =>
    run(Haptics.AndroidHaptics.Keyboard_Tap, () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  select: () => run(Haptics.AndroidHaptics.Context_Click, () => Haptics.selectionAsync()),
  commit: () =>
    run(Haptics.AndroidHaptics.Confirm, () => notify(Haptics.NotificationFeedbackType.Success)),
  warn: () => run(Haptics.AndroidHaptics.Reject, () => notify(Haptics.NotificationFeedbackType.Warning)),
  error: () => run(Haptics.AndroidHaptics.Reject, () => notify(Haptics.NotificationFeedbackType.Error)),
  celebrate: () => {
    run(Haptics.AndroidHaptics.Long_Press, () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy))
    setTimeout(
      () => run(Haptics.AndroidHaptics.Confirm, () => notify(Haptics.NotificationFeedbackType.Success)),
      120
    )
  },
}

export type HapticName = keyof typeof haptics
