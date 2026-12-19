// Dynamic Expo config. Keeps app.json as the static source of truth and adds
// EAS Update settings only when EXPO_UPDATES_URL / EAS_PROJECT_ID are provided
// (for example during `eas build` / `eas update`).
module.exports = ({ config }) => {
  const updatesUrl = (process.env.EXPO_UPDATES_URL ?? '').trim()
  const projectId = (process.env.EAS_PROJECT_ID ?? '').trim()
  const extra = { ...(config.extra ?? {}) }
  if (projectId) {
    extra.eas = { ...(extra.eas ?? {}), projectId }
  }
  const plugins = [...(config.plugins ?? [])]
  const hasUpdatesPlugin = plugins.some((plugin) =>
    (Array.isArray(plugin) ? plugin[0] : plugin) === 'expo-updates'
  )
  if (updatesUrl && !hasUpdatesPlugin) plugins.push('expo-updates')

  return {
    ...config,
    ...(updatesUrl
      ? {
          updates: {
            url: updatesUrl,
            enabled: true,
            checkAutomatically: 'ON_LOAD',
            fallbackToCacheTimeout: 0
          },
          runtimeVersion: { policy: 'appVersion' }
        }
      : {}),
    extra,
    plugins
  }
}
