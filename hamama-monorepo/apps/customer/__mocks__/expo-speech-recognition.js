/**
 * Mock for expo-speech-recognition — Story 12.3: Arabic Voice Ordering
 *
 * Provides controllable mock implementations for tests.
 * useSpeechRecognitionEvent keeps only the LATEST callback per event
 * (mirrors real hook cleanup/re-register behavior on re-renders).
 */

let permissionGranted = true
const eventListeners = {}

const ExpoSpeechRecognitionModule = {
  requestPermissionsAsync: jest.fn(async () => ({
    granted: permissionGranted,
    canAskAgain: true,
    status: permissionGranted ? 'granted' : 'denied',
    expires: 'never',
  })),
  start: jest.fn(),
  abort: jest.fn(),
  stop: jest.fn(),

  // Test helpers
  __setPermissionGranted(granted) {
    permissionGranted = granted
  },
  __resetMocks() {
    permissionGranted = true
    this.requestPermissionsAsync.mockClear()
    this.start.mockClear()
    this.abort.mockClear()
    this.stop.mockClear()
    Object.keys(eventListeners).forEach((key) => delete eventListeners[key])
  },
}

// Only keep the latest registered callback per event (mirrors real cleanup on re-renders)
function useSpeechRecognitionEvent(event, callback) {
  eventListeners[event] = callback
}

/** Test helper — fire a mocked speech event. */
function __fireSpeechEvent(event, payload) {
  const cb = eventListeners[event]
  if (cb) cb(payload)
}

module.exports = {
  __esModule: true,
  default: ExpoSpeechRecognitionModule,
  useSpeechRecognitionEvent,
  __fireSpeechEvent,
}
