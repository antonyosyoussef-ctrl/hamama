/** @type {import('jest').Config} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src'],
  testMatch: ['**/__tests__/**/*.test.ts', '**/__tests__/**/*.test.tsx'],
  moduleNameMapper: {
    // Mock React Native modules — not available in Node test env
    'react-native': '<rootDir>/src/__mocks__/react-native.ts',
    'expo-linear-gradient': '<rootDir>/src/__mocks__/expo-linear-gradient.ts',
    '@expo-google-fonts/tajawal': '<rootDir>/src/__mocks__/@expo-google-fonts/tajawal.ts',
    'expo-font': '<rootDir>/src/__mocks__/expo-font.ts',
    // Stub binary font assets — expo-font require() calls in test environment
    '\\.ttf$': '<rootDir>/src/__mocks__/file-asset.ts',
    'lottie-react-native': '<rootDir>/src/__mocks__/lottie-react-native.ts',
    '@react-native-async-storage/async-storage': '<rootDir>/src/__mocks__/@react-native-async-storage/async-storage.ts',
  },
  transform: {
    '^.+\\.tsx?$': ['ts-jest', { tsconfig: { jsx: 'react' } }],
  },
}
