import type { ReactNode } from 'react'
import receiptImg from '../assets/img/receipt.svg'
import plantImg from '../assets/img/plant.svg'
import careLabelImg from '../assets/img/care-label.svg'
import dialogImg from '../assets/img/dialog.svg'
import desktopHomeImg from '../assets/img/desktop-home.png'
import { BrandMark } from './BrandMark'
import { Icon } from './Icon'
import { MobileScreen } from './MobileScreens'
import { Part, T, type ScreenCtx } from './Parts'
import type { ScreenDef, ScreenDraft, StudioState } from '../screens'

export type { ScreenCtx } from './Parts'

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
  if (screen.platform === 'mobile') return <MobileScreen screen={screen} ctx={ctx} />
  switch (screen.id) {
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
      return <DesktopAssistant ctx={ctx} />
  }
}

export function screenDraft(state: StudioState, screenId: string): ScreenDraft {
  return state.screens[screenId] ?? { texts: {}, hidden: {} }
}
