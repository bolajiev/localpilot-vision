export {}

declare global {
  // Expo inlines EXPO_PUBLIC_* variables at bundle time.
  var process: {
    env: Record<string, string | undefined>
  }
}
