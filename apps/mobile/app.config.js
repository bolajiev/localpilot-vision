// Dynamic Expo config. Keeps app.json as the static source of truth and adds
// EAS Update settings only when EXPO_UPDATES_URL / EAS_PROJECT_ID are provided
// (for example during `eas build` / `eas update`).
module.exports = ({ config }) => {
  const linkedProjectId = config.extra?.eas?.projectId ?? ''
  const projectId = (process.env.EAS_PROJECT_ID ?? linkedProjectId).trim()
  const updatesUrl = (
    process.env.EXPO_UPDATES_URL ?? (projectId ? `https://u.expo.dev/${projectId}` : '')
  ).trim()
  const runtimeOverride = (process.env.AURA_RUNTIME_VERSION ?? '').trim()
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
          runtimeVersion: runtimeOverride || { policy: 'appVersion' }
        }
      : {}),
    extra,
    plugins
  }
}
