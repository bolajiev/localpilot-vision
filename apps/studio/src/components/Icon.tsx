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

const PATHS: Record<IconName, string> = {
  up: 'M6 14l6-6 6 6',
  down: 'M6 10l6 6 6-6',
  eye: 'M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12Zm9.5 2.7A2.7 2.7 0 1 0 12 9.3a2.7 2.7 0 0 0 0 5.4Z',
  eyeOff: 'M4 4l16 16M9.8 5.9A9.6 9.6 0 0 1 12 5.6c6 0 9.5 6.2 9.5 6.2a16.6 16.6 0 0 1-2.4 3.2M6.4 7.8A16 16 0 0 0 2.5 12S6 18.2 12 18.2c1.2 0 2.3-.2 3.3-.6M9.9 9.9a3 3 0 0 0 4.2 4.2',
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
  sections: 'M4 6.5h16M4 12h16M4 17.5h10'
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
