// Runs as Android: that is the platform we ship first. The cache lives outside
// the repo so it never touches the EAS fingerprint.
module.exports = {
  preset: 'jest-expo/android',
  cacheDirectory: '/tmp/ttdp-surveys-jest-cache',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
  modulePaths: ['<rootDir>/node_modules'],
  moduleNameMapper: {
    '^@core$': '<rootDir>/../survey-system/src/lib/survey-core/index.ts',
    '^@core/(.*)$': '<rootDir>/../survey-system/src/lib/survey-core/$1',
    '^@/(.*)$': '<rootDir>/$1',
  },
  transformIgnorePatterns: [
    '/node_modules/(?!(.pnpm|react-native|@react-native|@react-native-community|expo|@expo|react-navigation|@react-navigation|standard-navigation|lucide-react-native))',
  ],
}
