// Mock react-native for Node.js test environment
const reactNativeMock = {
  StyleSheet: {
    create: (styles: Record<string, unknown>) => styles,
    absoluteFill: {},
    absoluteFillObject: {},
  },
  Animated: {
    Value: class {
      constructor(_value: number) {}
      interpolate(_config: unknown) {
        return {}
      }
    },
    loop: jest.fn(),
    sequence: jest.fn(),
    timing: jest.fn(() => ({ start: jest.fn((cb?: () => void) => cb?.()) })),
    View: 'View',
  },
  AppState: {
    currentState: 'active' as const,
    addEventListener: jest.fn(() => ({ remove: jest.fn() })),
  },
  View: 'View',
  Text: 'Text',
  I18nManager: {
    isRTL: true,
    forceRTL: jest.fn(),
  },
  useWindowDimensions: jest.fn(() => ({ width: 375, height: 812 })),
}

export default reactNativeMock

export const StyleSheet = reactNativeMock.StyleSheet
export const Animated = reactNativeMock.Animated
export const AppState = reactNativeMock.AppState
export const useWindowDimensions = reactNativeMock.useWindowDimensions
export const View = reactNativeMock.View
export const Text = reactNativeMock.Text
export const I18nManager = reactNativeMock.I18nManager
