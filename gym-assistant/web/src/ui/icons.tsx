/** One consistent icon set: 24 px line drawings, 1.75 px stroke (design concept §5). No emoji. */
import type { SVGProps } from 'react'

const PATHS = {
  back: <path d="M14.5 5.5L8 12l6.5 6.5" />,
  fwd: <path d="M9.5 5.5L16 12l-6.5 6.5" />,
  x: <path d="M6 6l12 12M18 6L6 18" />,
  play: <path d="M8 5.5v13l11-6.5z" fill="currentColor" stroke="none" />,
  pause: <path d="M8 5.5v13M16 5.5v13" strokeWidth={2.6} />,
  minus: <path d="M6 12h12" />,
  plus: <path d="M6 12h12M12 6v12" />,
  search: <><circle cx="11" cy="11" r="6.2" /><path d="M15.8 15.8L20 20" /></>,
  swap: <path d="M4 8h14l-3.5-3.5M20 16H6l3.5 3.5" />,
  cam: <><path d="M4 8.5h3.2L8.8 6h6.4l1.6 2.5H20V19H4z" /><circle cx="12" cy="13.4" r="3.3" /></>,
  turn: <path d="M3.5 12c0-2.2 3.8-4 8.5-4s8.5 1.8 8.5 4-3.8 4-8.5 4c-1 0-2-.1-2.9-.2M11.6 13.2l-2.5 2.6 2.7 2.4" />,
  today: <><circle cx="12" cy="12" r="7.5" /><circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none" /></>,
  lib: <path d="M5 5h5.5v5.5H5zM13.5 5H19v5.5h-5.5zM5 13.5h5.5V19H5zM13.5 13.5H19V19h-5.5z" />,
  scan: <path d="M4.5 9V6.5a2 2 0 012-2H9M15 4.5h2.5a2 2 0 012 2V9M19.5 15v2.5a2 2 0 01-2 2H15M9 19.5H6.5a2 2 0 01-2-2V15M8.5 12h7" />,
  fuel: <path d="M5 11h14a7 7 0 01-14 0zM9 6.5c0-1 1-1.2 1-2.5M13.5 6.5c0-1 1-1.2 1-2.5" />,
  prog: <path d="M5 19v-6M10 19V8M15 19v-9M20 19V5" />,
  gear: <><circle cx="12" cy="12" r="2.8" /><path d="M12 3.5v2.2M12 18.3v2.2M20.5 12h-2.2M5.7 12H3.5M18 6l-1.6 1.6M7.6 16.4L6 18M18 18l-1.6-1.6M7.6 7.6L6 6" /></>,
  phone: <><rect x="7.5" y="3.5" width="9" height="17" rx="2" /><path d="M11 17.5h2" /></>,
  tripod: <><rect x="8" y="3.5" width="8" height="6" rx="1.5" /><path d="M12 9.5v3M12 12.5l-5 8M12 12.5l5 8M12 12.5v8" /></>,
  info: <><circle cx="12" cy="12" r="8" /><path d="M12 11v5M12 8h.01" /></>,
  chip: <><rect x="7" y="7" width="10" height="10" rx="1.5" /><path d="M10 4v3M14 4v3M10 17v3M14 17v3M4 10h3M4 14h3M17 10h3M17 14h3" /></>,
  tv: <><rect x="3.5" y="5" width="17" height="11.5" rx="1.5" /><path d="M9 20h6M12 16.5V20" /></>,
  globe: <><circle cx="12" cy="12" r="8" /><path d="M4 12h16M12 4c2.4 2.6 2.4 13.4 0 16M12 4c-2.4 2.6-2.4 13.4 0 16" /></>,
  motion: <path d="M4 12h3l2-5 4 10 2-5h5" />,
  ruler: <><path d="M4 15.5L15.5 4 20 8.5 8.5 20z" /><path d="M8 11.5l1.5 1.5M10.5 9l2 2M13 6.5l1.5 1.5" /></>,
  doc: <><path d="M7 3.5h7l4 4V20.5H7z" /><path d="M14 3.5v4h4M9.5 12h6M9.5 15.5h6" /></>,
  shield: <path d="M12 3.5l7 2.5v5.5c0 4.3-3 7.6-7 9-4-1.4-7-4.7-7-9V6z" />,
  calendar: <><rect x="4" y="5.5" width="16" height="14" rx="2" /><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" /></>,
  edit: <path d="M5 19l1-4.5L15.5 5 19 8.5 9.5 18zM13.5 7l3.5 3.5" />,
  trash: <path d="M5 7h14M10 4.5h4M7 7l1 12.5h8L17 7M10.5 10.5v6M13.5 10.5v6" />,
  check: <path d="M5.5 12.5l4 4 9-9" />,
  replay: <path d="M5 12a7 7 0 107-7c-2.3 0-4.3 1-5.6 2.7M6.2 3.8v4h4" />,
  mic: <><rect x="9" y="3.5" width="6" height="11" rx="3" /><path d="M5.5 11.5a6.5 6.5 0 0013 0M12 18v2.5" /></>,
  sound: <><path d="M4.5 9.5v5h3.2L12 18.5v-13L7.7 9.5z" /><path d="M15.5 9a4.2 4.2 0 010 6M18 6.5a8 8 0 010 11" /></>,
  mute: <><path d="M4.5 9.5v5h3.2L12 18.5v-13L7.7 9.5z" /><path d="M16 9.8l4.4 4.4M20.4 9.8L16 14.2" /></>,
  body: <><circle cx="12" cy="5" r="2" /><path d="M8 9.5h8M12 9.5v5.5M12 15l-2.5 5.5M12 15l2.5 5.5M8 9.5l-1.5 5M16 9.5l1.5 5" /></>,
  moon: <path d="M19.5 14.2A8 8 0 119.8 4.5a6.4 6.4 0 009.7 9.7z" />,
  scales: <><rect x="4" y="5" width="16" height="14.5" rx="3" /><path d="M8.5 10.5a5 5 0 017 0M12 11l1.4-2.2" /></>,
  user: <><circle cx="12" cy="8.5" r="3.6" /><path d="M5 19.5a7 7 0 0114 0" /></>,
  coach: <path d="M4 10.5v3M8 7.5v9M12 4v16M16 8v8M20 10.5v3" strokeWidth={2.2} />,
} as const

export type IconName = keyof typeof PATHS

export function Icon({ name, className, ...rest }: { name: IconName } & Omit<SVGProps<SVGSVGElement>, 'name'>) {
  return (
    <svg viewBox="0 0 24 24" className={`i ${className ?? ''}`} aria-hidden="true" focusable="false" {...rest}>
      {PATHS[name]}
    </svg>
  )
}
