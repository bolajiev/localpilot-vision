import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { toPng } from 'html-to-image'
import { BrandMark } from './components/BrandMark'
import { Icon } from './components/Icon'
import { AppScreen, screenDraft, type ScreenCtx } from './components/AppScreens'
import {
  ARTBOARD,
  SCREENS,
  STORAGE_KEY,
  buildBrief,
  createInitialState,
  getScreen,
  isValidState,
  loadSavedState,
  type ScreenDef,
  type ScreenDraft,
  type StudioState
} from './screens'

type Mode = 'edit' | 'preview'

interface ToastState {
  id: number
  text: string
  tone: 'ok' | 'error'
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [meta, base64] = dataUrl.split(',')
  const mime = /data:([^;]+)/.exec(meta ?? '')?.[1] ?? 'image/png'
  const binary = atob(base64 ?? '')
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  return new Blob([bytes], { type: mime })
}

function screenWidth(screen: ScreenDef): number {
  return screen.platform === 'mobile' ? ARTBOARD.mobile.width : ARTBOARD.desktop.width
}

function exportStem(screen: ScreenDef): string {
  const id = screen.id.replace(/^[md]-/, '')
  return `localpilot-${screen.platform === 'mobile' ? 'android' : 'desktop'}-${id}`
}

export default function App() {
  const [state, setState] = useState<StudioState>(() => loadSavedState() ?? createInitialState())
  const [screenId, setScreenId] = useState('m-home')
  const [mode, setMode] = useState<Mode>('edit')
  const [toast, setToast] = useState<ToastState | null>(null)
  const [busy, setBusy] = useState<'png' | 'brief' | null>(null)
  const [canvasHeight, setCanvasHeight] = useState(860)
  const [scale, setScale] = useState(1)

  const workspaceRef = useRef<HTMLElement | null>(null)
  const canvasRef = useRef<HTMLDivElement | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const toastTimer = useRef<number | null>(null)

  const active = useMemo(() => getScreen(screenId), [screenId])
  const draft = useMemo(() => screenDraft(state, active.id), [state, active.id])
  const hiddenCount = active.parts.filter((part) => draft.hidden[part.id]).length

  const showToast = useCallback((text: string, tone: ToastState['tone'] = 'ok') => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    setToast({ id: Date.now(), text, tone })
    toastTimer.current = window.setTimeout(() => setToast(null), 3200)
  }, [])

  useEffect(() => {
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current)
    }
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      // Storage may be unavailable; the editor still works in memory.
    }
  }, [state])

  const width = screenWidth(active)
  const framePad = active.platform === 'mobile' ? 12 : 0
  const displayWidth = width + framePad * 2

  useLayoutEffect(() => {
    const workspace = workspaceRef.current
    const canvas = canvasRef.current
    if (!workspace || !canvas) return
    const measure = () => {
      const padding = mode === 'preview' ? 64 : 84
      const available = Math.max(240, workspace.clientWidth - padding)
      setScale(Math.min(1, available / displayWidth))
      setCanvasHeight(Math.max(320, canvas.scrollHeight))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(workspace)
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [displayWidth, mode, screenId, active.id, state])

  useEffect(() => {
    workspaceRef.current?.scrollTo({ top: 0 })
  }, [screenId])

  const updateDraft = useCallback((id: string, updater: (current: ScreenDraft) => ScreenDraft) => {
    setState((previous) => {
      const current = previous.screens[id] ?? { texts: {}, hidden: {} }
      return { ...previous, screens: { ...previous.screens, [id]: updater(current) } }
    })
  }, [])

  const setText = useCallback(
    (key: string, value: string) => {
      updateDraft(active.id, (current) => ({
        ...current,
        texts: { ...current.texts, [key]: value }
      }))
    },
    [active.id, updateDraft]
  )

  const hidePart = useCallback(
    (partId: string) => {
      updateDraft(active.id, (current) => ({
        ...current,
        hidden: { ...current.hidden, [partId]: true }
      }))
    },
    [active.id, updateDraft]
  )

  const setPartHidden = useCallback(
    (partId: string, hidden: boolean) => {
      updateDraft(active.id, (current) => {
        const next = { ...current.hidden }
        if (hidden) next[partId] = true
        else delete next[partId]
        return { ...current, hidden: next }
      })
    },
    [active.id, updateDraft]
  )

  const restoreAllParts = useCallback(() => {
    updateDraft(active.id, (current) => ({ ...current, hidden: {} }))
  }, [active.id, updateDraft])

  const ctx: ScreenCtx = useMemo(
    () => ({
      edit: mode === 'edit',
      screen: active,
      draft,
      setText,
      hidePart
    }),
    [mode, active, draft, setText, hidePart]
  )

  const resetAll = () => {
    const ok = window.confirm('Reset every app screen to the original UI and copy? This cannot be undone.')
    if (!ok) return
    setState(createInitialState())
    setScreenId('m-home')
    setMode('edit')
    showToast('All app screens reset to original')
  }

  const exportJson = () => {
    const payload = {
      format: 'localpilot-app-ui-studio',
      exportedAt: new Date().toISOString(),
      activeScreenId: active.id,
      state
    }
    downloadBlob(
      new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }),
      `localpilot-app-ui-${active.id}.json`
    )
    showToast('App UI JSON downloaded — send it with your PNG')
  }

  const copyBrief = async () => {
    setBusy('brief')
    try {
      await navigator.clipboard.writeText(buildBrief(state, active))
      showToast('App UI change brief copied')
    } catch {
      showToast('Clipboard blocked — use JSON instead', 'error')
    } finally {
      setBusy(null)
    }
  }

  const downloadPng = async () => {
    const canvas = canvasRef.current
    if (!canvas || busy === 'png') return
    setBusy('png')
    try {
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
      canvas.setAttribute('data-exporting', 'true')
      await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
      const height = Math.max(320, canvas.scrollHeight)
      const dataUrl = await toPng(canvas, {
        width,
        height,
        pixelRatio: active.platform === 'mobile' ? 3 : 1.5,
        cacheBust: true,
        backgroundColor: active.platform === 'mobile' ? '#0A0B0D' : '#F7F7F2',
        filter: (node) =>
          !(node instanceof HTMLElement && (node.dataset.exportIgnore === 'true' || node.classList.contains('edit-ui')))
      })
      downloadBlob(dataUrlToBlob(dataUrl), `${exportStem(active)}.png`)
      showToast(`${active.platform === 'mobile' ? 'Android' : 'Desktop'} · ${active.label} PNG downloaded`)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not create the image'
      showToast(`PNG export failed: ${message}`, 'error')
    } finally {
      canvas.removeAttribute('data-exporting')
      setBusy(null)
    }
  }

  const onImportFile = async (file: File | undefined) => {
    if (!file) return
    try {
      const text = await file.text()
      const parsed: unknown = JSON.parse(text)
      const candidate =
        parsed && typeof parsed === 'object' && 'state' in parsed
          ? (parsed as { state?: unknown }).state
          : parsed
      if (!isValidState(candidate)) {
        showToast('That JSON is not a LocalPilot App UI export', 'error')
        return
      }
      setState(candidate)
      setMode('edit')
      if (candidate.screens) {
        const preferred = parsed && typeof parsed === 'object' && 'activeScreenId' in parsed ? (parsed as { activeScreenId?: unknown }).activeScreenId : undefined
        if (typeof preferred === 'string' && SCREENS.some((screen) => screen.id === preferred)) {
          setScreenId(preferred)
        }
      }
      showToast('App UI JSON imported')
    } catch {
      showToast('Could not read that JSON file', 'error')
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const mobileScreens = SCREENS.filter((screen) => screen.platform === 'mobile')
  const desktopScreens = SCREENS.filter((screen) => screen.platform === 'desktop')

  return (
    <div className={`studio app-ui-studio${mode === 'preview' ? ' is-preview' : ''}`}>
      {mode === 'edit' ? (
        <aside className="sidebar">
          <div className="side-brand">
            <BrandMark size={34} ring="currentColor" />
            <div>
              <strong>LocalPilot Vision</strong>
              <span>App UI Studio</span>
            </div>
          </div>

          <div className="side-scroll">
            <section className="side-block">
              <div className="side-heading">
                <span>Android app</span>
                <span className="side-count">{mobileScreens.length} screens</span>
              </div>
              <nav className="page-list" aria-label="Android app screens">
                {mobileScreens.map((screen) => (
                  <button
                    key={screen.id}
                    type="button"
                    className={`page-btn${screen.id === active.id ? ' is-active' : ''}`}
                    aria-current={screen.id === active.id ? 'page' : undefined}
                    title={screen.caption}
                    onClick={() => setScreenId(screen.id)}
                  >
                    <i aria-hidden="true" />
                    <span>{screen.label}</span>
                    <small className="page-tag">app</small>
                  </button>
                ))}
              </nav>
            </section>

            <section className="side-block">
              <div className="side-heading">
                <span>Desktop app</span>
                <span className="side-count">{desktopScreens.length} screens</span>
              </div>
              <nav className="page-list" aria-label="Desktop app screens">
                {desktopScreens.map((screen) => (
                  <button
                    key={screen.id}
                    type="button"
                    className={`page-btn${screen.id === active.id ? ' is-active' : ''}`}
                    aria-current={screen.id === active.id ? 'page' : undefined}
                    title={screen.caption}
                    onClick={() => setScreenId(screen.id)}
                  >
                    <i aria-hidden="true" />
                    <span>{screen.label}</span>
                    <small className="page-tag">desktop</small>
                  </button>
                ))}
              </nav>
            </section>

            <section className="side-block">
              <div className="side-heading">
                <span>Components on this screen</span>
                <span className="side-count">
                  {active.parts.length - hiddenCount}/{active.parts.length}
                </span>
              </div>
              <ul className="layer-list">
                {active.parts.map((part) => {
                  const hidden = Boolean(draft.hidden[part.id])
                  return (
                    <li key={part.id} className={`layer-row${hidden ? ' is-hidden' : ''}`}>
                      <span className="layer-main static">
                        <small>{part.id}</small>
                        <span>{part.label}</span>
                      </span>
                      <div className="layer-actions">
                        <button
                          type="button"
                          className={`mini-btn${hidden ? ' mini-btn-show' : ''}`}
                          aria-label={hidden ? `Restore ${part.label}` : `Remove ${part.label}`}
                          title={hidden ? 'Restore component' : 'Remove component'}
                          onClick={() => setPartHidden(part.id, !hidden)}
                        >
                          <Icon name={hidden ? 'eye' : 'eyeOff'} size={13} />
                        </button>
                      </div>
                    </li>
                  )
                })}
              </ul>
              {hiddenCount > 0 ? (
                <button type="button" className="restore-all" onClick={restoreAllParts}>
                  <Icon name="reset" size={12} /> Restore all components
                </button>
              ) : null}
            </section>
          </div>

          <div className="side-foot">
            <strong>How to edit</strong>
            <p>
              Click any text in the app UI to rewrite it. Hover a component and tap × to remove it; restore it with the eye
              list. Download PNG + JSON and send both back for changes.
            </p>
          </div>
        </aside>
      ) : null}

      <div className="stage">
        {mode === 'edit' ? (
          <header className="topbar">
            <div className="topbar-title">
              <h1>{active.label}</h1>
              <span>
                {active.platform === 'mobile' ? 'Android app' : 'Desktop app'} · {active.caption}
              </span>
            </div>
            <div className="topbar-actions">
              <button type="button" className="ui-btn" onClick={copyBrief} disabled={busy === 'brief'}>
                <Icon name="copy" size={14} /> {busy === 'brief' ? 'Copying…' : 'Copy brief'}
              </button>
              <button type="button" className="ui-btn" onClick={() => fileInputRef.current?.click()}>
                <Icon name="upload" size={14} /> Import
              </button>
              <button type="button" className="ui-btn" onClick={exportJson}>
                <Icon name="download" size={14} /> JSON
              </button>
              <button type="button" className="ui-btn" onClick={resetAll} title="Reset all app screens">
                <Icon name="reset" size={14} /> Reset
              </button>
              <button type="button" className="ui-btn" onClick={() => setMode('preview')}>
                <Icon name="preview" size={14} /> Preview
              </button>
              <button type="button" className="ui-btn ui-btn-primary" onClick={() => void downloadPng()} disabled={busy === 'png'}>
                <Icon name="download" size={14} /> {busy === 'png' ? 'Exporting…' : 'Download PNG'}
              </button>
            </div>
          </header>
        ) : (
          <div className="preview-bar">
            <span className="preview-label">
              Preview · {active.platform === 'mobile' ? 'Android' : 'Desktop'} · {active.label}
            </span>
            <button type="button" className="ui-btn" onClick={() => setMode('edit')}>
              <Icon name="edit" size={14} /> Edit
            </button>
            <button type="button" className="ui-btn ui-btn-primary" onClick={() => void downloadPng()} disabled={busy === 'png'}>
              <Icon name="download" size={14} /> {busy === 'png' ? 'Exporting…' : 'Download PNG'}
            </button>
          </div>
        )}

        <main className={`workspace${mode === 'preview' ? ' workspace-preview' : ''}`} ref={workspaceRef}>
          {mode === 'edit' ? (
            <div className="canvas-caption" style={{ width: Math.round(displayWidth * scale) }}>
              <span>
                {active.platform === 'mobile' ? 'Android app' : 'Desktop app'} · {width}px · {Math.round(scale * 100)}%
                {active.platform === 'desktop' ? ` × ${canvasHeight}px` : ''}
              </span>
              <span>Click text to rewrite · hover a component to remove it</span>
            </div>
          ) : null}

          <div
            className="canvas-scaler"
            style={{
              width: Math.round(displayWidth * scale),
              height: Math.round((canvasHeight + framePad * 2) * scale)
            }}
          >
            <div
              className={`canvas-frame-wrap ${active.platform}${mode === 'edit' ? ' is-editing' : ''}`}
              style={{
                width: displayWidth,
                padding: framePad,
                transform: `scale(${scale})`
              }}
            >
              <div
                className={`screen-canvas ${active.platform}${mode === 'edit' ? ' is-editing' : ''}`}
                data-platform={active.platform}
                data-screen={active.id}
                ref={canvasRef}
                style={{ width }}
              >
                <AppScreen screen={active} ctx={ctx} />
              </div>
            </div>
          </div>

          {mode === 'edit' ? (
            <div className="canvas-endnote" style={{ width: Math.round(displayWidth * scale) }}>
              {hiddenCount > 0
                ? `${hiddenCount} component${hiddenCount === 1 ? '' : 's'} removed on this screen — restore from the sidebar`
                : 'Full app screen · nothing hidden'}
            </div>
          ) : null}
        </main>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(event) => void onImportFile(event.target.files?.[0])}
      />

      {toast ? (
        <div className={`toast${toast.tone === 'error' ? ' toast-error' : ''}`} role="status" aria-live="polite">
          {toast.text}
        </div>
      ) : null}
    </div>
  )
}
