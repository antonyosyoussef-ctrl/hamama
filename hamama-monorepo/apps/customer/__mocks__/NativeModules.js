/**
 * Mock for react-native/Libraries/BatchedBridge/NativeModules
 *
 * jest-expo@54 preset/setup.js does:
 *   const mockNativeModules = require('react-native/Libraries/BatchedBridge/NativeModules').default;
 *
 * In react-native@0.76, this module's CJS shape changed and `.default` is undefined,
 * causing "Object.defineProperty called on non-object" at line 47.
 *
 * This mock returns an object that has `.default` pointing to itself so jest-expo can
 * call Object.defineProperty on it safely.
 */
const nativeModulesMock = {
  UIManager: {
    measure: jest.fn(),
    measureInWindow: jest.fn(),
    measureLayout: jest.fn(),
    dispatchViewManagerCommand: jest.fn(),
    setJSResponder: jest.fn(),
    clearJSResponder: jest.fn(),
  },
  Linking: {
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    openURL: jest.fn(),
    canOpenURL: jest.fn(),
    getInitialURL: jest.fn(),
  },
  StatusBarManager: { HEIGHT: 42, setColor: jest.fn(), setStyle: jest.fn(), setHidden: jest.fn() },
  Networking: { sendRequest: jest.fn(), abortRequest: jest.fn() },
  SettingsManager: { settings: {} },
  AsyncLocalStorage: {
    multiGet: jest.fn(),
    multiSet: jest.fn(),
    multiRemove: jest.fn(),
    multiMerge: jest.fn(),
    clear: jest.fn(),
    getAllKeys: jest.fn(),
  },
  ImageLoader: {
    prefetchImage: jest.fn(),
    getSize: jest.fn((uri, success) => process.nextTick(() => success(320, 240))),
  },
  ImageViewManager: {
    prefetchImage: jest.fn(),
    getSize: jest.fn((uri, success) => process.nextTick(() => success(320, 240))),
  },
  Clipboard: { getString: jest.fn(), setString: jest.fn() },
  Vibration: { vibrate: jest.fn(), cancel: jest.fn() },
}

// jest-expo reads .default
nativeModulesMock.default = nativeModulesMock

module.exports = nativeModulesMock
