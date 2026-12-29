import bottleImg from '../assets/img/bottle.jpg'
import handImg from '../assets/img/hand.jpg'
import { Part, T, type ScreenCtx } from './Parts'
import type { ScreenDef } from '../screens'

/* ========================================================================== */
/* Mobile glyphs — the app's dark instrument icons                             */
/* ========================================================================== */

type GlyphName =
  | 'aperture'
  | 'arrowUp'
  | 'back'
  | 'chevronRight'
  | 'chip'
  | 'clock'
  | 'close'
  | 'copy'
  | 'dots'
  | 'download'
  | 'edit'
  | 'image'
  | 'lock'
  | 'monitor'
  | 'orb'
  | 'plus'
  | 'scan'
  | 'share'
  | 'sliders'
  | 'sync'
  | 'trash'

function Glyph({
  name,
  size = 22,
  strokeWidth = 1.8
}: {
  name: GlyphName
  size?: number
  strokeWidth?: number
}) {
  let body
  switch (name) {
    case 'aperture':
      body = (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="m14.3 8 5.4 9.4M9.7 8h10.9M7.4 12l5.4-9.4M9.7 16 4.3 6.6M14.3 16H3.4M16.6 12l-5.4 9.4" />
        </>
      )
      break
    case 'arrowUp':
      body = <path d="M12 19V5m-6 6 6-6 6 6" />
      break
    case 'back':
      body = <path d="m15 5-7 7 7 7" />
      break
    case 'chevronRight':
      body = <path d="m9 6 6 6-6 6" />
      break
    case 'chip':
      body = (
        <>
          <rect x="6" y="6" width="12" height="12" rx="2" />
          <path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4" />
        </>
      )
      break
    case 'clock':
      body = (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </>
      )
      break
    case 'close':
      body = <path d="m6 6 12 12M18 6 6 18" />
      break
    case 'copy':
      body = (
        <>
          <rect x="8" y="8" width="12" height="12" rx="2" />
          <path d="M16 8V4H4v12h4" />
        </>
      )
      break
    case 'dots':
      body = <path d="M5 12h.01M12 12h.01M19 12h.01" />
      break
    case 'download':
      body = <path d="M12 4v11m-4-4 4 4 4-4M5 20h14" />
      break
    case 'edit':
      body = <path d="M4 20h4L19 9l-4-4L4 16z" />
      break
    case 'image':
      body = (
        <>
          <rect x="3" y="3" width="18" height="18" rx="3" />
          <circle cx="9" cy="9" r="1.6" />
          <path d="m4 19 6-6 4 4 2-2 5 5" />
        </>
      )
      break
    case 'lock':
      body = (
        <>
          <rect x="4" y="11" width="16" height="10" rx="2" />
          <path d="M8 11V7a4 4 0 0 1 8 0v4" />
        </>
      )
      break
    case 'monitor':
      body = (
        <>
          <rect x="3" y="4" width="18" height="12" rx="2" />
          <path d="M8 20h8M12 16v4" />
        </>
      )
      break
    case 'orb':
      body = (
        <>
          <circle cx="11" cy="13" r="8" />
          <circle cx="11" cy="13" r="3" />
          <path d="M19 4v4M17 6h4" />
        </>
      )
      break
    case 'plus':
      body = <path d="M12 5v14M5 12h14" />
      break
    case 'scan':
      body = <path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M4 12h16" />
      break
    case 'share':
      body = <path d="M12 15V4m-4 4 4-4 4 4M5 13v7h14v-7" />
      break
    case 'sliders':
      body = (
        <>
          <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
          <circle cx="16" cy="7" r="2" />
          <circle cx="8" cy="17" r="2" />
        </>
      )
      break
    case 'sync':
      body = <path d="M20 11a8 8 0 0 0-14-4L4 9M4 4v5h5M4 13a8 8 0 0 0 14 4l2-2M20 20v-5h-5" />
      break
    case 'trash':
      body = <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />
      break
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {body}
    </svg>
  )
}

function LensMark({ size = 28 }: { size?: number }) {
  return (
    <svg
      className="mv-mark"
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="13" cy="15" r="11" stroke="#F5F5F0" strokeWidth="2.4" />
      <path d="M15 9.5a6 6 0 1 0 1 10.5" stroke="#6C7CFF" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="23" cy="5" r="4" fill="#FF5A14" />
    </svg>
  )
}

function Toggle({ on }: { on: boolean }) {
  return (
    <span className={`mv-toggle${on ? ' is-on' : ''}`} aria-hidden="true">
      <i />
    </span>
  )
}

function BottomTabs({ ctx, active }: { ctx: ScreenCtx; active: 1 | 2 | 3 }) {
  const items = [
    { key: 'tab1', icon: 'aperture' as const },
    { key: 'tab2', icon: 'clock' as const },
    { key: 'tab3', icon: 'sliders' as const }
  ]
  return (
    <Part id="tabs" ctx={ctx} className="mv-tabs">
      {items.map((item, index) => (
        <div key={item.key} className={`mv-tab${active === index + 1 ? ' is-active' : ''}`}>
          <Glyph name={item.icon} size={22} strokeWidth={1.9} />
          <T ctx={ctx} k={item.key} />
        </div>
      ))}
    </Part>
  )
}

/* ========================================================================== */
/* ANDROID — Home (Photo scanner)                                              */
/* ========================================================================== */

function MHome({ ctx }: { ctx: ScreenCtx }) {
  return (
    <div className="mv-page mv-home">
      <Part id="header" ctx={ctx} className="mv-home-head">
        <div className="mv-brand">
          <LensMark />
          <strong>
            <T ctx={ctx} k="brand" />
          </strong>
        </div>
        <span className="mv-pill">
          <Glyph name="lock" size={13} strokeWidth={2.4} />
          <T ctx={ctx} k="badge" />
        </span>
      </Part>

      <Part id="title" ctx={ctx} className="mv-home-title">
        <h1>
          <T ctx={ctx} k="title" />
        </h1>
      </Part>

      <div className="mv-actions">
        <Part id="scan" ctx={ctx}>
          <div className="mv-btn-primary">
            <Glyph name="scan" size={22} />
            <T ctx={ctx} k="scan" />
          </div>
        </Part>
        <Part id="import" ctx={ctx}>
          <div className="mv-btn-secondary">
            <Glyph name="image" size={20} />
            <T ctx={ctx} k="import" />
          </div>
        </Part>
      </div>

      <div className="mv-card mv-controls">
        <Part id="orb_row" ctx={ctx} className="mv-row">
          <span className="mv-row-icon">
            <Glyph name="orb" size={22} />
          </span>
          <span className="mv-row-label">
            <T ctx={ctx} k="orbTitle" />
          </span>
          <Toggle on={false} />
        </Part>
        <Part id="desktop_row" ctx={ctx} className="mv-row">
          <span className="mv-row-icon">
            <Glyph name="monitor" size={22} />
          </span>
          <span className="mv-row-label">
            <T ctx={ctx} k="desktopTitle" />
          </span>
          <span className="mv-chevron">
            <Glyph name="chevronRight" size={18} />
          </span>
        </Part>
      </div>

      <Part id="recent" ctx={ctx} className="mv-recent">
        <h2>
          <T ctx={ctx} k="recentTitle" />
        </h2>
        <div className="mv-empty">
          <Glyph name="scan" size={28} />
          <span>
            <T ctx={ctx} k="empty" />
          </span>
        </div>
      </Part>

      <BottomTabs ctx={ctx} active={1} />
    </div>
  )
}

/* ========================================================================== */
/* ANDROID — Chat / New capture                                                */
/* ========================================================================== */

function MChat({ ctx }: { ctx: ScreenCtx }) {
  return (
    <div className="mv-page mv-chat">
      <Part id="header" ctx={ctx} className="mv-chat-head">
        <span className="mv-iconbtn">
          <Glyph name="back" size={22} strokeWidth={1.9} />
        </span>
        <h1>
          <T ctx={ctx} k="title" />
        </h1>
        <span className="mv-iconbtn">
          <Glyph name="dots" size={20} strokeWidth={3.5} />
        </span>
      </Part>

      <Part id="photo" ctx={ctx} className="mv-chat-photo">
        <img src={handImg} alt="Captured photo of a hand" draggable={false} />
      </Part>

      <Part id="question" ctx={ctx} className="mv-chat-q">
        <span className="mv-bubble">
          <T ctx={ctx} k="question" />
        </span>
      </Part>

      <div className="mv-chat-main">
        <Part id="answer" ctx={ctx} className="mv-chat-answer">
          <div className="mv-author">
            <span className="mv-dot" />
            <b>
              <T ctx={ctx} k="author" />
            </b>
            <span className="mv-author-meta">
              · <T ctx={ctx} k="authorMeta" />
            </span>
          </div>
          <p className="mv-answer-text">
            <T ctx={ctx} k="answer" multiline />
          </p>
        </Part>

        <Part id="actions" ctx={ctx} className="mv-chat-actions">
          <span className="mv-action">
            <Glyph name="copy" size={17} strokeWidth={1.9} />
            <T ctx={ctx} k="copy" />
          </span>
          <span className="mv-action">
            <Glyph name="share" size={17} strokeWidth={1.9} />
            <T ctx={ctx} k="share" />
          </span>
          <span className="mv-action">
            <Glyph name="edit" size={17} strokeWidth={1.9} />
            <T ctx={ctx} k="edit" />
          </span>
        </Part>
      </div>

      <Part id="composer" ctx={ctx} className="mv-composer">
        <span className="mv-composer-plus">
          <Glyph name="plus" size={21} strokeWidth={1.9} />
        </span>
        <span className="mv-composer-input">
          <T ctx={ctx} k="placeholder" />
        </span>
        <span className="mv-composer-send">
          <Glyph name="arrowUp" size={20} strokeWidth={1.9} />
        </span>
      </Part>
    </div>
  )
}

/* ========================================================================== */
/* ANDROID — History                                                           */
/* ========================================================================== */

function MHistory({ ctx }: { ctx: ScreenCtx }) {
  return (
    <div className="mv-page mv-history">
      <Part id="header" ctx={ctx} className="mv-hist-head">
        <h1>
          <T ctx={ctx} k="title" />
        </h1>
      </Part>

      <div className="mv-hist-main">
        <Part id="today" ctx={ctx} className="mv-hist-group">
          <h2>
            <T ctx={ctx} k="today" />
          </h2>
          <div className="mv-hist-card">
            <img src={bottleImg} alt="Hand holding a bottle with a green label" draggable={false} />
            <span className="mv-hist-copy">
              <b>
                <T ctx={ctx} k="c1Title" />
              </b>
              <span className="mv-hist-preview">
                <T ctx={ctx} k="c1Preview" />
              </span>
              <small className="mv-hist-meta is-warn">
                <T ctx={ctx} k="c1Meta" />
              </small>
            </span>
          </div>
          <div className="mv-hist-card">
            <img src={handImg} alt="Blurred close-up of a hand" draggable={false} />
            <span className="mv-hist-copy">
              <b>
                <T ctx={ctx} k="c2Title" />
              </b>
              <span className="mv-hist-preview">
                <T ctx={ctx} k="c2Preview" />
              </span>
              <small className="mv-hist-meta">
                <T ctx={ctx} k="c2Meta" />
              </small>
            </span>
          </div>
        </Part>

        <Part id="yesterday" ctx={ctx} className="mv-hist-group">
          <h2>
            <T ctx={ctx} k="yesterday" />
          </h2>
          <div className="mv-hist-card">
            <img src={handImg} alt="Blurred close-up of a hand" draggable={false} />
            <span className="mv-hist-copy">
              <b>
                <T ctx={ctx} k="c3Title" />
              </b>
              <span className="mv-hist-preview">
                <T ctx={ctx} k="c3Preview" />
              </span>
              <small className="mv-hist-meta">
                <T ctx={ctx} k="c3Meta" />
              </small>
            </span>
          </div>
        </Part>
      </div>

      <BottomTabs ctx={ctx} active={2} />
    </div>
  )
}

/* ========================================================================== */
/* ANDROID — Settings                                                          */
/* ========================================================================== */

function MSettings({ ctx }: { ctx: ScreenCtx }) {
  const stats = [1, 2, 3, 4] as const
  return (
    <div className="mv-page mv-settings">
      <Part id="header" ctx={ctx} className="mv-set-head">
        <h1>
          <T ctx={ctx} k="title" />
        </h1>
      </Part>

      <div className="mv-card mv-set-card">
        <Part id="ai_row" ctx={ctx} className="mv-set-row">
          <span className="mv-set-ic">
            <Glyph name="chip" size={21} />
          </span>
          <span className="mv-set-copy">
            <b>
              <T ctx={ctx} k="aiTitle" />
            </b>
            <small>
              <T ctx={ctx} k="aiSub" />
            </small>
          </span>
          <span className="mv-pill-orange">
            <T ctx={ctx} k="aiAction" />
          </span>
        </Part>
        <Part id="orb_row" ctx={ctx} className="mv-set-row">
          <span className="mv-set-ic">
            <Glyph name="orb" size={21} />
          </span>
          <span className="mv-set-copy">
            <b>
              <T ctx={ctx} k="orbTitle" />
            </b>
          </span>
          <Toggle on={false} />
        </Part>
        <Part id="sync_row" ctx={ctx} className="mv-set-row">
          <span className="mv-set-ic">
            <Glyph name="sync" size={21} />
          </span>
          <span className="mv-set-copy">
            <b>
              <T ctx={ctx} k="syncTitle" />
            </b>
            <small>
              <T ctx={ctx} k="syncSub" />
            </small>
          </span>
          <Toggle on />
        </Part>
        <Part id="desktop_row" ctx={ctx} className="mv-set-row">
          <span className="mv-set-ic">
            <Glyph name="monitor" size={21} />
          </span>
          <span className="mv-set-copy">
            <b>
              <T ctx={ctx} k="desktopTitle" />
            </b>
            <small>
              <T ctx={ctx} k="desktopSub" />
            </small>
          </span>
          <span className="mv-chevron">
            <Glyph name="chevronRight" size={18} />
          </span>
        </Part>
      </div>

      <Part id="storage" ctx={ctx} className="mv-card mv-storage">
        <div className="mv-stats">
          {stats.map((n) => (
            <div key={n} className="mv-stat">
              <div className="mv-stat-value">
                <T ctx={ctx} k={`stat${n}Value`} />
              </div>
              <div className="mv-stat-label">
                <T ctx={ctx} k={`stat${n}Label`} />
              </div>
            </div>
          ))}
        </div>
        <div className="mv-storage-divider" />
        <div className="mv-clear">
          <Glyph name="trash" size={19} />
          <T ctx={ctx} k="clear" />
        </div>
      </Part>

      <Part id="updates" ctx={ctx} className="mv-card mv-updates-row">
        <span className="mv-set-ic">
          <Glyph name="download" size={21} />
        </span>
        <span className="mv-updates-label">
          <T ctx={ctx} k="update" />
        </span>
        <span className="mv-chevron">
          <Glyph name="chevronRight" size={18} />
        </span>
      </Part>

      <Part id="footer" ctx={ctx} className="mv-set-footer">
        <T ctx={ctx} k="version" />
      </Part>

      <BottomTabs ctx={ctx} active={3} />
    </div>
  )
}

/* ========================================================================== */
/* ANDROID — Welcome                                                           */
/* ========================================================================== */

function MWelcome({ ctx }: { ctx: ScreenCtx }) {
  return (
    <div className="mv-page mv-welcome">
      <Part id="brand" ctx={ctx} className="mv-brand">
        <LensMark size={30} />
        <strong>
          <T ctx={ctx} k="brand" />
        </strong>
      </Part>

      <div className="mv-welcome-center">
        <Part id="instrument" ctx={ctx} className="mv-welcome-instrument">
          <span className="mv-welcome-ring r1" />
          <span className="mv-welcome-ring r2" />
          <span className="mv-welcome-ring r3" />
          <span className="mv-welcome-sun" />
          <span className="mv-welcome-note top">
            <T ctx={ctx} k="noteTop" />
          </span>
          <span className="mv-welcome-note bot">
            <T ctx={ctx} k="noteBottom" />
          </span>
        </Part>
        <Part id="title" ctx={ctx} className="mv-welcome-title">
          <h1>
            <T ctx={ctx} k="title" multiline />
          </h1>
        </Part>
        <Part id="body" ctx={ctx} className="mv-welcome-body">
          <p>
            <T ctx={ctx} k="body" multiline />
          </p>
        </Part>
      </div>

      <Part id="start" ctx={ctx} className="mv-start">
        <Glyph name="scan" size={18} />
        <T ctx={ctx} k="start" />
      </Part>
      <Part id="privacy" ctx={ctx} className="mv-welcome-privacy">
        <Glyph name="lock" size={14} strokeWidth={2} />
        <T ctx={ctx} k="privacy" />
      </Part>
    </div>
  )
}

/* ========================================================================== */
/* ANDROID — Screen orb overlay                                                */
/* ========================================================================== */

function MOrb({ ctx }: { ctx: ScreenCtx }) {
  return (
    <div className="mv-page mv-orb">
      <Part id="background" ctx={ctx} className="mv-orb-bg">
        <div className="mv-orb-app-head">
          <b>
            <T ctx={ctx} k="underTitle" />
          </b>
          <span>
            <T ctx={ctx} k="underSub" />
          </span>
        </div>
        <div className="mv-orb-photo">
          <img src={bottleImg} alt="Another app showing a bottle photo" draggable={false} />
        </div>
        <div className="mv-orb-lines">
          <i style={{ width: '78%' }} />
          <i style={{ width: '56%' }} />
          <i style={{ width: '64%', marginTop: 12 }} />
        </div>
        <span className="mv-orb-veil" />
      </Part>

      <Part id="orb" ctx={ctx} className="mv-float-orb">
        <span className="mv-orb-disc">
          <LensMark size={30} />
        </span>
        <span className="mv-orb-note">
          <T ctx={ctx} k="orbNote" />
        </span>
      </Part>

      <div className="mv-sheet">
        <div className="mv-sheet-stripe" />
        <div className="mv-sheet-handle" />
        <Part id="sheet_header" ctx={ctx} className="mv-sheet-head">
          <LensMark size={24} />
          <b>
            <T ctx={ctx} k="sheetTitle" />
          </b>
          <span className="mv-sheet-close">
            <Glyph name="close" size={18} />
          </span>
        </Part>
        <Part id="sheet_answer" ctx={ctx} className="mv-sheet-answer">
          <T ctx={ctx} k="sheetAnswer" multiline />
        </Part>
        <Part id="sheet_actions" ctx={ctx} className="mv-sheet-actions">
          <span className="mv-sheet-copy">
            <T ctx={ctx} k="copy" />
          </span>
          <span className="mv-sheet-open">
            <T ctx={ctx} k="open" />
          </span>
          <span className="mv-sheet-privacy">
            <Glyph name="lock" size={12} strokeWidth={2.2} />
            <T ctx={ctx} k="privacy" />
          </span>
        </Part>
      </div>
    </div>
  )
}

export function MobileScreen({ screen, ctx }: { screen: ScreenDef; ctx: ScreenCtx }) {
  switch (screen.id) {
    case 'm-home':
      return <MHome ctx={ctx} />
    case 'm-chat':
      return <MChat ctx={ctx} />
    case 'm-history':
      return <MHistory ctx={ctx} />
    case 'm-settings':
      return <MSettings ctx={ctx} />
    case 'm-welcome':
      return <MWelcome ctx={ctx} />
    case 'm-orb':
      return <MOrb ctx={ctx} />
    default:
      return <MHome ctx={ctx} />
  }
}
