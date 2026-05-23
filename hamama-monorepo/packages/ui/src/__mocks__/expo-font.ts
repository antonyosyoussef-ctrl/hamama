// Mock expo-font
export function useFonts(_fonts: Record<string, unknown>) {
  return [true, null]
}
export function loadAsync(_fonts: Record<string, unknown>) {
  return Promise.resolve()
}
