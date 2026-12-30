/* eslint-disable @typescript-eslint/no-require-imports -- jest.mock factories must require */
// Native modules that have no implementation under Jest
import 'react-native-gesture-handler/jestSetup'

jest.mock('react-native-worklets', () => require('react-native-worklets/lib/module/mock'))
jest.mock('react-native-reanimated', () => ({
  ...require('react-native-reanimated/mock'),
  // Missing from the bundled mock
  useReducedMotion: () => false,
}))
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default)
jest.mock('expo-haptics', () => ({
  AndroidHaptics: {},
  ImpactFeedbackStyle: {},
  NotificationFeedbackType: {},
  impactAsync: jest.fn(),
  selectionAsync: jest.fn(),
  notificationAsync: jest.fn(),
  performAndroidHapticsAsync: jest.fn(),
}))
// Jest resolves the ESM build, which it cannot parse; point it at the CommonJS one
jest.mock('lucide-react-native', () => require('./node_modules/lucide-react-native/dist/cjs/lucide-react-native.js'))
// The app waits for its typeface; under Jest it is always ready
jest.mock('expo-font', () => ({ ...jest.requireActual('expo-font'), useFonts: () => [true, null] }))
