/**
 * Jest setup — patches NativeModules.default so jest-expo@54 setup.js
 * (line 47: Object.defineProperty(mockNativeModules, ...)) doesn't throw
 * "Object.defineProperty called on non-object" when react-native@0.76
 * changed the NativeModules export shape.
 */
const NativeModules = require('react-native/Libraries/BatchedBridge/NativeModules');
if (NativeModules && typeof NativeModules === 'object' && !NativeModules.default) {
  NativeModules.default = NativeModules;
}
