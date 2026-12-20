const styles = {
  trip: { label: 'Trip', background: '#13241D', stroke: '#34D399' },
  dinner: { label: 'Dinner', background: '#261E11', stroke: '#F59E0B' },
  home: { label: 'Home', background: '#1B1F1D', stroke: '#E8ECE9' },
  event: { label: 'Event', background: '#261616', stroke: '#F87171' },
}

function CompassIcon({ stroke }) {
  return (
    <g
      fill="none"
      stroke={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
    >
      <circle cx="24" cy="24" r="11" />
      <path d="m28.5 19.5-2.8 7.2-7.2 2.8 2.8-7.2 7.2-2.8Z" />
      <path d="m24 24 4.5-4.5" />
    </g>
  )
}

function CutleryIcon({ stroke }) {
  return (
    <g
      fill="none"
      stroke={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
    >
      <path d="M15 13v7a5 5 0 0 0 5 5v10" />
      <path d="M11.5 13v5M15 13v5M18.5 13v5M26 35V23h7V13c-4 3-7 7-7 10" />
    </g>
  )
}

function HouseIcon({ stroke }) {
  return (
    <g
      fill="none"
      stroke={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
    >
      <path d="m11.5 22 12.5-10 12.5 10" />
      <path d="M15 20v15h18V20M21 35v-9h6v9" />
    </g>
  )
}

function TicketIcon({ stroke }) {
  return (
    <g
      fill="none"
      stroke={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
    >
      <path d="M12 17h24v5a4 4 0 0 0 0 8v5H12v-5a4 4 0 0 0 0-8v-5Z" />
      <path d="M24 19v2m0 3v2m0 3v2m0 3v1" />
    </g>
  )
}

const icons = {
  trip: CompassIcon,
  dinner: CutleryIcon,
  home: HouseIcon,
  event: TicketIcon,
}

export function CategoryAvatar({ category = 'Home', size = 40 }) {
  const key = String(category).trim().toLowerCase()
  const style = styles[key] || styles.home
  const Icon = icons[key] || HouseIcon

  return (
    <svg
      aria-label={`${style.label} category`}
      height={size}
      role="img"
      viewBox="0 0 48 48"
      width={size}
      xmlns="http://www.w3.org/2000/svg"
    >
      <circle
        cx="24"
        cy="24"
        fill={style.background}
        r="22.5"
        stroke="#262B28"
        strokeWidth="1"
      />
      <Icon stroke={style.stroke} />
    </svg>
  )
}
