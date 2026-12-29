export type IconName =
  | 'up'
  | 'down'
  | 'eye'
  | 'eyeOff'
  | 'trash'
  | 'plus'
  | 'close'
  | 'download'
  | 'upload'
  | 'reset'
  | 'copy'
  | 'desktop'
  | 'phone'
  | 'edit'
  | 'preview'
  | 'arrowRight'
  | 'lock'
  | 'pages'
  | 'sections'
  | 'aperture'
  | 'history'
  | 'gear'
  | 'back'
  | 'dots'
  | 'chevronRight'
  | 'external'
  | 'send'
  | 'paperclip'
  | 'layout'
  | 'image'
  | 'scan'
  | 'sparkle'
  | 'share'
  | 'stop'
  | 'eyeSmall'
  | 'cloud'
  | 'sync'
  | 'chip'
  | 'alert'

const PATHS: Record<IconName, string> = {
  up: 'M6 14l6-6 6 6',
  down: 'M6 10l6 6 6-6',
  eye: 'M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12Zm9.5 2.7A2.7 2.7 0 1 0 12 9.3a2.7 2.7 0 0 0 0 5.4Z',
  eyeOff:
    'M4 4l16 16M9.8 5.9A9.6 9.6 0 0 1 12 5.6c6 0 9.5 6.2 9.5 6.2a16.6 16.6 0 0 1-2.4 3.2M6.4 7.8A16 16 0 0 0 2.5 12S6 18.2 12 18.2c1.2 0 2.3-.2 3.3-.6M9.9 9.9a3 3 0 0 0 4.2 4.2',
  trash: 'M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 12h9.4l.8-12M10 10.5v5M14 10.5v5',
  plus: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M18 6 6 18',
  download: 'M12 4v11M7.5 11 12 15.5 16.5 11M5 20h14',
  upload: 'M12 16V5M7.5 9.5 12 5l4.5 4.5M5 20h14',
  reset: 'M4.5 12a7.5 7.5 0 1 0 2.2-5.3L4.5 8.9M4.5 4.8v4.1h4.1',
  copy: 'M8.5 8.5h10v10h-10zM15.5 8.5v-3h-10v10h3',
  desktop: 'M3.5 4.5h17v11h-17zM8.5 20h7M12 15.5V20',
  phone: 'M7.5 3h9v18h-9zM10.5 6h3M11 18h2',
  edit: 'M4.5 19.5h4l10-10a2.1 2.1 0 0 0-3-3l-10 10v3ZM14 8l2 2',
  preview: 'M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12Zm9.5 2.7A2.7 2.7 0 1 0 12 9.3a2.7 2.7 0 0 0 0 5.4Z',
  arrowRight: 'M5 12h14M13 6l6 6-6 6',
  lock: 'M5.5 10.5h13v9.5h-13zM8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5M12 14.5v2.5',
  pages: 'M5 4.5h10l4 4v11H5zM15 4.5v4h4M8.5 13h7M8.5 16.5h5',
  sections: 'M4 6.5h16M4 12h16M4 17.5h10',
  aperture:
    'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 3c2 4.2 1.4 7.4-2.8 9.4M21 12c-4.2 2-7.4 1.4-9.4-2.8M12 21c-2-4.2-1.4-7.4 2.8-9.4M3 12c4.2-2 7.4-1.4 9.4 2.8',
  history: 'M4 12a8 8 0 1 0 2.4-5.7L4 8.7M4 4.5v4.2h4.2M12 8v4.5l3 1.8',
  gear: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM19 12a7 7 0 0 0-.1-1.2l1.8-1.4-1.8-3.1-2.2.8a7.5 7.5 0 0 0-2-1.2L14.3 3h-3.6l-.4 2.4a7.5 7.5 0 0 0-2 1.2l-2.2-.8-1.8 3.1 1.8 1.4a7 7 0 0 0 0 2.4l-1.8 1.4 1.8 3.1 2.2-.8a7.5 7.5 0 0 0 2 1.2l.4 2.4h3.6l.4-2.4a7.5 7.5 0 0 0 2-1.2l2.2.8 1.8-3.1-1.8-1.4c.1-.4.1-.8.1-1.2Z',
  back: 'M14.5 5.5 8 12l6.5 6.5',
  dots: 'M5 12h.01M12 12h.01M19 12h.01',
  chevronRight: 'M9.5 5.5 16 12l-6.5 6.5',
  external: 'M13 5h6v6M19 5l-8 8M11 7H6a1.5 1.5 0 0 0-1.5 1.5V18A1.5 1.5 0 0 0 6 19.5h9.5A1.5 1.5 0 0 0 17 18v-5',
  send: 'M4 11.5 20 4l-5.5 16-3.2-6.5L4 11.5ZM11.3 13.5 15.5 9.3',
  paperclip:
    'm19.5 11-7.8 7.8a5 5 0 0 1-7-7l8.5-8.5a3.2 3.2 0 0 1 4.6 4.6l-8.3 8.3a1.6 1.6 0 0 1-2.3-2.3l7.4-7.4',
  layout: 'M3.5 4.5h17v15h-17zM9 4.5v15M15 4.5v15',
  image: 'M3.5 4.5h17v15h-17zM8.5 9.5h.01M4 17l5-5 4 4 2.5-2.5 4.5 4',
  scan: 'M4 9V5.5A1.5 1.5 0 0 1 5.5 4H9M15 4h3.5A1.5 1.5 0 0 1 20 5.5V9M20 15v3.5a1.5 1.5 0 0 1-1.5 1.5H15M9 20H5.5A1.5 1.5 0 0 1 4 18.5V15M7.5 12h9M12 8.5v7',
  sparkle: 'M12 4v4M12 16v4M4 12h4M16 12h4M6.5 6.5 9 9M15 15l2.5 2.5M17.5 6.5 15 9M9 15l-2.5 2.5',
  share: 'M6 12a2.2 2.2 0 1 0 0-.01M17.5 6a2.2 2.2 0 1 0 0-.01M17.5 18a2.2 2.2 0 1 0 0-.01M8 10.9l7.2-3.8M8 13.1l7.2 3.8',
  stop: 'M6.5 6.5h11v11h-11z',
  eyeSmall: 'M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12Z',
  cloud: 'M7.5 18.5h10a3.8 3.8 0 0 0 .7-7.5A5.5 5.5 0 0 0 7.6 9.4a4.6 4.6 0 0 0-.1 9.1Z',
  sync: 'M19.5 9A8 8 0 0 0 5.6 7M4.5 15A8 8 0 0 0 18.4 17M19.5 4.5V9H15M4.5 19.5V15H9',
  chip: 'M7 7h10v10H7zM10 3.5V7M14 3.5V7M10 17v3.5M14 17v3.5M3.5 10H7M3.5 14H7M17 10h3.5M17 14h3.5',
  alert: 'M12 4 2.8 19.5h18.4L12 4ZM12 9.5v4.5M12 16.8v.2'
}

export function Icon({ name, size = 16 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={PATHS[name]} />
    </svg>
  )
}
