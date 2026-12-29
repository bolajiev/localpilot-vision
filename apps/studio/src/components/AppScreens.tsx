import type { ReactNode } from 'react'
import receiptImg from '../assets/img/receipt.svg'
import plantImg from '../assets/img/plant.svg'
import careLabelImg from '../assets/img/care-label.svg'
import dialogImg from '../assets/img/dialog.svg'
import desktopHomeImg from '../assets/img/desktop-home.png'
import { BrandMark } from './BrandMark'
import { Editable } from './Editable'
import { Icon } from './Icon'
import type { ScreenDef, ScreenDraft, StudioState } from '../screens'

export interface ScreenCtx {
  edit: boolean
  screen: ScreenDef
  draft: ScreenDraft
  setText: (key: string, value: string) => void
  hidePart: (partId: string) => void
}

function Part({
  id,
  ctx,
  className,
  children
}: {
  id: string
  ctx: ScreenCtx
  className?: string
  children: ReactNode
}) {
  if (ctx.draft.hidden[id]) return null
  return (
    <div className={`part${className ? ` ${className}` : ''}`} data-part={id}>
      {ctx.edit ? (
        <button
          type="button"
          className="part-remove edit-ui"
          data-export-ignore="true"
          contentEditable={false}
          aria-label={`Remove ${id}`}
          title="Remove component"
          onClick={() => ctx.hidePart(id)}
        >
          <Icon name="close" size={11} />
        </button>
      ) : null}
      {children}
    </div>
  )
}

function T({
  ctx,
  k,
  as = 'span',
  className,
  multiline = false
}: {
  ctx: ScreenCtx
  k: string
  as?: 'span' | 'p' | 'h1' | 'h2' | 'h3' | 'div' | 'strong'
  className?: string
  multiline?: boolean
}) {
  const value = ctx.draft.texts[k] ?? ctx.screen.texts[k] ?? ''
  return (
    <Editable
      value={value}
      onChange={(next) => ctx.setText(k, next)}
      editing={ctx.edit}
      as={as}
      className={className}
      multiline={multiline}
      ariaLabel={k}
    />
  )
}

/* ========================================================================== */
/* Shared app marks                                                            */
/* ========================================================================== */

function MStatus({ dark = false }: { dark?: boolean }) {
  return (
    <div className={`m-status${dark ? ' is-dark' : ''}`} aria-hidden="true">
      <span>9:41</span>
      <span className="m-status-right">
        <span className="m-sig">
          <i />
          <i />
          <i />
          <i />
        </span>
        <span className="m-bat" />
      </span>
    </div>
  )
}

function MTabs({ ctx, active }: { ctx: ScreenCtx; active: 1 | 2 | 3 }) {
  const icons = ['aperture', 'history', 'gear'] as const
  const keys = ['tab1', 'tab2', 'tab3'] as const
  return (
    <Part id="tabs" ctx={ctx} className="m-tabs">
      {icons.map((icon, index) => {
        const selected = active === index + 1
        return (
          <div key={icon} className={`m-tab${selected ? ' is-active' : ''}`}>
            {icon === 'aperture' ? (
              <BrandMark size={20} ring="currentColor" />
            ) : (
              <Icon name={icon} size={19} />
            )}
            <T ctx={ctx} k={keys[index]!} />
          </div>
        )
      })}
    </Part>
  )
}

/* ========================================================================== */
/* ANDROID — Home                                                              */
/* ========================================================================== */

function MHome({ ctx }: { ctx: ScreenCtx }) {
  return (
    <div className="m-page m-home">
      <MStatus />
      <div className="m-home-body">
        <Part id="header" ctx={ctx} className="m-brand-row">
          <BrandMark size={32} ring="currentColor" />
          <strong>
            <T ctx={ctx} k="brand" />
          </strong>
          <span className="m-status-seal">
            <i />
            <T ctx={ctx} k="status" />
          </span>
        </Part>

        <Part id="hero" ctx={ctx} className="m-home-hero">
          <p className="m-tagline">
            <T ctx={ctx} k="tagline" />
          </p>
          <h1>
            <T ctx={ctx} k="title" />
          </h1>
          <p className="m-hero-body">
            <T ctx={ctx} k="heroBody" multiline />
          </p>
        </Part>

        <div className="m-instrument-panel">
          <Part id="instrument" ctx={ctx} className="m-instrument">
            <div className="m-inst-head">
              <b>
                <T ctx={ctx} k="instrumentTitle" />
              </b>
              <span>
                <i />
                <T ctx={ctx} k="instrumentStatus" />
              </span>
            </div>
            <div className="m-glass">
              <span className="m-corner tl" />
              <span className="m-corner tr" />
              <span className="m-corner bl" />
              <span className="m-corner br" />
              <span className="m-ring r1" />
              <span className="m-ring r2" />
              <span className="m-ring r3" />
              <span className="m-ticks" />
              <span className="m-cross-h" />
              <span className="m-cross-v" />
              <span className="m-sun" />
              <span className="m-glass-note top">
                <T ctx={ctx} k="glassTop" />
              </span>
              <span className="m-glass-note bot">
                <T ctx={ctx} k="glassBottom" />
              </span>
            </div>
          </Part>
          <Part id="shutter" ctx={ctx} className="m-shutter">
            <span className="m-shutter-glyph">
              <i />
            </span>
            <span className="m-shutter-copy">
              <b>
                <T ctx={ctx} k="shutterTitle" />
              </b>
              <small>
                <T ctx={ctx} k="shutterBody" />
              </small>
            </span>
            <Icon name="desktop" size={20} />
          </Part>
        </div>

        <Part id="library" ctx={ctx} className="m-library">
          <span className="m-square-icon">
            <Icon name="image" size={19} />
          </span>
          <span className="m-row-copy">
            <b>
              <T ctx={ctx} k="libraryTitle" />
            </b>
            <small>
              <T ctx={ctx} k="libraryBody" />
            </small>
          </span>
          <Icon name="arrowRight" size={18} />
        </Part>

        <Part id="orb_row" ctx={ctx} className="m-orb-row">
          <BrandMark size={38} ring="currentColor" />
          <span className="m-row-copy">
            <b>
              <T ctx={ctx} k="orbTitle" />
            </b>
            <small>
              <T ctx={ctx} k="orbBody" />
            </small>
          </span>
          <span className="m-row-action cobalt">
            <T ctx={ctx} k="orbAction" />
          </span>
        </Part>

        <Part id="desktop_row" ctx={ctx} className="m-link-row">
          <span className="m-link-icon">
            <Icon name="desktop" size={21} />
          </span>
          <span className="m-row-copy">
            <b>
              <T ctx={ctx} k="desktopTitle" />
            </b>
            <small>
              <T ctx={ctx} k="desktopBody" />
            </small>
          </span>
          <span className="m-row-action cobalt">
            <T ctx={ctx} k="desktopAction" />
          </span>
        </Part>

        <Part id="privacy" ctx={ctx} className="m-privacy">
          <span className="m-privacy-mark">
            <Icon name="lock" size={16} />
          </span>
          <span className="m-row-copy">
            <b>
              <T ctx={ctx} k="privacyTitle" />
            </b>
            <small>
              <T ctx={ctx} k="privacyBody" />
            </small>
          </span>
        </Part>
      </div>
      <MTabs ctx={ctx} active={1} />
    </div>
  )
}

/* ========================================================================== */
/* ANDROID — Welcome                                                           */
/* ========================================================================== */

function MWelcome({ ctx }: { ctx: ScreenCtx }) {
  return (
    <div className="m-page m-welcome">
      <MStatus />
      <div className="m-welcome-inner">
        <Part id="brand" ctx={ctx} className="m-brand-row">
          <BrandMark size={34} ring="currentColor" />
          <strong>
            <T ctx={ctx} k="brand" />
          </strong>
        </Part>
        <div className="m-welcome-center">
          <Part id="instrument" ctx={ctx} className="m-welcome-instrument">
            <span className="m-corner tl" />
            <span className="m-corner tr" />
            <span className="m-corner bl" />
            <span className="m-corner br" />
            <span className="m-ring r1" />
            <span className="m-ring r2" />
            <span className="m-ring r3" />
            <span className="m-sun" />
            <span className="m-glass-note top">
              <T ctx={ctx} k="noteTop" />
            </span>
            <span className="m-glass-note bot">
              <T ctx={ctx} k="noteBottom" />
            </span>
          </Part>
          <Part id="title" ctx={ctx} className="m-welcome-title">
            <h1>
              <T ctx={ctx} k="title" multiline />
            </h1>
          </Part>
          <Part id="body" ctx={ctx} className="m-welcome-body">
            <p>
              <T ctx={ctx} k="body" multiline />
            </p>
          </Part>
        </div>
        <div className="m-welcome-foot">
          <Part id="start" ctx={ctx} className="m-start-btn">
            <Icon name="scan" size={18} />
            <span>
              <T ctx={ctx} k="start" />
            </span>
          </Part>
          <Part id="privacy" ctx={ctx} className="m-welcome-privacy">
            <Icon name="lock" size={14} />
            <span>
              <T ctx={ctx} k="privacy" />
            </span>
          </Part>
        </div>
      </div>
    </div>
  )
}

/* ========================================================================== */
/* ANDROID — Observation sheet                                                 */
/* ========================================================================== */

function MResult({ ctx }: { ctx: ScreenCtx }) {
  return (
    <div className="m-page m-result">
      <MStatus />
      <Part id="header" ctx={ctx} className="m-sess-head">
        <span className="m-icon-btn">
          <Icon name="back" size={22} />
        </span>
        <span className="m-sess-title">
          <small>
            <T ctx={ctx} k="sheet" />
          </small>
          <b>
            <T ctx={ctx} k="title" />
          </b>
        </span>
        <span className="m-icon-btn">
          <Icon name="dots" size={20} />
        </span>
      </Part>
      <div className="m-result-body">
        <Part id="evidence" ctx={ctx} className="m-evidence">
          <div className="m-print">
            <img src={receiptImg} alt="Receipt evidence" draggable={false} />
            <span className="m-pin" />
          </div>
          <div className="m-ev-cap">
            <Icon name="image" size={13} />
            <T ctx={ctx} k="evidenceCaption" />
          </div>
        </Part>

        <Part id="question" ctx={ctx} className="m-question-block">
          <div className="m-qhead">
            <b>
              <T ctx={ctx} k="asked" />
            </b>
            <time>
              <T ctx={ctx} k="time" />
            </time>
          </div>
          <p className="m-question">
            <T ctx={ctx} k="question" multiline />
          </p>
        </Part>

        <Part id="answer" ctx={ctx} className="m-answer-block">
          <div className="m-result-head">
            <BrandMark size={24} ring="currentColor" />
            <b>
              <T ctx={ctx} k="author" />
            </b>
            <span className="m-local-seal">
              <Icon name="lock" size={10} />
              <T ctx={ctx} k="seal" />
            </span>
            <time>
              <T ctx={ctx} k="time" />
            </time>
          </div>
          <div className="m-answer">
            <T ctx={ctx} k="answer" multiline />
          </div>
        </Part>

        <Part id="actions" ctx={ctx} className="m-res-actions">
          <span>
            <Icon name="copy" size={14} />
            <T ctx={ctx} k="copy" />
          </span>
          <span>
            <Icon name="share" size={14} />
            <T ctx={ctx} k="share" />
          </span>
          <span>
            <Icon name="edit" size={14} />
            <T ctx={ctx} k="edit" />
          </span>
        </Part>

        <Part id="followup" ctx={ctx} className="m-follow-btn">
          <i>
            <Icon name="plus" size={14} />
          </i>
          <T ctx={ctx} k="followup" />
        </Part>

        <Part id="footer" ctx={ctx} className="m-res-foot">
          <Icon name="lock" size={12} />
          <T ctx={ctx} k="footer" />
        </Part>
      </div>
    </div>
  )
}

/* ========================================================================== */
/* ANDROID — Floating orb overlay                                              */
/* ========================================================================== */

function MOrb({ ctx }: { ctx: ScreenCtx }) {
  return (
    <div className="m-page m-orb-scene">
      <MStatus dark />
      <Part id="background" ctx={ctx} className="m-orb-bg">
        <div className="m-orb-app-head">
          <b>
            <T ctx={ctx} k="underTitle" />
          </b>
          <span>
            <T ctx={ctx} k="underSub" />
          </span>
        </div>
        <div className="m-orb-photo">
          <img src={careLabelImg} alt="Care label in another app" draggable={false} />
        </div>
        <div className="m-orb-under-copy">
          <i style={{ width: '78%' }} />
          <i style={{ width: '56%' }} />
          <i style={{ width: '64%', marginTop: 12 }} />
        </div>
        <span className="m-orb-dim" />
      </Part>

      <Part id="orb" ctx={ctx} className="m-float-orb">
        <span className="m-float-orb-disc">
          <BrandMark size={42} ring="#f7f7f2" sun="#ff5a14" arc="#8ea2ff" />
        </span>
        <span className="m-orb-note">
          <T ctx={ctx} k="orbNote" />
        </span>
      </Part>

      <div className="m-native-sheet">
        <div className="m-ns-stripe" />
        <div className="m-ns-handle" />
        <Part id="sheet_header" ctx={ctx} className="m-ns-head">
          <BrandMark size={26} ring="currentColor" />
          <b>
            <T ctx={ctx} k="sheetTitle" />
          </b>
          <Icon name="close" size={18} />
        </Part>
        <Part id="sheet_answer" ctx={ctx} className="m-ns-answer">
          <T ctx={ctx} k="sheetAnswer" multiline />
        </Part>
        <Part id="sheet_actions" ctx={ctx} className="m-ns-actions">
          <span className="m-ns-copy">
            <T ctx={ctx} k="copy" />
          </span>
          <span className="m-ns-open">
            <T ctx={ctx} k="open" />
          </span>
          <span className="m-ns-privacy">
            <Icon name="lock" size={12} />
            <T ctx={ctx} k="privacy" />
          </span>
        </Part>
      </div>
    </div>
  )
}

/* ========================================================================== */
/* ANDROID — Contact-sheet history                                             */
/* ========================================================================== */

function MHistory({ ctx }: { ctx: ScreenCtx }) {
  const cards = [
    { id: 'card1', img: receiptImg, alt: 'Receipt frame' },
    { id: 'card2', img: plantImg, alt: 'Plant frame' },
    { id: 'card3', img: careLabelImg, alt: 'Care label frame' },
    { id: 'card4', img: dialogImg, alt: 'Sync dialog frame' }
  ] as const
  return (
    <div className="m-page m-history">
      <MStatus />
      <Part id="header" ctx={ctx} className="m-hist-head">
        <div>
          <h2>
            <T ctx={ctx} k="title" />
          </h2>
          <p>
            <T ctx={ctx} k="subtitle" multiline />
          </p>
        </div>
        <span className="m-hist-count">
          <T ctx={ctx} k="count" />
        </span>
      </Part>
      <div className="m-cgrid">
        {cards.map((card) => (
          <Part key={card.id} id={card.id} ctx={ctx} className="m-hcard">
            <div className="m-hprint">
              <img src={card.img} alt={card.alt} draggable={false} />
              <span className="m-hpin" />
              <span className="m-hindex">
                <T ctx={ctx} k={`${card.id}Index`} />
              </span>
            </div>
            <b>
              <T ctx={ctx} k={`${card.id}Title`} />
            </b>
            <p>
              <T ctx={ctx} k={`${card.id}Snippet`} multiline />
            </p>
            <small>
              <T ctx={ctx} k={`${card.id}Meta`} />
            </small>
          </Part>
        ))}
      </div>
      <MTabs ctx={ctx} active={2} />
    </div>
  )
}

/* ========================================================================== */
/* ANDROID — Settings                                                          */
/* ========================================================================== */

function MSettings({ ctx }: { ctx: ScreenCtx }) {
  return (
    <div className="m-page m-settings">
      <MStatus />
      <Part id="header" ctx={ctx} className="m-set-head">
        <div>
          <h2>
            <T ctx={ctx} k="title" />
          </h2>
          <p>
            <T ctx={ctx} k="subtitle" />
          </p>
        </div>
        <span className="m-set-mark">
          <BrandMark size={34} ring="currentColor" />
        </span>
      </Part>
      <div className="m-set-body">
        <Part id="ai_section" ctx={ctx} className="m-set-section">
          <h3>
            <T ctx={ctx} k="aiTitle" />
          </h3>
          <div className="m-set-card">
            <div className="m-set-row">
              <span className="m-set-ic cobalt">
                <Icon name="chip" size={17} />
              </span>
              <span className="m-row-copy">
                <b>
                  <T ctx={ctx} k="aiHead" />
                </b>
                <small>
                  <T ctx={ctx} k="aiBody" />
                </small>
              </span>
            </div>
          </div>
        </Part>

        <Part id="orb_section" ctx={ctx} className="m-set-section">
          <h3>
            <T ctx={ctx} k="orbTitle" />
          </h3>
          <div className="m-set-card">
            <div className="m-set-row">
              <BrandMark size={32} ring="currentColor" />
              <span className="m-row-copy">
                <b>
                  <T ctx={ctx} k="orbHead" />
                </b>
                <small>
                  <T ctx={ctx} k="orbBody" />
                </small>
              </span>
              <span className="m-set-pill">
                <T ctx={ctx} k="orbBadge" />
              </span>
            </div>
          </div>
        </Part>

        <Part id="devices_section" ctx={ctx} className="m-set-section">
          <h3>
            <T ctx={ctx} k="devTitle" />
          </h3>
          <div className="m-set-card">
            <div className="m-set-row">
              <span className="m-set-ic">
                <Icon name="sync" size={17} />
              </span>
              <span className="m-row-copy">
                <b>
                  <T ctx={ctx} k="syncHead" />
                </b>
                <small>
                  <T ctx={ctx} k="syncBody" />
                </small>
              </span>
              <span className="m-switch" />
            </div>
            <div className="m-set-row m-set-divider">
              <span className="m-set-ic cobalt">
                <Icon name="desktop" size={17} />
              </span>
              <span className="m-row-copy">
                <b>
                  <T ctx={ctx} k="deviceHead" />
                </b>
                <small>
                  <T ctx={ctx} k="deviceBody" />
                </small>
              </span>
              <span className="m-ghost-btn">
                <T ctx={ctx} k="deviceAction" />
              </span>
            </div>
          </div>
        </Part>

        <Part id="storage_section" ctx={ctx} className="m-set-section">
          <h3>
            <T ctx={ctx} k="storageTitle" />
          </h3>
          <div className="m-set-readout">
            <div className="m-readout-head">
              <b>
                <T ctx={ctx} k="storageHead" />
              </b>
              <span>
                <T ctx={ctx} k="storageTag" />
              </span>
            </div>
            <div className="m-stats">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="m-stat">
                  <b>
                    <T ctx={ctx} k={`stat${n}Value`} />
                  </b>
                  <span>
                    <T ctx={ctx} k={`stat${n}Label`} />
                  </span>
                </div>
              ))}
            </div>
          </div>
          <div className="m-clear">
            <Icon name="trash" size={14} />
            <T ctx={ctx} k="clear" />
          </div>
        </Part>

        <Part id="updates_section" ctx={ctx} className="m-set-section">
          <h3>
            <T ctx={ctx} k="updatesTitle" />
          </h3>
          <div className="m-set-card">
            <div className="m-set-row">
              <span className="m-set-ic">
                <Icon name="download" size={17} />
              </span>
              <span className="m-row-copy">
                <b>
                  <T ctx={ctx} k="updatesHead" />
                </b>
                <small>
                  <T ctx={ctx} k="updatesBody" />
                </small>
              </span>
            </div>
            <div className="m-set-row m-set-divider">
              <span className="m-ghost-btn">
                <T ctx={ctx} k="updatesAction" />
              </span>
            </div>
          </div>
        </Part>

        <Part id="about_section" ctx={ctx} className="m-about">
          <BrandMark size={30} ring="currentColor" />
          <span className="m-row-copy">
            <b>
              <T ctx={ctx} k="aboutTitle" />
            </b>
            <small>
              <T ctx={ctx} k="aboutBody" />
            </small>
          </span>
        </Part>
      </div>
      <MTabs ctx={ctx} active={3} />
    </div>
  )
}

/* ========================================================================== */
/* DESKTOP — shell                                                             */
/* ========================================================================== */

function DesktopRail({
  ctx,
  activeNav
}: {
  ctx: ScreenCtx
  activeNav: 'assistant' | 'history' | 'activity'
}) {
  return (
    <aside className="d-rail">
      <Part id="rail_brand" ctx={ctx} className="d-brand">
        <BrandMark size={34} ring="currentColor" />
        <div>
          <strong>
            <T ctx={ctx} k="rail.brand" />
          </strong>
          <small>
            <T ctx={ctx} k="rail.brandSub" />
          </small>
        </div>
      </Part>
      <Part id="rail_new" ctx={ctx} className="d-new">
        <i className="d-new-sun" />
        <span>
          <T ctx={ctx} k="rail.new" />
        </span>
        <kbd>
          <T ctx={ctx} k="rail.newKbd" />
        </kbd>
      </Part>
      <Part id="rail_nav" ctx={ctx} className="d-rail-nav">
        <p className="d-rail-label">
          <T ctx={ctx} k="rail.workspace" />
        </p>
        <div className="d-nav">
          {[
            { icon: 'sparkle', key: 'rail.nav1', id: 'assistant' },
            { icon: 'history', key: 'rail.nav2', id: 'history' },
            { icon: 'scan', key: 'rail.nav3', id: 'activity' }
          ].map((item) => (
            <div key={item.key} className={`d-nav-row${activeNav === item.id ? ' is-active' : ''}`}>
              <Icon name={item.icon as 'sparkle'} size={16} />
              <T ctx={ctx} k={item.key} />
            </div>
          ))}
        </div>
      </Part>
      <div className="d-rail-spacer" />
      <Part id="rail_connections" ctx={ctx} className="d-rail-connections">
        <p className="d-rail-label">
          <T ctx={ctx} k="rail.connections" />
        </p>
        <div className="d-util">
          <div className="d-util-row">
            <Icon name="phone" size={15} />
            <span>
              <strong>
                <T ctx={ctx} k="rail.phone" />
              </strong>
              <small>
                <T ctx={ctx} k="rail.phoneSub" />
              </small>
            </span>
          </div>
          <div className="d-util-row">
            <Icon name="download" size={15} />
            <span>
              <strong>
                <T ctx={ctx} k="rail.inbox" />
              </strong>
              <small>
                <T ctx={ctx} k="rail.inboxSub" />
              </small>
            </span>
          </div>
          <div className="d-util-row">
            <Icon name="gear" size={15} />
            <span>
              <strong>
                <T ctx={ctx} k="rail.settings" />
              </strong>
              <small>
                <T ctx={ctx} k="rail.settingsSub" />
              </small>
            </span>
          </div>
        </div>
      </Part>
      <Part id="rail_footer" ctx={ctx} className="d-rail-footer">
        <div className="d-seal">
          <span className="d-seal-ic">
            <BrandMark size={24} ring="currentColor" />
          </span>
          <span>
            <strong>
              <T ctx={ctx} k="rail.seal" />
            </strong>
            <small>
              <T ctx={ctx} k="rail.sealSub" />
            </small>
          </span>
        </div>
        <div className="d-model">
          <i />
          <span>
            <strong>
              <T ctx={ctx} k="rail.model" />
            </strong>
            <small>
              <T ctx={ctx} k="rail.modelSub" />
            </small>
          </span>
        </div>
        <p className="d-save">
          <T ctx={ctx} k="rail.saved" />
        </p>
      </Part>
    </aside>
  )
}

function DesktopTopbar({ ctx }: { ctx: ScreenCtx }) {
  return (
    <Part id="topbar" ctx={ctx} className="d-top">
      <div className="d-top-title">
        <small>
          <T ctx={ctx} k="topbar.brand" />
        </small>
        <i>/</i>
        <b>
          <T ctx={ctx} k="topbar.page" />
        </b>
      </div>
      <div className="d-top-act">
        <span className="d-top-link">
          <Icon name="phone" size={15} />
          <T ctx={ctx} k="topbar.link" />
        </span>
        <span className="d-top-scan">
          <i />
          <T ctx={ctx} k="topbar.scan" />
          <kbd>
            <T ctx={ctx} k="topbar.kbd" />
          </kbd>
        </span>
      </div>
    </Part>
  )
}

function DesktopShell({
  ctx,
  activeNav,
  children
}: {
  ctx: ScreenCtx
  activeNav: 'assistant' | 'history' | 'activity'
  children: ReactNode
}) {
  return (
    <div className={`d-window${ctx.screen.theme === 'night' ? ' theme-night' : ''}`}>
      <DesktopRail ctx={ctx} activeNav={activeNav} />
      <div className="d-main">
        <DesktopTopbar ctx={ctx} />
        {children}
      </div>
    </div>
  )
}

/* ========================================================================== */
/* DESKTOP — Assistant / Night Optics                                          */
/* ========================================================================== */

function DesktopAssistant({ ctx }: { ctx: ScreenCtx }) {
  return (
    <DesktopShell ctx={ctx} activeNav="assistant">
      <div className="d-home">
        <div className="d-hero">
          <Part id="hero" ctx={ctx} className="d-copy">
            <p className="d-tag">
              <i />
              <T ctx={ctx} k="tagline" />
            </p>
            <h1>
              <T ctx={ctx} k="title" />
            </h1>
            <p className="d-lede">
              <T ctx={ctx} k="body" multiline />
            </p>
            <div className="d-sig">
              <span className="d-ready">
                <i />
                <T ctx={ctx} k="ready" />
              </span>
              <span className="d-loc">
                <Icon name="lock" size={13} />
                <T ctx={ctx} k="localSeal" />
              </span>
            </div>
          </Part>

          <Part id="instrument" ctx={ctx} className="d-instrument">
            <div className="d-instrument-head">
              <b>
                <T ctx={ctx} k="instrumentLabel" />
              </b>
              <span>
                <i />
                <T ctx={ctx} k="instrumentStatus" />
              </span>
            </div>
            <div className="d-glass">
              <span className="d-corner tl" />
              <span className="d-corner tr" />
              <span className="d-corner bl" />
              <span className="d-corner br" />
              <span className="d-ring a" />
              <span className="d-ring b" />
              <span className="d-ticks" />
              <span className="d-cross-h" />
              <span className="d-cross-v" />
              <span className="d-sun" />
              <span className="d-note top">
                <T ctx={ctx} k="noteTop" />
              </span>
              <span className="d-note bot">
                <T ctx={ctx} k="noteBottom" />
              </span>
            </div>
            <div className="d-shutter">
              <span className="d-shutter-sg">
                <i />
              </span>
              <b>
                <T ctx={ctx} k="scanCta" />
              </b>
              <span className="d-shutter-hint">
                <T ctx={ctx} k="scanHint" />
              </span>
              <kbd>
                <T ctx={ctx} k="scanKbd" />
              </kbd>
            </div>
          </Part>
        </div>

        <Part id="home_actions" ctx={ctx} className="d-actions">
          <div className="d-action">
            <Icon name="eye" size={17} />
            <T ctx={ctx} k="action1" />
          </div>
          <div className="d-action">
            <Icon name="layout" size={17} />
            <T ctx={ctx} k="action2" />
          </div>
          <div className="d-action">
            <Icon name="paperclip" size={17} />
            <T ctx={ctx} k="action3" />
          </div>
        </Part>

        <div className="d-rows">
          <Part id="row_orb" ctx={ctx} className="d-row">
            <div className="d-row-head">
              <span className="d-row-ic">
                <BrandMark size={22} ring="currentColor" />
              </span>
              <strong>
                <T ctx={ctx} k="orbTitle" />
              </strong>
            </div>
            <p>
              <T ctx={ctx} k="orbBody" multiline />
            </p>
            <span className="d-row-action">
              <T ctx={ctx} k="orbAction" />
            </span>
          </Part>
          <Part id="row_phone" ctx={ctx} className="d-row">
            <div className="d-row-head">
              <span className="d-row-ic">
                <Icon name="phone" size={17} />
              </span>
              <strong>
                <T ctx={ctx} k="phoneTitle" />
              </strong>
            </div>
            <p>
              <T ctx={ctx} k="phoneBody" multiline />
            </p>
            <span className="d-row-action">
              <T ctx={ctx} k="phoneAction" />
            </span>
          </Part>
          <Part id="row_model" ctx={ctx} className="d-row">
            <div className="d-row-head">
              <span className="d-row-ic cobalt">
                <Icon name="sparkle" size={17} />
              </span>
              <strong>
                <T ctx={ctx} k="modelTitle" />
              </strong>
            </div>
            <p>
              <T ctx={ctx} k="modelBody" multiline />
            </p>
            <span className="d-row-action">
              <T ctx={ctx} k="modelAction" />
            </span>
          </Part>
        </div>
      </div>
    </DesktopShell>
  )
}

/* ========================================================================== */
/* DESKTOP — Capture intake                                                    */
/* ========================================================================== */

function DesktopIntake({ ctx }: { ctx: ScreenCtx }) {
  return (
    <DesktopShell ctx={ctx} activeNav="assistant">
      <div className="d-intake">
        <Part id="intake_head" ctx={ctx} className="d-intake-head">
          <p className="d-eyebrow">
            <T ctx={ctx} k="intakeEyebrow" />
          </p>
          <h1>
            <T ctx={ctx} k="intakeTitle" />
          </h1>
          <p>
            <T ctx={ctx} k="intakeBody" />
          </p>
        </Part>
        <div className="d-intake-grid">
          <Part id="intake_evidence" ctx={ctx} className="d-evidence">
            <div className="d-intake-print">
              <img src={desktopHomeImg} alt="Observed screen evidence" draggable={false} />
              <span className="d-print-pin" />
            </div>
            <div className="d-ev-caption">
              <span className="d-ev-name">
                <T ctx={ctx} k="evidenceCaption" />
              </span>
              <span className="d-ev-meta">
                <T ctx={ctx} k="evidenceMeta" />
              </span>
              <span className="d-ev-clear">
                <T ctx={ctx} k="evidenceClear" />
              </span>
            </div>
            <p className="d-context">
              <Icon name="scan" size={14} />
              <span>
                <T ctx={ctx} k="contextText" />
              </span>
              <em>
                <T ctx={ctx} k="contextMeta" />
              </em>
            </p>
          </Part>
          <Part id="intake_form" ctx={ctx} className="d-form">
            <label className="d-form-label">
              <T ctx={ctx} k="formLabel" />
            </label>
            <div className="d-question-box">
              <T ctx={ctx} k="formPlaceholder" multiline />
            </div>
            <div className="d-form-tools">
              <span>
                <Icon name="paperclip" size={15} />
                <T ctx={ctx} k="tool1" />
              </span>
              <span>
                <Icon name="scan" size={15} />
                <T ctx={ctx} k="tool2" />
              </span>
              <span>
                <Icon name="layout" size={15} />
                <T ctx={ctx} k="tool3" />
              </span>
            </div>
            <div className="d-form-submit">
              <span className="d-discard">
                <T ctx={ctx} k="discard" />
              </span>
              <span className="d-analyze">
                <BrandMark size={19} ring="currentColor" sun="currentColor" arc="transparent" />
                <T ctx={ctx} k="analyze" />
              </span>
            </div>
          </Part>
        </div>
      </div>
    </DesktopShell>
  )
}

/* ========================================================================== */
/* DESKTOP — Observation sheet                                                 */
/* ========================================================================== */

function DesktopResult({ ctx }: { ctx: ScreenCtx }) {
  return (
    <DesktopShell ctx={ctx} activeNav="assistant">
      <section className="d-session">
        <Part id="session_head" ctx={ctx} className="d-session-head">
          <div className="d-session-title">
            <small>
              <T ctx={ctx} k="sheetLabel" />
            </small>
            <h1>
              <T ctx={ctx} k="sessionTitle" />
            </h1>
          </div>
          <div className="d-session-actions">
            <span className="d-quiet">
              <Icon name="phone" size={14} />
              <T ctx={ctx} k="sendPhone" />
            </span>
            <span className="d-quiet">
              <Icon name="sync" size={14} />
              <T ctx={ctx} k="sync" />
            </span>
          </div>
        </Part>
        <div className="d-session-body">
          <Part id="user_message" ctx={ctx} className="d-user-msg">
            <div className="d-print">
              <img src={receiptImg} alt="Receipt evidence" draggable={false} />
              <span className="d-print-pin" />
            </div>
            <div className="d-ev-meta">
              <span className="d-ev-local">
                <Icon name="image" size={13} />
                <T ctx={ctx} k="evidenceCaption" />
              </span>
              <span className="d-ev-share">
                <Icon name="share" size={13} />
                <T ctx={ctx} k="shareImage" />
              </span>
            </div>
            <div className="d-qa-head">
              <b>
                <T ctx={ctx} k="asked" />
              </b>
              <time>
                <T ctx={ctx} k="time" />
              </time>
            </div>
            <p className="d-question">
              <T ctx={ctx} k="question" multiline />
            </p>
          </Part>

          <Part id="assistant_message" ctx={ctx} className="d-assistant-msg">
            <div className="d-msg-head">
              <BrandMark size={22} ring="currentColor" />
              <b>
                <T ctx={ctx} k="author" />
              </b>
              <span className="d-local-seal">
                <Icon name="lock" size={10} />
                <T ctx={ctx} k="seal" />
              </span>
              <span className="d-msg-meta">
                <T ctx={ctx} k="modelMeta" />
              </span>
              <time>
                <T ctx={ctx} k="time" />
              </time>
            </div>
            <div className="d-answer">
              <T ctx={ctx} k="answer" multiline />
            </div>
            <div className="d-msg-actions">
              <span>
                <Icon name="copy" size={13} />
                <T ctx={ctx} k="copy" />
              </span>
              <span>
                <Icon name="download" size={13} />
                <T ctx={ctx} k="saveNote" />
              </span>
              <span>
                <Icon name="edit" size={13} />
                <T ctx={ctx} k="edit" />
              </span>
            </div>
          </Part>
        </div>
        <Part id="session_footer" ctx={ctx} className="d-session-foot">
          <span className="d-follow-pill">
            <i>
              <Icon name="plus" size={14} />
            </i>
            <T ctx={ctx} k="followup" />
          </span>
          <span className="d-foot-note">
            <T ctx={ctx} k="savedNote" />
          </span>
        </Part>
      </section>
    </DesktopShell>
  )
}

/* ========================================================================== */
/* DESKTOP — Contact sheet / History                                           */
/* ========================================================================== */

function DesktopHistory({ ctx }: { ctx: ScreenCtx }) {
  const cards = [
    { id: 'card1', img: receiptImg, alt: 'Receipt frame' },
    { id: 'card2', img: plantImg, alt: 'Plant frame' },
    { id: 'card3', img: careLabelImg, alt: 'Care label frame' },
    { id: 'card4', img: dialogImg, alt: 'Sync dialog frame' }
  ] as const
  return (
    <DesktopShell ctx={ctx} activeNav="history">
      <div className="d-history">
        <Part id="history_list" ctx={ctx} className="d-hist-list">
          <div className="d-hist-head">
            <small>
              <T ctx={ctx} k="historyEyebrow" />
            </small>
            <h2>
              <T ctx={ctx} k="historyTitle" />{' '}
              <span className="d-hist-count">
                <T ctx={ctx} k="historyCount" />
              </span>
            </h2>
            <p>
              <T ctx={ctx} k="historySub" multiline />
            </p>
          </div>
          <div className="d-hgrid">
            {cards.map((card) => (
              <div key={card.id} className="d-hcard">
                <div className="d-hprint">
                  <img src={card.img} alt={card.alt} draggable={false} />
                  <span className="d-hpin" />
                  <span className="d-hindex">
                    <T ctx={ctx} k={`${card.id}Index`} />
                  </span>
                </div>
                <b>
                  <T ctx={ctx} k={`${card.id}Title`} />
                </b>
                <small>
                  <T ctx={ctx} k={`${card.id}Meta`} />
                </small>
              </div>
            ))}
          </div>
        </Part>

        <div className="d-hist-workspace">
          <Part id="history_workspace_head" ctx={ctx} className="d-ws-head">
            <div>
              <small>
                <T ctx={ctx} k="wsSheet" />
              </small>
              <h3>
                <T ctx={ctx} k="wsTitle" />
              </h3>
            </div>
            <div className="d-session-actions">
              <span className="d-quiet">
                <Icon name="phone" size={14} />
                <T ctx={ctx} k="wsSend" />
              </span>
              <span className="d-quiet">
                <Icon name="sync" size={14} />
                <T ctx={ctx} k="wsSync" />
              </span>
            </div>
          </Part>
          <div className="d-ws-body">
            <Part id="history_evidence" ctx={ctx} className="d-ws-evidence">
              <div className="d-print">
                <img src={receiptImg} alt="Receipt evidence" draggable={false} />
                <span className="d-print-pin" />
              </div>
              <div className="d-ev-meta">
                <span className="d-ev-local">
                  <Icon name="image" size={13} />
                  <T ctx={ctx} k="wsEvidenceCaption" />
                </span>
              </div>
              <span className="d-ev-share">
                <Icon name="share" size={13} />
                <T ctx={ctx} k="wsShare" />
              </span>
            </Part>
            <Part id="history_qa" ctx={ctx} className="d-ws-qa">
              <div className="d-qa-head">
                <b>
                  <T ctx={ctx} k="wsAsked" />
                </b>
                <time>
                  <T ctx={ctx} k="wsTime" />
                </time>
              </div>
              <p className="d-question">
                <T ctx={ctx} k="wsQuestion" multiline />
              </p>
              <div className="d-assistant-msg compact">
                <div className="d-msg-head">
                  <BrandMark size={20} ring="currentColor" />
                  <b>
                    <T ctx={ctx} k="wsAuthor" />
                  </b>
                  <span className="d-local-seal">
                    <Icon name="lock" size={9} />
                    <T ctx={ctx} k="wsSeal" />
                  </span>
                  <span className="d-msg-meta">
                    <T ctx={ctx} k="wsModelMeta" />
                  </span>
                </div>
                <div className="d-answer">
                  <T ctx={ctx} k="wsAnswer" multiline />
                </div>
                <div className="d-msg-actions">
                  <span>
                    <Icon name="copy" size={13} />
                    <T ctx={ctx} k="wsCopy" />
                  </span>
                  <span>
                    <Icon name="edit" size={13} />
                    <T ctx={ctx} k="wsEdit" />
                  </span>
                </div>
              </div>
            </Part>
          </div>
          <Part id="history_followup" ctx={ctx} className="d-ws-foot">
            <span className="d-follow-pill">
              <i>
                <Icon name="plus" size={13} />
              </i>
              <T ctx={ctx} k="wsFollowup" />
            </span>
            <span className="d-foot-note">
              <T ctx={ctx} k="wsSaved" />
            </span>
          </Part>
        </div>
      </div>
    </DesktopShell>
  )
}

/* ========================================================================== */
/* DESKTOP — Field notes overlay                                               */
/* ========================================================================== */

function DesktopNotes({ ctx }: { ctx: ScreenCtx }) {
  return (
    <div className="d-overlay-scene" data-screen="d-notes">
      <Part id="backdrop" ctx={ctx} className="d-overlay-bg">
        <img src={dialogImg} alt="Another app behind the overlay" draggable={false} />
        <span className="d-overlay-veil" />
      </Part>

      <Part id="orb" ctx={ctx} className="d-float-orb">
        <span className="d-float-orb-disc">
          <BrandMark size={38} ring="#f7f7f2" sun="#ff5a14" arc="#8ea2ff" />
        </span>
      </Part>

      <div className="fn-card">
        <div className="fn-stripe" />
        <Part id="fn_head" ctx={ctx} className="fn-head">
          <span className="fn-proof">
            <img src={dialogImg} alt="Captured screen proof" draggable={false} />
            <span className="fn-pin" />
          </span>
          <span className="fn-title">
            <b>
              <T ctx={ctx} k="fnTitle" />
            </b>
            <small>
              <T ctx={ctx} k="fnSource" />
            </small>
          </span>
          <span className="fn-ctr">
            <Icon name="scan" size={15} />
            <Icon name="close" size={15} />
          </span>
        </Part>
        <div className="fn-body">
          <Part id="fn_question" ctx={ctx} className="fn-q">
            <b>
              <T ctx={ctx} k="fnAsked" />
            </b>
            <p>
              <T ctx={ctx} k="fnQuestion" multiline />
            </p>
          </Part>
          <Part id="fn_answer" ctx={ctx} className="fn-a">
            <p>
              <T ctx={ctx} k="fnAnswer" multiline />
            </p>
          </Part>
        </div>
        <Part id="fn_footer" ctx={ctx} className="fn-foot">
          <span className="fn-meta">
            <T ctx={ctx} k="fnMeta" />
          </span>
          <span className="fn-acts">
            <span>
              <Icon name="copy" size={13} />
              <T ctx={ctx} k="fnCopy" />
            </span>
            <span>
              <Icon name="external" size={13} />
              <T ctx={ctx} k="fnOpen" />
            </span>
          </span>
        </Part>
        <Part id="fn_composer" ctx={ctx} className="fn-composer">
          <span className="fn-input">
            <T ctx={ctx} k="fnPlaceholder" />
          </span>
          <span className="fn-send">
            <Icon name="send" size={14} />
            <T ctx={ctx} k="fnSend" />
          </span>
        </Part>
      </div>
    </div>
  )
}

/* ========================================================================== */
/* DESKTOP — Settings                                                          */
/* ========================================================================== */

function StaticShellBackdrop() {
  return (
    <div className="d-window d-window-static" aria-hidden="true">
      <aside className="d-rail">
        <div className="d-brand">
          <BrandMark size={34} ring="currentColor" />
          <div>
            <strong>LocalPilot Vision</strong>
            <small>Private visual instrument</small>
          </div>
        </div>
        <div className="d-new">
          <i className="d-new-sun" />
          <span>New capture</span>
          <kbd>Ctrl N</kbd>
        </div>
        <div className="d-rail-nav">
          <p className="d-rail-label">Workspace</p>
          <div className="d-nav">
            <div className="d-nav-row is-active">
              <Icon name="sparkle" size={16} /> Assistant
            </div>
            <div className="d-nav-row">
              <Icon name="history" size={16} /> History
            </div>
            <div className="d-nav-row">
              <Icon name="scan" size={16} /> Activity
            </div>
          </div>
        </div>
        <div className="d-rail-spacer" />
        <div className="d-rail-connections">
          <p className="d-rail-label">Connections</p>
          <div className="d-util">
            <div className="d-util-row">
              <Icon name="phone" size={15} />
              <span>
                <strong>Phone link</strong>
                <small>Set up linking</small>
              </span>
            </div>
            <div className="d-util-row">
              <Icon name="download" size={15} />
              <span>
                <strong>Handoff inbox</strong>
                <small>From your phone</small>
              </span>
            </div>
            <div className="d-util-row">
              <Icon name="gear" size={15} />
              <span>
                <strong>Settings</strong>
                <small>Model, sync, storage</small>
              </span>
            </div>
          </div>
        </div>
        <div className="d-rail-footer">
          <div className="d-seal">
            <span className="d-seal-ic">
              <BrandMark size={24} ring="currentColor" />
            </span>
            <span>
              <strong>Kept on this device</strong>
              <small>Saved locally</small>
            </span>
          </div>
          <div className="d-model">
            <i />
            <span>
              <strong>Local model</strong>
              <small>VisionPsy2-850M ready</small>
            </span>
          </div>
        </div>
      </aside>
      <div className="d-main">
        <div className="d-top">
          <div className="d-top-title">
            <small>LocalPilot Vision</small>
            <i>/</i>
            <b>Assistant</b>
          </div>
          <div className="d-top-act">
            <span className="d-top-scan">
              <i />
              Quick scan
            </span>
          </div>
        </div>
        <div className="d-home">
          <div className="d-hero">
            <div className="d-copy">
              <p className="d-tag">
                <i />
                See it. Know it. Keep it local.
              </p>
              <h1>What do you see?</h1>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function DesktopSettings({ ctx }: { ctx: ScreenCtx }) {
  return (
    <div className="d-settings-scene">
      <StaticShellBackdrop />
      <div className="d-settings-dim" />
      <div className="d-settings-modal">
        <Part id="settings_header" ctx={ctx} className="ds-header">
          <div>
            <h2>
              <T ctx={ctx} k="settingsTitle" />
            </h2>
            <p>
              <T ctx={ctx} k="settingsSub" />
            </p>
          </div>
          <span className="ds-close-icon">
            <Icon name="close" size={17} />
          </span>
        </Part>
        <div className="ds-body">
          <Part id="settings_nav" ctx={ctx} className="ds-nav">
            {[
              { icon: 'gear', key: 'nav1' },
              { icon: 'sparkle', key: 'nav2' },
              { icon: 'sync', key: 'nav3' },
              { icon: 'lock', key: 'nav4' },
              { icon: 'sections', key: 'nav5' }
            ].map((item, index) => (
              <div key={item.key} className={`ds-nav-item${index === 1 ? ' is-active' : ''}`}>
                <Icon name={item.icon as 'gear'} size={16} />
                <T ctx={ctx} k={item.key} />
              </div>
            ))}
          </Part>
          <div className="ds-content">
            <Part id="active_model" ctx={ctx} className="ds-card">
              <div className="ds-card-head">
                <h3>
                  <T ctx={ctx} k="activeTitle" />
                </h3>
                <span className="ds-badge">
                  <T ctx={ctx} k="activeBadge" />
                </span>
              </div>
              <dl className="ds-kv">
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <div key={n} className="ds-kv-row">
                    <dt>
                      <T ctx={ctx} k={`activeRow${n}Label`} />
                    </dt>
                    <dd>
                      <T ctx={ctx} k={`activeRow${n}Value`} />
                    </dd>
                  </div>
                ))}
              </dl>
            </Part>
            <Part id="model_cache" ctx={ctx} className="ds-card">
              <div className="ds-card-head">
                <h3>
                  <T ctx={ctx} k="cacheTitle" />
                </h3>
                <span className="ds-badge">
                  <T ctx={ctx} k="cacheBadge" />
                </span>
              </div>
              <p className="ds-note">
                <T ctx={ctx} k="cacheBody" multiline />
              </p>
              <dl className="ds-kv compact">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="ds-kv-row">
                    <dt>
                      <T ctx={ctx} k={`cacheRow${n}Label`} />
                    </dt>
                    <dd>
                      <T ctx={ctx} k={`cacheRow${n}Value`} />
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="ds-note ds-mono">
                <T ctx={ctx} k="cacheFoot" />
              </p>
            </Part>
            <Part id="runtime_status" ctx={ctx} className="ds-card">
              <div className="ds-card-head">
                <h3>
                  <T ctx={ctx} k="runtimeTitle" />
                </h3>
                <span className="ds-badge neutral">
                  <T ctx={ctx} k="runtimeBadge" />
                </span>
              </div>
              <p className="ds-note">
                <T ctx={ctx} k="runtimeBody" multiline />
              </p>
              <div className="ds-actions">
                <span className="ds-btn-primary">
                  <Icon name="download" size={13} />
                  <T ctx={ctx} k="loadModel" />
                </span>
                <span className="ds-refresh">
                  <T ctx={ctx} k="refresh" />
                </span>
              </div>
              <p className="ds-note ds-foot-note">
                <T ctx={ctx} k="runtimeFoot" multiline />
              </p>
            </Part>
          </div>
        </div>
        <Part id="settings_footer" ctx={ctx} className="ds-foot">
          <span>Local first · changes save on this computer</span>
          <span className="ds-close">
            <T ctx={ctx} k="close" />
          </span>
        </Part>
      </div>
    </div>
  )
}

/* ========================================================================== */
/* Router                                                                      */
/* ========================================================================== */

export function AppScreen({ screen, ctx }: { screen: ScreenDef; ctx: ScreenCtx }) {
  switch (screen.id) {
    case 'm-home':
      return <MHome ctx={ctx} />
    case 'm-welcome':
      return <MWelcome ctx={ctx} />
    case 'm-result':
      return <MResult ctx={ctx} />
    case 'm-orb':
      return <MOrb ctx={ctx} />
    case 'm-history':
      return <MHistory ctx={ctx} />
    case 'm-settings':
      return <MSettings ctx={ctx} />
    case 'd-assistant':
    case 'd-night':
      return <DesktopAssistant ctx={ctx} />
    case 'd-intake':
      return <DesktopIntake ctx={ctx} />
    case 'd-result':
      return <DesktopResult ctx={ctx} />
    case 'd-history':
      return <DesktopHistory ctx={ctx} />
    case 'd-notes':
      return <DesktopNotes ctx={ctx} />
    case 'd-settings':
      return <DesktopSettings ctx={ctx} />
    default:
      return <MHome ctx={ctx} />
  }
}

export function screenDraft(state: StudioState, screenId: string): ScreenDraft {
  return state.screens[screenId] ?? { texts: {}, hidden: {} }
}
