export function BrandMark({
  size = 30,
  ring = 'currentColor',
  sun = '#FF4D00',
  arc = '#2447F5'
}: {
  size?: number
  ring?: string
  sun?: string
  arc?: string
}) {
  return (
    <svg
      className="brand-mark"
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
