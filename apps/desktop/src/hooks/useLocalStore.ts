import { useCallback, useEffect, useRef, useState } from 'react'
import type { LocalStoreData } from '../../electron/shared/ipc'

export type SaveState = 'idle' | 'saving' | 'saved' | 'error'

function fallbackStore(): LocalStoreData {
  return {
    version: 1,
    deviceId: crypto.randomUUID(),
    conversations: [],
    messages: [],
    attachments: [],
    runs: [],
    settings: { syncEnabled: false, theme: 'dark', onboarded: false }
  }
}

/**
 * Local-first store bridge. State is kept in React for rendering, persisted
 * through the main process, and mirrored in a synchronously updated ref so
 * follow-up actions (sync, analysis) always read the latest snapshot.
 */
export function useLocalStore() {
  const [data, setData] = useState<LocalStoreData | null>(null)
  const dataRef = useRef<LocalStoreData | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [saveState, setSaveState] = useState<SaveState>('idle')
  const skipNextSave = useRef(true)
  const saveChain = useRef<Promise<void>>(Promise.resolve())

  useEffect(() => {
    let cancelled = false
    window.aura.store
      .load()
      .then((loaded) => {
        if (cancelled) return
        const migrated =
          loaded.settings.theme === 'dark'
            ? loaded
            : { ...loaded, settings: { ...loaded.settings, theme: 'dark' as const } }
        dataRef.current = migrated
        // Persist the one-time migration from the legacy Daylight theme.
        skipNextSave.current = migrated === loaded
        setData(migrated)
      })
      .catch((error: unknown) => {
        if (cancelled) return
        const message = error instanceof Error ? error.message : 'Could not load local data'
        setLoadError(message)
        const fallback = fallbackStore()
        dataRef.current = fallback
        skipNextSave.current = true
        setData(fallback)
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!data) return
    if (skipNextSave.current) {
      skipNextSave.current = false
      return
    }
    setSaveState('saving')
    const snapshot = data
    const handle = setTimeout(() => {
      saveChain.current = saveChain.current
        .catch(() => undefined)
        .then(() => window.aura.store.save(snapshot))
        .then(() => {
          setSaveState('saved')
        })
        .catch(() => {
          setSaveState('error')
        })
    }, 250)
    return () => clearTimeout(handle)
  }, [data])

  const update = useCallback((updater: (previous: LocalStoreData) => LocalStoreData): LocalStoreData | null => {
    const previous = dataRef.current
    if (!previous) return null
    const next = updater(previous)
    if (next === previous) return previous
    dataRef.current = next
    setData(next)
    return next
  }, [])

  const replace = useCallback((next: LocalStoreData): void => {
    dataRef.current = next
    skipNextSave.current = true
    setData(next)
  }, [])

  return { data, dataRef, update, replace, saveState, loadError }
}
