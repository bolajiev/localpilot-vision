import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { toPng } from 'html-to-image'
import { BrandMark } from './components/BrandMark'
import { Icon } from './components/Icon'
import { SitePage, type SiteHandlers } from './components/SitePage'
import {
  INITIAL_SITE,
  SECTION_KIND_LABEL,
  STORAGE_KEY,
  buildBrief,
  cloneSite,
  isValidSite,
  loadSavedSite,
  makeBox,
  makeSection,
  sectionTitle,
  type BoxesData,
  type CtaData,
  type HeroData,
  type PageDef,
  type PageId,
  type Section,
  type SectionKind,
  type SiteState,
  type SplitData,
  type StudioMode,
  type Viewport
} from './site'

const VIEW_WIDTH: Record<Viewport, number> = { desktop: 1440, mobile: 430 }

interface ToastState {
  id: number
  text: string
  tone: 'ok' | 'error'
}

function mapSection(site: SiteState, sectionId: string, fn: (section: Section) => Section): SiteState {
  return {
    ...site,
    pages: site.pages.map((page) => ({
      ...page,
      sections: page.sections.map((section) => (section.id === sectionId ? fn(section) : section))
    }))
  }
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

function ViewportToggle({
  viewport,
  onChange
}: {
  viewport: Viewport
  onChange: (viewport: Viewport) => void
}) {
  return (
    <div className="ui-segment" role="group" aria-label="Preview width">
      <button
        type="button"
        className={viewport === 'desktop' ? 'is-active' : ''}
        aria-pressed={viewport === 'desktop'}
        onClick={() => onChange('desktop')}
      >
        <Icon name="desktop" size={15} />
        Desktop
      </button>
      <button
        type="button"
        className={viewport === 'mobile' ? 'is-active' : ''}
        aria-pressed={viewport === 'mobile'}
        onClick={() => onChange('mobile')}
      >
        <Icon name="phone" size={15} />
        Mobile
      </button>
    </div>
  )
}

export default function App() {
  const [site, setSite] = useState<SiteState>(() => loadSavedSite() ?? cloneSite(INITIAL_SITE))
  const [activePageId, setActivePageId] = useState<PageId>('home')
  const [viewport, setViewport] = useState<Viewport>('desktop')
  const [mode, setMode] = useState<StudioMode>('edit')
  const [addKind, setAddKind] = useState<SectionKind>('boxes')
  const [toast, setToast] = useState<ToastState | null>(null)
  const [busy, setBusy] = useState<'png' | 'brief' | null>(null)
  const [canvasHeight, setCanvasHeight] = useState(900)
  const [scale, setScale] = useState(1)
  const [pendingScroll, setPendingScroll] = useState<string | null>(null)

  const workspaceRef = useRef<HTMLElement | null>(null)
  const canvasRef = useRef<HTMLDivElement | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const toastTimer = useRef<number | null>(null)

  const activePage = useMemo<PageDef>(
    () => site.pages.find((page) => page.id === activePageId) ?? site.pages[0]!,
    [site.pages, activePageId]
  )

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
      localStorage.setItem(STORAGE_KEY, JSON.stringify(site))
    } catch {
      // Storage may be unavailable; the editor still works in-memory.
    }
  }, [site])

  const width = VIEW_WIDTH[viewport]

  useLayoutEffect(() => {
    const workspace = workspaceRef.current
    const canvas = canvasRef.current
    if (!workspace || !canvas) return

    const measure = () => {
      const padding = mode === 'preview' ? 56 : 84
      const available = Math.max(240, workspace.clientWidth - padding)
      setScale(Math.min(1, available / width))
      setCanvasHeight(Math.max(480, canvas.scrollHeight))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(workspace)
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [width, mode, activePageId, site])

  useEffect(() => {
    workspaceRef.current?.scrollTo({ top: 0 })
  }, [activePageId, viewport])

  useEffect(() => {
    if (!pendingScroll) return
    const handle = window.setTimeout(() => {
      const node = document.getElementById(`sec-${pendingScroll}`)
      node?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      setPendingScroll(null)
    }, 80)
    return () => window.clearTimeout(handle)
  }, [pendingScroll, site])

  const patchChrome = useCallback((patch: Partial<SiteState['chrome']>) => {
    setSite((previous) => ({ ...previous, chrome: { ...previous.chrome, ...patch } }))
  }, [])

  const updatePageLabel = useCallback((pageId: PageId, label: string) => {
    setSite((previous) => ({
      ...previous,
      pages: previous.pages.map((page) => (page.id === pageId ? { ...page, navLabel: label } : page))
    }))
  }, [])

  const handlers: SiteHandlers = useMemo(
    () => ({
      onUpdateChrome: patchChrome,
      onUpdatePageLabel: updatePageLabel,
      onUpdateHero: (sectionId, patch: Partial<HeroData>) =>
        setSite((previous) =>
          mapSection(previous, sectionId, (section) =>
            section.kind === 'hero' ? { ...section, data: { ...section.data, ...patch } } : section
          )
        ),
      onUpdateSplit: (sectionId, patch: Partial<SplitData>) =>
        setSite((previous) =>
          mapSection(previous, sectionId, (section) =>
            section.kind === 'split' ? { ...section, data: { ...section.data, ...patch } } : section
          )
        ),
      onUpdateBoxes: (sectionId, patch: Partial<BoxesData>) =>
        setSite((previous) =>
          mapSection(previous, sectionId, (section) =>
            section.kind === 'boxes' ? { ...section, data: { ...section.data, ...patch } } : section
          )
        ),
      onUpdateCta: (sectionId, patch: Partial<CtaData>) =>
        setSite((previous) =>
          mapSection(previous, sectionId, (section) =>
            section.kind === 'cta' ? { ...section, data: { ...section.data, ...patch } } : section
          )
        ),
      onUpdateMedia: (sectionId, media) =>
        setSite((previous) =>
          mapSection(previous, sectionId, (section) => {
            if (section.kind === 'hero') {
              return { ...section, data: { ...section.data, media } }
            }
            if (section.kind === 'split') {
              return { ...section, data: { ...section.data, media } }
            }
            return section
          })
        ),
      onUpdateBox: (sectionId, boxId, patch) =>
        setSite((previous) =>
          mapSection(previous, sectionId, (section) =>
            section.kind === 'boxes'
              ? {
                  ...section,
                  data: {
                    ...section.data,
                    boxes: section.data.boxes.map((box) => (box.id === boxId ? { ...box, ...patch } : box))
                  }
                }
              : section
          )
        ),
      onAddBox: (sectionId) =>
        setSite((previous) =>
          mapSection(previous, sectionId, (section) =>
            section.kind === 'boxes'
              ? {
                  ...section,
                  data: {
                    ...section.data,
                    boxes: [...section.data.boxes, makeBox(section.data.variant, section.data.boxes.length + 1)]
                  }
                }
              : section
          )
        ),
      onRemoveBox: (sectionId, boxId) =>
        setSite((previous) =>
          mapSection(previous, sectionId, (section) =>
            section.kind === 'boxes'
              ? {
                  ...section,
                  data: { ...section.data, boxes: section.data.boxes.filter((box) => box.id !== boxId) }
                }
              : section
          )
        ),
      onUpdatePoint: (sectionId, pointId, text) =>
        setSite((previous) =>
          mapSection(previous, sectionId, (section) =>
            section.kind === 'split'
              ? {
                  ...section,
                  data: {
                    ...section.data,
                    points: section.data.points.map((point) =>
                      point.id === pointId ? { ...point, text } : point
                    )
                  }
                }
              : section
          )
        ),
      onAddPoint: (sectionId) =>
        setSite((previous) =>
          mapSection(previous, sectionId, (section) =>
            section.kind === 'split'
              ? {
                  ...section,
                  data: {
                    ...section.data,
                    points: [
                      ...section.data.points,
                      { id: `point-${Date.now().toString(36)}-${section.data.points.length}`, text: 'New point' }
                    ]
                  }
                }
              : section
          )
        ),
      onRemovePoint: (sectionId, pointId) =>
        setSite((previous) =>
          mapSection(previous, sectionId, (section) =>
            section.kind === 'split'
              ? {
                  ...section,
                  data: { ...section.data, points: section.data.points.filter((point) => point.id !== pointId) }
                }
              : section
          )
        ),
      onMoveSection: (sectionId, direction) =>
        setSite((previous) => ({
          ...previous,
          pages: previous.pages.map((page) => {
            if (page.id !== activePageId) return page
            const index = page.sections.findIndex((section) => section.id === sectionId)
            const target = index + direction
            if (index < 0 || target < 0 || target >= page.sections.length) return page
            const sections = [...page.sections]
            const [moved] = sections.splice(index, 1)
            if (!moved) return page
            sections.splice(target, 0, moved)
            return { ...page, sections }
          })
        })),
      onHideSection: (sectionId) =>
        setSite((previous) =>
          mapSection(previous, sectionId, (section) => ({ ...section, visible: false }))
        ),
      onNavigate: (pageId) => {
        setActivePageId(pageId)
        workspaceRef.current?.scrollTo({ top: 0 })
      }
    }),
    [activePageId, patchChrome, updatePageLabel]
  )

  const showSection = (sectionId: string) => {
    setSite((previous) => mapSection(previous, sectionId, (section) => ({ ...section, visible: true })))
  }

  const scrollToSection = (sectionId: string) => {
    document.getElementById(`sec-${sectionId}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const addSection = () => {
    const section = makeSection(addKind)
    setSite((previous) => ({
      ...previous,
      pages: previous.pages.map((page) =>
        page.id === activePageId ? { ...page, sections: [...page.sections, section] } : page
      )
    }))
    setPendingScroll(section.id)
    showToast(`Added ${SECTION_KIND_LABEL[addKind]}`)
  }

  const resetSite = () => {
    const ok = window.confirm('Reset every page to the original copy and layout? This cannot be undone.')
    if (!ok) return
    setSite(cloneSite(INITIAL_SITE))
    setActivePageId('home')
    setViewport('desktop')
    setMode('edit')
    showToast('Reset to the original site')
  }

  const exportJson = () => {
    const payload = {
      format: 'localpilot-web-studio',
      exportedAt: new Date().toISOString(),
      activePageId,
      viewport,
      site
    }
    downloadBlob(
      new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }),
      `localpilot-web-studio-${activePageId}.json`
    )
    showToast('JSON state downloaded — send it with your PNG')
  }

  const copyBrief = async () => {
    setBusy('brief')
    try {
      const text = buildBrief(site, activePageId, viewport)
      await navigator.clipboard.writeText(text)
      showToast('Change brief copied')
    } catch {
      showToast('Clipboard blocked — use Download JSON instead', 'error')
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
      const height = Math.max(480, canvas.scrollHeight)
      const dataUrl = await toPng(canvas, {
        width,
        height,
        pixelRatio: viewport === 'desktop' ? 1.5 : 2,
        cacheBust: true,
        backgroundColor: '#F7F7F2',
        filter: (node) =>
          !(node instanceof HTMLElement && (node.dataset.exportIgnore === 'true' || node.classList.contains('edit-ui')))
      })
      downloadBlob(dataUrlToBlob(dataUrl), `localpilot-${activePageId}-${viewport}.png`)
      showToast(`${activePage.label} PNG downloaded (${canvasHeight === height ? `${width} × ${height}` : `${width} px`})`)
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
        parsed && typeof parsed === 'object' && 'site' in parsed
          ? (parsed as { site?: unknown }).site
          : parsed
      if (!isValidSite(candidate)) {
        showToast('That JSON is not a LocalPilot Web Studio export', 'error')
        return
      }
      setSite(candidate)
      setMode('edit')
      setActivePageId((current) => (candidate.pages.some((page) => page.id === current) ? current : 'home'))
      showToast('Site JSON imported')
    } catch {
      showToast('Could not read that JSON file', 'error')
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const sectionCount = activePage.sections.length
  const hiddenCount = activePage.sections.filter((section) => !section.visible).length

  return (
    <div className={`studio${mode === 'preview' ? ' is-preview' : ''}`}>
      {mode === 'edit' ? (
        <aside className="sidebar">
          <div className="side-brand">
            <BrandMark size={34} ring="currentColor" />
            <div>
              <strong>LocalPilot Vision</strong>
              <span>Web Studio</span>
            </div>
          </div>

          <div className="side-scroll">
            <section className="side-block">
              <div className="side-heading">
                <span>Pages</span>
                <span className="side-count">5</span>
              </div>
              <nav className="page-list" aria-label="Pages">
                {site.pages.map((page) => (
                  <button
                    key={page.id}
                    type="button"
                    className={`page-btn${page.id === activePage.id ? ' is-active' : ''}`}
                    aria-current={page.id === activePage.id ? 'page' : undefined}
                    onClick={() => {
                      setActivePageId(page.id)
                      workspaceRef.current?.scrollTo({ top: 0 })
                    }}
                  >
                    <i aria-hidden="true" />
                    <span>{page.label}</span>
                    <small>{page.sections.filter((section) => section.visible).length}</small>
                  </button>
                ))}
              </nav>
            </section>

            <section className="side-block">
              <div className="side-heading">
                <span>Layers</span>
                <span className="side-count">
                  {sectionCount - hiddenCount}/{sectionCount}
                </span>
              </div>
              <ul className="layer-list">
                {activePage.sections.map((section, index) => (
                  <li
                    key={section.id}
                    className={`layer-row${section.visible ? '' : ' is-hidden'}`}
                  >
                    <button
                      type="button"
                      className="layer-main"
                      title={section.visible ? 'Scroll to section' : 'Hidden section — restore to show'}
                      onClick={() => (section.visible ? scrollToSection(section.id) : showSection(section.id))}
                    >
                      <small>{SECTION_KIND_LABEL[section.kind]}</small>
                      <span>{sectionTitle(section) || 'Untitled section'}</span>
                    </button>
                    <div className="layer-actions">
                      <button
                        type="button"
                        className="mini-btn"
                        aria-label="Move up"
                        title="Move up"
                        disabled={index === 0}
                        onClick={() => handlers.onMoveSection(section.id, -1)}
                      >
                        <Icon name="up" size={13} />
                      </button>
                      <button
                        type="button"
                        className="mini-btn"
                        aria-label="Move down"
                        title="Move down"
                        disabled={index === sectionCount - 1}
                        onClick={() => handlers.onMoveSection(section.id, 1)}
                      >
                        <Icon name="down" size={13} />
                      </button>
                      {section.visible ? (
                        <button
                          type="button"
                          className="mini-btn"
                          aria-label="Remove section"
                          title="Remove section (restore any time)"
                          onClick={() => handlers.onHideSection(section.id)}
                        >
                          <Icon name="eyeOff" size={13} />
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="mini-btn mini-btn-show"
                          aria-label="Restore section"
                          title="Restore section"
                          onClick={() => showSection(section.id)}
                        >
                          <Icon name="eye" size={13} />
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            <section className="side-block">
              <div className="side-heading">
                <span>Add section</span>
              </div>
              <div className="add-row">
                <select
                  aria-label="Section type"
                  value={addKind}
                  onChange={(event) => setAddKind(event.target.value as SectionKind)}
                >
                  <option value="boxes">Box writeups</option>
                  <option value="split">Split story</option>
                  <option value="cta">CTA band</option>
                  <option value="hero">Hero</option>
                </select>
                <button type="button" className="ui-btn ui-btn-dark" onClick={addSection}>
                  <Icon name="plus" size={14} /> Add
                </button>
              </div>
            </section>
          </div>

          <div className="side-foot">
            <strong>How to hand off</strong>
            <p>Edit freely. Download PNG + JSON, then send both back with a short note. Changes save in this browser.</p>
          </div>
        </aside>
      ) : null}

      <div className="stage">
        {mode === 'edit' ? (
          <header className="topbar">
            <div className="topbar-title">
              <h1>{activePage.label}</h1>
              <span>localpilot-vision / {activePage.id}</span>
            </div>
            <div className="topbar-center">
              <ViewportToggle viewport={viewport} onChange={setViewport} />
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
              <button type="button" className="ui-btn" onClick={resetSite} title="Reset all pages">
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
            <span className="preview-label">Preview · {activePage.label}</span>
            <ViewportToggle viewport={viewport} onChange={setViewport} />
            <button type="button" className="ui-btn" onClick={() => setMode('edit')}>
              <Icon name="edit" size={14} /> Edit
            </button>
            <button type="button" className="ui-btn ui-btn-primary" onClick={() => void downloadPng()} disabled={busy === 'png'}>
              <Icon name="download" size={14} /> {busy === 'png' ? 'Exporting…' : 'Download PNG'}
            </button>
          </div>
        )}

        <main
          className={`workspace${mode === 'preview' ? ' workspace-preview' : ''}`}
          ref={workspaceRef}
        >
          {mode === 'edit' ? (
            <div className="canvas-caption" style={{ width: width * scale }}>
              <span>
                {viewport === 'desktop' ? 'Desktop' : 'Mobile'} · {width}px · {Math.round(scale * 100)}%
              </span>
              <span>Click any text to rewrite it · hover a section or box to edit</span>
            </div>
          ) : null}

          <div
            className="canvas-scaler"
            style={{ width: Math.round(width * scale), height: Math.round(canvasHeight * scale) }}
          >
            <div className="canvas-scale" style={{ width, transform: `scale(${scale})` }}>
              <div
                className={`site-canvas${mode === 'edit' ? ' is-editing' : ''}`}
                data-viewport={viewport}
                ref={canvasRef}
                style={{ width }}
              >
                <SitePage site={site} page={activePage} mode={mode} handlers={handlers} />
              </div>
            </div>
          </div>

          {mode === 'edit' ? (
            <div className="canvas-endnote" style={{ width: width * scale }}>
              End of {activePage.label.toLowerCase()} · {hiddenCount > 0 ? `${hiddenCount} hidden section${hiddenCount === 1 ? '' : 's'} kept in Layers` : 'all sections visible'}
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
