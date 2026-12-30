import type { ReactNode } from 'react'

export type IconName =
  | 'aura'
  | 'plus'
  | 'camera'
  | 'paperclip'
  | 'send'
  | 'settings'
  | 'trash'
  | 'copy'
  | 'pencil'
  | 'note'
  | 'terminal'
  | 'close'
  | 'check'
  | 'screen'
  | 'phone'
  | 'laptop'
  | 'qr'
  | 'refresh'
  | 'download'
  | 'cloud'
  | 'cloudOff'
  | 'lock'
  | 'inbox'
  | 'share'
  | 'alert'
  | 'info'
  | 'sun'
  | 'moon'
  | 'image'
  | 'stop'
  | 'arrowRight'
  | 'eye'
  | 'devices'
  | 'shield'
  | 'sparkle'
  | 'external'
  | 'activity'
  | 'history'
  | 'layout'
  | 'compact'
  | 'expand'
  | 'scan'
  | 'link'
  | 'command'
  | 'home'
  | 'sliders'
  | 'orb'
  | 'chip'
  | 'sync'
  | 'arrowUp'
  | 'bookmark'
  | 'crop'

const PATHS: Record<IconName, ReactNode> = {
  aura: (
    <>
      <path d="M12 3.5 14.2 9l5.3 2.2-5.3 2.1L12 19l-2.2-5.7L4.5 11.2 9.8 9 12 3.5Z" />
      <path d="M18.5 4v3M17 5.5h3" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  camera: (
    <>
      <path d="M4 8.5h3l1.4-2h7.2l1.4 2h3v10H4v-10Z" />
      <circle cx="12" cy="13.2" r="3.2" />
    </>
  ),
  paperclip: <path d="m19.5 11-7.8 7.8a5 5 0 0 1-7-7l8.5-8.5a3.2 3.2 0 0 1 4.6 4.6l-8.3 8.3a1.6 1.6 0 0 1-2.3-2.3l7.4-7.4" />,
  send: (
    <>
      <path d="M4 11.5 20 4l-5.5 16-3.2-6.5L4 11.5Z" />
      <path d="m11.3 13.5 4.2-4.2" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19 12a7.4 7.4 0 0 0-.1-1.2l1.8-1.4-1.8-3.1-2.2.8a7.5 7.5 0 0 0-2-1.2L14.3 3h-3.6l-.4 2.4a7.5 7.5 0 0 0-2 1.2l-2.2-.8-1.8 3.1 1.8 1.4a7.4 7.4 0 0 0 0 2.4l-1.8 1.4 1.8 3.1 2.2-.8a7.5 7.5 0 0 0 2 1.2l.4 2.4h3.6l.4-2.4a7.5 7.5 0 0 0 2-1.2l2.2.8 1.8-3.1-1.8-1.4c.1-.4.1-.8.1-1.2Z" />
    </>
  ),
  trash: (
    <>
      <path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 12h9.4l.8-12" />
      <path d="M10 10.5v5M14 10.5v5" />
    </>
  ),
  copy: (
    <>
      <rect x="8.5" y="8.5" width="11" height="11" rx="2" />
      <path d="M15.5 8.5v-2a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 6.5V14A1.5 1.5 0 0 0 6 15.5h2" />
    </>
  ),
  pencil: <path d="M4.5 19.5h4l10-10a2.1 2.1 0 0 0-3-3l-10 10v3ZM14 8l2 2" />,
  note: (
    <>
      <path d="M6 3.5h9l3.5 3.5v13.5H6V3.5Z" />
      <path d="M14.8 3.8V7.5h3.7M9 12h6M9 15.5h4.5" />
    </>
  ),
  terminal: (
    <>
      <rect x="3.5" y="5" width="17" height="14" rx="2" />
      <path d="m7.5 10 2.5 2-2.5 2M12.5 14h4" />
    </>
  ),
  close: <path d="m6 6 12 12M18 6 6 18" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  screen: (
    <>
      <rect x="3.5" y="4.5" width="17" height="11.5" rx="2" />
      <path d="M9 20h6M12 16v4" />
    </>
  ),
  phone: (
    <>
      <rect x="7" y="3" width="10" height="18" rx="2.2" />
      <path d="M10.5 6h3M11 18h2" />
    </>
  ),
  laptop: (
    <>
      <rect x="5" y="5" width="14" height="10" rx="1.6" />
      <path d="M3 18.5h18" />
    </>
  ),
  qr: (
    <>
      <rect x="4" y="4" width="6" height="6" rx="1" />
      <rect x="14" y="4" width="6" height="6" rx="1" />
      <rect x="4" y="14" width="6" height="6" rx="1" />
      <path d="M14 14h2v2h-2zM18 14h2v2h-2zM14 18h2v2h-2zM18 18h2v2h-2z" />
    </>
  ),
  refresh: (
    <>
      <path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" />
      <path d="M19.5 4v4h-4" />
    </>
  ),
  download: (
    <>
      <path d="M12 4v11M7.5 11l4.5 4.5 4.5-4.5M5 19.5h14" />
    </>
  ),
  cloud: <path d="M7.5 18.5h10a3.8 3.8 0 0 0 .7-7.5A5.5 5.5 0 0 0 7.6 9.4a4.6 4.6 0 0 0-.1 9.1Z" />,
  cloudOff: (
    <>
      <path d="M7.5 18.5h10a3.8 3.8 0 0 0 1.6-7.1M15.6 8.3A5.5 5.5 0 0 0 7.6 9.4a4.6 4.6 0 0 0-.6 9" />
      <path d="m4 4 16 16" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="10.5" width="14" height="10" rx="2" />
      <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5M12 14.5v2.5" />
    </>
  ),
  inbox: (
    <>
      <path d="M4 5.5h16V18H4V5.5Z" />
      <path d="M4 13h4.5l1.2 2h4.6l1.2-2H20" />
    </>
  ),
  share: (
    <>
      <circle cx="6" cy="12" r="2.4" />
      <circle cx="17.5" cy="6" r="2.4" />
      <circle cx="17.5" cy="18" r="2.4" />
      <path d="m8.2 10.8 7-3.7M8.2 13.2l7 3.7" />
    </>
  ),
  alert: (
    <>
      <path d="M12 4 2.8 19.5h18.4L12 4Z" />
      <path d="M12 9.5v4.5M12 16.8v.2" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11v5M12 8v.2" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.8v2.2M12 19v2.2M2.8 12H5M19 12h2.2M5.5 5.5l1.6 1.6M16.9 16.9l1.6 1.6M18.5 5.5l-1.6 1.6M7.1 16.9l-1.6 1.6" />
    </>
  ),
  moon: <path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10Z" />,
  image: (
    <>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
      <circle cx="8.5" cy="9.5" r="1.5" />
      <path d="m4 17 5-5 4 4 2.5-2.5 4.5 4" />
    </>
  ),
  stop: <rect x="6.5" y="6.5" width="11" height="11" rx="1.5" />,
  arrowRight: <path d="M5 12h14M13 6l6 6-6 6" />,
  eye: (
    <>
      <path d="M2.8 12S6.2 5.8 12 5.8 21.2 12 21.2 12 17.8 18.2 12 18.2 2.8 12 2.8 12Z" />
      <circle cx="12" cy="12" r="2.8" />
    </>
  ),
  devices: (
    <>
      <rect x="3.5" y="5" width="11" height="9" rx="1.6" />
      <rect x="15.5" y="9" width="5" height="10" rx="1.4" />
      <path d="M6 18h5M8.5 14v4" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3.5 5 6v5.5c0 4.2 2.8 7.4 7 9 4.2-1.6 7-4.8 7-9V6l-7-2.5Z" />
      <path d="m9 12 2.2 2.2L15.5 10" />
    </>
  ),
  sparkle: (
    <>
      <path d="M12 4v4M12 16v4M4 12h4M16 12h4M6.5 6.5l2.5 2.5M15 15l2.5 2.5M17.5 6.5 15 9M9 15l-2.5 2.5" />
    </>
  ),
  external: (
    <>
      <path d="M13 5h6v6M19 5l-8 8" />
      <path d="M11 7H6a1.5 1.5 0 0 0-1.5 1.5V18A1.5 1.5 0 0 0 6 19.5h9.5A1.5 1.5 0 0 0 17 18v-5" />
    </>
  ),
  activity: (
    <>
      <path d="M3 12h4l2.2-6 4.1 12 2.2-6H21" />
    </>
  ),
  history: (
    <>
      <path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.7" />
      <path d="M4 4.5v4.2h4.2M12 8v4.5l3 1.8" />
    </>
  ),
  layout: (
    <>
      <rect x="3.5" y="4.5" width="17" height="15" rx="1.8" />
      <path d="M9 4.5v15M15 4.5v15" />
    </>
  ),
  compact: (
    <>
      <path d="M9.5 4.5v5h-5M14.5 19.5v-5h5" />
      <path d="m4.5 9.5 5-5M19.5 14.5l-5 5" />
    </>
  ),
  expand: (
    <>
      <path d="M9.5 4.5v5h-5M14.5 19.5v-5h5" />
      <path d="m9.5 9.5-5-5M14.5 14.5l5 5" />
    </>
  ),
  scan: (
    <>
      <path d="M4 9V5.5A1.5 1.5 0 0 1 5.5 4H9M15 4h3.5A1.5 1.5 0 0 1 20 5.5V9M20 15v3.5a1.5 1.5 0 0 1-1.5 1.5H15M9 20H5.5A1.5 1.5 0 0 1 4 18.5V15" />
      <path d="M7.5 12h9M12 8.5v7" />
    </>
  ),
  link: (
    <>
      <path d="M10.5 13.5a4 4 0 0 0 5.7 0l2.3-2.3a4 4 0 0 0-5.7-5.7l-1.2 1.2" />
      <path d="M13.5 10.5a4 4 0 0 0-5.7 0l-2.3 2.3a4 4 0 0 0 5.7 5.7l1.2-1.2" />
    </>
  ),
  home: (
    <>
      <path d="M4 11 12 4l8 7" />
      <path d="M6 10v10h12V10" />
    </>
  ),
  sliders: (
    <>
      <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
      <circle cx="16" cy="7" r="2" />
      <circle cx="8" cy="17" r="2" />
    </>
  ),
  orb: (
    <>
      <circle cx="11" cy="13" r="8" />
      <circle cx="11" cy="13" r="3" />
      <path d="M19 4v4M17 6h4" />
    </>
  ),
  chip: (
    <>
      <rect x="6" y="6" width="12" height="12" rx="2" />
      <path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4" />
    </>
  ),
  sync: (
    <>
      <path d="M20 11a8 8 0 0 0-14-4L4 9M4 4v5h5M4 13a8 8 0 0 0 14 4l2-2M20 20v-5h-5" />
    </>
  ),
  arrowUp: <path d="M12 19V5m-6 6 6-6 6 6" />,
  bookmark: <path d="M6 3h12v18l-6-4-6 4z" />,
  crop: (
    <>
      <path d="M6 2v16h16" />
      <path d="M2 6h16v16" />
    </>
  ),
  command: (
    <>
      <path d="M9 7V5.5A2.5 2.5 0 1 0 6.5 8H17.5A2.5 2.5 0 1 0 15 5.5V18.5A2.5 2.5 0 1 0 17.5 16H6.5A2.5 2.5 0 1 0 9 18.5V5.5" />
    </>
  )
}

export function Icon({ name, size = 18, title }: { name: IconName; size?: number; title?: string }) {
  return (
    <svg
      className="icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={title ? undefined : true}
      role={title ? 'img' : undefined}
      focusable="false"
    >
      {title ? <title>{title}</title> : null}
      {PATHS[name]}
    </svg>
  )
}

/**
 * Daylights Optics brand mark — an open lens ring with a signal-orange sun in
 * the gap and a cobalt arc of understanding inside. Shared by the rail, the
 * quick popup, loading screens and the floating orb.
 */
export function ApertureMark({
  size = 32,
  ring = 'var(--lp-ink)',
  sun = 'var(--lp-orange)',
  arc = 'var(--lp-cobalt)',
  className
}: {
  size?: number
  ring?: string
  sun?: string
  arc?: string
  className?: string
}) {
  return (
    <svg
      className={className ? `aperture-mark ${className}` : 'aperture-mark'}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M45.7 15.4A21.5 21.5 0 1 0 53.3 38"
        stroke={ring}
        strokeWidth="5"
        strokeLinecap="round"
      />
      <circle cx="48.5" cy="17.5" r="7.2" fill={sun} />
      <path d="M20 39a13 13 0 0 1 19-19" stroke={arc} strokeWidth="4" strokeLinecap="round" />
    </svg>
  )
}
