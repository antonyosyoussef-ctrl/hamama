/**
 * Web stub for `expo-speech-recognition`.
 * Voice ordering is mobile-only; on web we expose no-op shims so the bundle resolves.
 */
const noop = () => {}

const ExpoSpeechRecognitionModule = {
  start: noop,
  stop: noop,
  abort: noop,
  requestPermissionsAsync: async () => ({ granted: false, status: 'denied' as const }),
  getPermissionsAsync: async () => ({ granted: false, status: 'denied' as const }),
  isRecognitionAvailable: () => false,
  getSupportedLocales: async () => ({ locales: [] }),
  addListener: () => ({ remove: noop }),
  removeAllListeners: noop,
}

export default ExpoSpeechRecognitionModule

export function useSpeechRecognitionEvent(_eventName: string, _handler: (...args: unknown[]) => void): void {
  // no-op on web
}

export const ExpoSpeechRecognitionErrorCode = {} as Record<string, string>
