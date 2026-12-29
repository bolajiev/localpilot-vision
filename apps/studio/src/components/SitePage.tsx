import type { CSSProperties, ReactNode } from 'react'
import { BrandMark } from './BrandMark'
import { Editable } from './Editable'
import { Icon } from './Icon'
import { MEDIA_ALT, MEDIA_OPTIONS, MEDIA_SRC, isPhoneMedia } from '../media'
import {
  SECTION_KIND_LABEL,
  type BoxItem,
  type BoxVariant,
  type BoxesData,
  type CtaData,
  type HeroData,
  type MediaKey,
  type PageDef,
  type PageId,
  type Section,
  type SiteChrome,
  type SiteState,
  type SplitData,
  type StudioMode
} from '../site'

export interface SiteHandlers {
  onUpdateChrome: (patch: Partial<SiteChrome>) => void
  onUpdatePageLabel: (pageId: PageId, label: string) => void
  onUpdateHero: (sectionId: string, patch: Partial<HeroData>) => void
  onUpdateSplit: (sectionId: string, patch: Partial<SplitData>) => void
  onUpdateBoxes: (sectionId: string, patch: Partial<BoxesData>) => void
  onUpdateCta: (sectionId: string, patch: Partial<CtaData>) => void
  onUpdateMedia: (sectionId: string, media: MediaKey) => void
  onUpdateBox: (sectionId: string, boxId: string, patch: Partial<BoxItem>) => void
  onAddBox: (sectionId: string) => void
  onRemoveBox: (sectionId: string, boxId: string) => void
  onUpdatePoint: (sectionId: string, pointId: string, text: string) => void
  onAddPoint: (sectionId: string) => void
  onRemovePoint: (sectionId: string, pointId: string) => void
  onMoveSection: (sectionId: string, direction: -1 | 1) => void
  onHideSection: (sectionId: string) => void
  onNavigate: (pageId: PageId) => void
}

interface SitePageProps {
  site: SiteState
  page: PageDef
  mode: StudioMode
  handlers: SiteHandlers
}

function SiteLink({
  href,
  className,
  editing,
  onNavigate,
  children
}: {
  href: string
  className?: string
  editing: boolean
  onNavigate: (pageId: PageId) => void
  children: ReactNode
}) {
  const internal = href.startsWith('page:')
  const pageId = (internal ? href.slice(5) : null) as PageId | null
  const external = !internal && /^https?:\/\//.test(href)
  if (editing) {
    // Render a neutral element while editing so clicks reach nested
    // contentEditable labels instead of navigating.
    return <span className={className}>{children}</span>
  }
  return (
    <a
      href={internal ? `#${pageId}` : href}
      className={className}
      target={external ? '_blank' : undefined}
      rel={external ? 'noreferrer' : undefined}
      onClick={(event) => {
        if (pageId) {
          event.preventDefault()
          onNavigate(pageId)
        }
      }}
    >
      {children}
    </a>
  )
}

function Media({ media, className }: { media: MediaKey; className?: string }) {
  if (media === 'none') return null
  if (isPhoneMedia(media)) {
    return (
      <figure className={`media media-phone ${className ?? ''}`}>
        <img src={MEDIA_SRC[media]} alt={MEDIA_ALT[media]} draggable={false} />
      </figure>
    )
  }
  return (
    <figure className={`media media-wide ${className ?? ''}`}>
      <div className="media-frame">
        <img src={MEDIA_SRC[media]} alt={MEDIA_ALT[media]} draggable={false} />
      </div>
    </figure>
  )
}

function SectionControls({
  section,
  index,
  total,
  editing,
  handlers
}: {
  section: Section
  index: number
  total: number
  editing: boolean
  handlers: SiteHandlers
}) {
  if (!editing) return null
  const hasMedia = section.kind === 'hero' || section.kind === 'split'
  return (
    <div className="section-ui edit-ui" data-export-ignore="true" contentEditable={false}>
      <span className="section-kind">{SECTION_KIND_LABEL[section.kind]}</span>
      {hasMedia ? (
        <select
          className="section-select"
          aria-label="Section image"
          value={section.data.media}
          onChange={(event) => handlers.onUpdateMedia(section.id, event.target.value as MediaKey)}
        >
          {MEDIA_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      ) : null}
      <button
        type="button"
        className="section-btn"
        aria-label="Move section up"
        title="Move section up"
        disabled={index === 0}
        onClick={() => handlers.onMoveSection(section.id, -1)}
      >
        <Icon name="up" size={14} />
      </button>
      <button
        type="button"
        className="section-btn"
        aria-label="Move section down"
        title="Move section down"
        disabled={index === total - 1}
        onClick={() => handlers.onMoveSection(section.id, 1)}
      >
        <Icon name="down" size={14} />
      </button>
      <button
        type="button"
        className="section-btn section-btn-remove"
        aria-label="Remove section"
        title="Remove section (restore in Layers)"
        onClick={() => handlers.onHideSection(section.id)}
      >
        <Icon name="trash" size={14} />
      </button>
    </div>
  )
}

function Eyebrow({
  value,
  onChange,
  editing,
  dark = false
}: {
  value: string
  onChange: (value: string) => void
  editing: boolean
  dark?: boolean
}) {
  return (
    <p className={`eyebrow${dark ? ' eyebrow-dark' : ''}`}>
      <i aria-hidden="true" />
      <Editable value={value} onChange={onChange} editing={editing} ariaLabel="Eyebrow" />
    </p>
  )
}

function SiteNav({
  site,
  page,
  editing,
  handlers
}: {
  site: SiteState
  page: PageDef
  editing: boolean
  handlers: SiteHandlers
}) {
  return (
    <header className="site-nav">
      <div className="site-nav-inner wrap">
        <SiteLink href="page:home" className="nav-brand" editing={editing} onNavigate={handlers.onNavigate}>
          <BrandMark size={34} ring="currentColor" />
          <Editable
            value={site.chrome.brand}
            onChange={(brand) => handlers.onUpdateChrome({ brand })}
            editing={editing}
            ariaLabel="Brand name"
          />
        </SiteLink>
        <nav className="nav-links" aria-label="Pages">
          {site.pages.map((item) => (
            <SiteLink
              key={item.id}
              href={`page:${item.id}`}
              className={`nav-link${item.id === page.id ? ' is-current' : ''}`}
              editing={editing}
              onNavigate={handlers.onNavigate}
            >
              <Editable
                value={item.navLabel}
                onChange={(label) => handlers.onUpdatePageLabel(item.id, label)}
                editing={editing}
                ariaLabel={`${item.label} navigation label`}
              />
            </SiteLink>
          ))}
        </nav>
        <SiteLink
          href={site.chrome.navCtaHref}
          className="nav-cta"
          editing={editing}
          onNavigate={handlers.onNavigate}
        >
          <Editable
            value={site.chrome.navCtaLabel}
            onChange={(navCtaLabel) => handlers.onUpdateChrome({ navCtaLabel })}
            editing={editing}
            ariaLabel="Navigation button label"
          />
        </SiteLink>
      </div>
    </header>
  )
}

function HeroSection({
  section,
  index,
  total,
  editing,
  handlers
}: {
  section: Extract<Section, { kind: 'hero' }>
  index: number
  total: number
  editing: boolean
  handlers: SiteHandlers
}) {
  const data = section.data
  const update = (patch: Partial<HeroData>) => handlers.onUpdateHero(section.id, patch)
  const noMedia = data.media === 'none'
  return (
    <section
      id={`sec-${section.id}`}
      className={`section hero${noMedia ? ' hero-no-media' : ''}`}
      data-section-id={section.id}
    >
      <SectionControls section={section} index={index} total={total} editing={editing} handlers={handlers} />
      <div className="wrap hero-grid">
        <div className="hero-copy">
          <Eyebrow value={data.eyebrow} onChange={(eyebrow) => update({ eyebrow })} editing={editing} />
          <h1 className="hero-title">
            <span className="hero-line">
              <Editable value={data.line1} onChange={(line1) => update({ line1 })} editing={editing} ariaLabel="Headline line 1" />
            </span>
            <span className="hero-line">
              <Editable value={data.line2} onChange={(line2) => update({ line2 })} editing={editing} ariaLabel="Headline line 2" />
            </span>
            <span className="hero-line hero-accent">
              <Editable value={data.accent} onChange={(accent) => update({ accent })} editing={editing} ariaLabel="Headline accent line" />
            </span>
          </h1>
          <p className="hero-body">
            <Editable
              value={data.body}
              onChange={(body) => update({ body })}
              editing={editing}
              multiline
              ariaLabel="Hero paragraph"
            />
          </p>
          <div className="hero-cta">
            <SiteLink href={data.primaryHref} className="btn btn-orange" editing={editing} onNavigate={handlers.onNavigate}>
              <Editable
                value={data.primaryLabel}
                onChange={(primaryLabel) => update({ primaryLabel })}
                editing={editing}
                ariaLabel="Primary button label"
              />
            </SiteLink>
            <SiteLink href={data.secondaryHref} className="btn btn-line" editing={editing} onNavigate={handlers.onNavigate}>
              <Editable
                value={data.secondaryLabel}
                onChange={(secondaryLabel) => update({ secondaryLabel })}
                editing={editing}
                ariaLabel="Secondary button label"
              />
            </SiteLink>
          </div>
          <p className="hero-proof">
            <span className="proof-lock">
              <Icon name="lock" size={15} />
            </span>
            <Editable value={data.note} onChange={(note) => update({ note })} editing={editing} ariaLabel="Hero note" />
          </p>
        </div>
        {noMedia ? (
          <div className="hero-sight" aria-hidden="true">
            <span className="sight-ring r1" />
            <span className="sight-ring r2" />
            <span className="sight-ring r3" />
            <BrandMark size={220} ring="currentColor" />
          </div>
        ) : (
          <div className="hero-media">
            <Media media={data.media} />
          </div>
        )}
      </div>
    </section>
  )
}

function SplitSection({
  section,
  index,
  total,
  editing,
  handlers
}: {
  section: Extract<Section, { kind: 'split' }>
  index: number
  total: number
  editing: boolean
  handlers: SiteHandlers
}) {
  const data = section.data
  const update = (patch: Partial<SplitData>) => handlers.onUpdateSplit(section.id, patch)
  return (
    <section
      id={`sec-${section.id}`}
      className={`section split${data.flip ? ' is-flipped' : ''}`}
      data-section-id={section.id}
    >
      <SectionControls section={section} index={index} total={total} editing={editing} handlers={handlers} />
      <div className="wrap split-grid">
        <div className="split-copy">
          <Eyebrow value={data.eyebrow} onChange={(eyebrow) => update({ eyebrow })} editing={editing} />
          <h2 className="section-title">
            <Editable value={data.title} onChange={(title) => update({ title })} editing={editing} multiline ariaLabel="Section title" />
          </h2>
          <p className="section-body">
            <Editable value={data.body} onChange={(body) => update({ body })} editing={editing} multiline ariaLabel="Section paragraph" />
          </p>
          <ul className="point-list">
            {data.points.map((point) => (
              <li key={point.id} className="point-row">
                <span className="point-dot" aria-hidden="true" />
                <Editable
                  value={point.text}
                  onChange={(text) => handlers.onUpdatePoint(section.id, point.id, text)}
                  editing={editing}
                  ariaLabel="Point text"
                />
                {editing ? (
                  <button
                    type="button"
                    className="point-remove edit-ui"
                    data-export-ignore="true"
                    contentEditable={false}
                    aria-label="Remove point"
                    title="Remove point"
                    onClick={() => handlers.onRemovePoint(section.id, point.id)}
                  >
                    <Icon name="close" size={13} />
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
          {editing ? (
            <button
              type="button"
              className="add-inline edit-ui"
              data-export-ignore="true"
              contentEditable={false}
              onClick={() => handlers.onAddPoint(section.id)}
            >
              <Icon name="plus" size={14} /> Add point
            </button>
          ) : null}
        </div>
        <div className="split-media">
          <Media media={data.media} />
        </div>
      </div>
    </section>
  )
}

function BoxRemove({ onClick, editing }: { onClick: () => void; editing: boolean }) {
  if (!editing) return null
  return (
    <button
      type="button"
      className="box-remove edit-ui"
      data-export-ignore="true"
      contentEditable={false}
      aria-label="Remove box"
      title="Remove box"
      onClick={onClick}
    >
      <Icon name="close" size={13} />
    </button>
  )
}

function BoxesSection({
  section,
  index,
  total,
  editing,
  handlers
}: {
  section: Extract<Section, { kind: 'boxes' }>
  index: number
  total: number
  editing: boolean
  handlers: SiteHandlers
}) {
  const data = section.data
  const update = (patch: Partial<BoxesData>) => handlers.onUpdateBoxes(section.id, patch)
  const variant: BoxVariant = data.variant
  const gridStyle = {
    '--cols': Math.min(Math.max(data.boxes.length, 1), 3)
  } as CSSProperties
  const addLabel =
    variant === 'steps'
      ? 'Add step'
      : variant === 'platforms'
        ? 'Add platform'
        : variant === 'list'
          ? 'Add question'
          : 'Add box'
  return (
    <section
      id={`sec-${section.id}`}
      className={`section boxes boxes-${variant}`}
      data-section-id={section.id}
    >
      <SectionControls section={section} index={index} total={total} editing={editing} handlers={handlers} />
      <div className="wrap">
        <header className="section-head">
          <Eyebrow value={data.eyebrow} onChange={(eyebrow) => update({ eyebrow })} editing={editing} />
          <h2 className="section-title">
            <Editable value={data.title} onChange={(title) => update({ title })} editing={editing} multiline ariaLabel="Section title" />
          </h2>
          {data.intro || editing ? (
            <p className="section-intro">
              <Editable
                value={data.intro}
                onChange={(intro) => update({ intro })}
                editing={editing}
                multiline
                ariaLabel="Section introduction"
              />
            </p>
          ) : null}
        </header>

        {variant === 'list' ? (
          <div className="faq-list">
            {data.boxes.map((box) => (
              <article key={box.id} className="faq-row">
                <h3 className="faq-q">
                  <Editable
                    value={box.title}
                    onChange={(title) => handlers.onUpdateBox(section.id, box.id, { title })}
                    editing={editing}
                    multiline
                    ariaLabel="Question"
                  />
                </h3>
                <p className="faq-a">
                  <Editable
                    value={box.body}
                    onChange={(body) => handlers.onUpdateBox(section.id, box.id, { body })}
                    editing={editing}
                    multiline
                    ariaLabel="Answer"
                  />
                </p>
                <BoxRemove editing={editing} onClick={() => handlers.onRemoveBox(section.id, box.id)} />
              </article>
            ))}
          </div>
        ) : (
          <div className="box-grid" style={gridStyle}>
            {data.boxes.map((box, boxIndex) => {
              if (variant === 'steps') {
                return (
                  <article key={box.id} className="step-card">
                    <span className="step-index">{String(boxIndex + 1).padStart(2, '0')}</span>
                    <h3 className="box-title">
                      <Editable
                        value={box.title}
                        onChange={(title) => handlers.onUpdateBox(section.id, box.id, { title })}
                        editing={editing}
                        ariaLabel="Step title"
                      />
                    </h3>
                    <p className="box-body">
                      <Editable
                        value={box.body}
                        onChange={(body) => handlers.onUpdateBox(section.id, box.id, { body })}
                        editing={editing}
                        multiline
                        ariaLabel="Step body"
                      />
                    </p>
                    <BoxRemove editing={editing} onClick={() => handlers.onRemoveBox(section.id, box.id)} />
                  </article>
                )
              }
              if (variant === 'platforms') {
                return (
                  <article key={box.id} className="platform-card">
                    <p className="box-kicker">
                      <Editable
                        value={box.kicker ?? ''}
                        onChange={(kicker) => handlers.onUpdateBox(section.id, box.id, { kicker })}
                        editing={editing}
                        ariaLabel="Platform name"
                      />
                    </p>
                    <h3 className="box-title">
                      <Editable
                        value={box.title}
                        onChange={(title) => handlers.onUpdateBox(section.id, box.id, { title })}
                        editing={editing}
                        ariaLabel="Platform title"
                      />
                    </h3>
                    <p className="box-body">
                      <Editable
                        value={box.body}
                        onChange={(body) => handlers.onUpdateBox(section.id, box.id, { body })}
                        editing={editing}
                        multiline
                        ariaLabel="Platform description"
                      />
                    </p>
                    <SiteLink
                      href={box.actionHref ?? '#'}
                      className="box-action"
                      editing={editing}
                      onNavigate={handlers.onNavigate}
                    >
                      <Editable
                        value={box.actionLabel ?? ''}
                        onChange={(actionLabel) => handlers.onUpdateBox(section.id, box.id, { actionLabel })}
                        editing={editing}
                        ariaLabel="Platform action label"
                      />
                      <Icon name="arrowRight" size={15} />
                    </SiteLink>
                    <BoxRemove editing={editing} onClick={() => handlers.onRemoveBox(section.id, box.id)} />
                  </article>
                )
              }
              return (
                <article key={box.id} className="box-card">
                  <p className="box-kicker">
                    <Editable
                      value={box.kicker ?? ''}
                      onChange={(kicker) => handlers.onUpdateBox(section.id, box.id, { kicker })}
                      editing={editing}
                      ariaLabel="Box kicker"
                    />
                  </p>
                  <h3 className="box-title">
                    <Editable
                      value={box.title}
                      onChange={(title) => handlers.onUpdateBox(section.id, box.id, { title })}
                      editing={editing}
                      ariaLabel="Box title"
                    />
                  </h3>
                  <p className="box-body">
                    <Editable
                      value={box.body}
                      onChange={(body) => handlers.onUpdateBox(section.id, box.id, { body })}
                      editing={editing}
                      multiline
                      ariaLabel="Box body"
                    />
                  </p>
                  <BoxRemove editing={editing} onClick={() => handlers.onRemoveBox(section.id, box.id)} />
                </article>
              )
            })}
          </div>
        )}

        {editing ? (
          <button
            type="button"
            className="add-box edit-ui"
            data-export-ignore="true"
            contentEditable={false}
            onClick={() => handlers.onAddBox(section.id)}
          >
            <Icon name="plus" size={15} /> {addLabel}
          </button>
        ) : null}
      </div>
    </section>
  )
}

function CtaSection({
  section,
  index,
  total,
  editing,
  handlers
}: {
  section: Extract<Section, { kind: 'cta' }>
  index: number
  total: number
  editing: boolean
  handlers: SiteHandlers
}) {
  const data = section.data
  const update = (patch: Partial<typeof data>) => handlers.onUpdateCta(section.id, patch)
  return (
    <section
      id={`sec-${section.id}`}
      className="section cta on-dark"
      data-section-id={section.id}
    >
      <SectionControls section={section} index={index} total={total} editing={editing} handlers={handlers} />
      <div className="wrap cta-grid">
        <div className="cta-copy">
          <Eyebrow value={data.eyebrow} onChange={(eyebrow) => update({ eyebrow })} editing={editing} dark />
          <h2 className="cta-title">
            <Editable value={data.title} onChange={(title) => update({ title })} editing={editing} multiline ariaLabel="CTA title" />
          </h2>
          <p className="cta-body">
            <Editable value={data.body} onChange={(body) => update({ body })} editing={editing} multiline ariaLabel="CTA body" />
          </p>
        </div>
        <div className="cta-side">
          <div className="cta-actions">
            <SiteLink href={data.primaryHref} className="btn btn-orange" editing={editing} onNavigate={handlers.onNavigate}>
              <Editable
                value={data.primaryLabel}
                onChange={(primaryLabel) => update({ primaryLabel })}
                editing={editing}
                ariaLabel="CTA primary label"
              />
            </SiteLink>
            <SiteLink href={data.secondaryHref} className="btn btn-line-light" editing={editing} onNavigate={handlers.onNavigate}>
              <Editable
                value={data.secondaryLabel}
                onChange={(secondaryLabel) => update({ secondaryLabel })}
                editing={editing}
                ariaLabel="CTA secondary label"
              />
            </SiteLink>
          </div>
          <p className="cta-note">
            <Editable value={data.note} onChange={(note) => update({ note })} editing={editing} ariaLabel="CTA note" />
          </p>
        </div>
      </div>
    </section>
  )
}

function SiteFooter({
  site,
  editing,
  handlers
}: {
  site: SiteState
  editing: boolean
  handlers: SiteHandlers
}) {
  return (
    <footer className="site-footer">
      <div className="wrap footer-top">
        <div className="footer-brand">
          <div className="footer-lockup">
            <BrandMark size={30} ring="currentColor" />
            <Editable
              value={site.chrome.brand}
              onChange={(brand) => handlers.onUpdateChrome({ brand })}
              editing={editing}
              ariaLabel="Footer brand"
            />
          </div>
          <p className="footer-tagline">
            <Editable
              value={site.chrome.tagline}
              onChange={(tagline) => handlers.onUpdateChrome({ tagline })}
              editing={editing}
              ariaLabel="Tagline"
            />
          </p>
          <p className="footer-blurb">
            <Editable
              value={site.chrome.footerBlurb}
              onChange={(footerBlurb) => handlers.onUpdateChrome({ footerBlurb })}
              editing={editing}
              multiline
              ariaLabel="Footer blurb"
            />
          </p>
        </div>
        <nav className="footer-links" aria-label="Footer pages">
          {site.pages.map((item) => (
            <SiteLink
              key={item.id}
              href={`page:${item.id}`}
              className="footer-link"
              editing={editing}
              onNavigate={handlers.onNavigate}
            >
              <Editable
                value={item.navLabel}
                onChange={(label) => handlers.onUpdatePageLabel(item.id, label)}
                editing={editing}
                ariaLabel={`${item.label} footer label`}
              />
            </SiteLink>
          ))}
        </nav>
      </div>
      <div className="wrap footer-bottom">
        <span>© 2026 LocalPilot Vision</span>
        <span className="footer-fine">
          <Editable
            value={site.chrome.footerFine}
            onChange={(footerFine) => handlers.onUpdateChrome({ footerFine })}
            editing={editing}
            multiline
            ariaLabel="Footer fine print"
          />
        </span>
      </div>
    </footer>
  )
}

export function SitePage({ site, page, mode, handlers }: SitePageProps) {
  const editing = mode === 'edit'
  const visible = page.sections.filter((section) => section.visible)
  return (
    <div className="site-page">
      <SiteNav site={site} page={page} editing={editing} handlers={handlers} />
      <main>
        {page.sections.map((section, index) => {
          if (!section.visible) return null
          if (section.kind === 'hero') {
            return (
              <HeroSection
                key={section.id}
                section={section}
                index={index}
                total={page.sections.length}
                editing={editing}
                handlers={handlers}
              />
            )
          }
          if (section.kind === 'split') {
            return (
              <SplitSection
                key={section.id}
                section={section}
                index={index}
                total={page.sections.length}
                editing={editing}
                handlers={handlers}
              />
            )
          }
          if (section.kind === 'boxes') {
            return (
              <BoxesSection
                key={section.id}
                section={section}
                index={index}
                total={page.sections.length}
                editing={editing}
                handlers={handlers}
              />
            )
          }
          return (
            <CtaSection
              key={section.id}
              section={section}
              index={index}
              total={page.sections.length}
              editing={editing}
              handlers={handlers}
            />
          )
        })}
        {visible.length === 0 ? (
          <div className="empty-page">
            <BrandMark size={64} ring="currentColor" />
            <h2>Every section is hidden.</h2>
            <p>
              {editing
                ? 'Restore a section from Layers on the left, or add a new one.'
                : 'Restore sections in edit mode to show this page again.'}
            </p>
          </div>
        ) : null}
      </main>
      <SiteFooter site={site} editing={editing} handlers={handlers} />
    </div>
  )
}
