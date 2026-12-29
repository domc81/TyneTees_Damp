import * as Haptics from 'expo-haptics'
import { Platform } from 'react-native'

// Android uses the view haptics engine: crisper than the vibrator and needs no permission
const run = (android: Haptics.AndroidHaptics, ios: () => Promise<void>) => {
  const p = Platform.OS === 'android' ? Haptics.performAndroidHapticsAsync(android) : ios()
  p?.catch(() => {})
}

export const haptics = {
  tap: () =>
    run(Haptics.AndroidHaptics.Keyboard_Tap, () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  select: () => run(Haptics.AndroidHaptics.Context_Click, () => Haptics.selectionAsync()),
  commit: () =>
    run(Haptics.AndroidHaptics.Confirm, () =>
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
    ),
}
