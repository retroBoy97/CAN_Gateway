// Half-circle fuel gauge. fuel = null → unavailable (no recent status from the ECU)

// Arc from the left end (0 %) to the right end (100 %), centre (100, 100), radius 80
const ARC_PATH = 'M 20 100 A 80 80 0 0 1 180 100'

// Point on the arc for a percentage, at a given distance from the centre
function point_on_arc(percent: number, radius: number) {
  const angle = Math.PI * (1 - percent / 100) // 180° at 0 %, 0° at 100 %
  return { x: 100 + radius * Math.cos(angle), y: 100 - radius * Math.sin(angle) }
}

type Props = {
  fuel: number | null
  threshold: number | null
  warning: boolean
  unavailable_text: string
}

export function FuelGauge({ fuel, threshold, warning, unavailable_text }: Props) {
  const available = fuel !== null
  const fill_color = warning ? '#ffb800' : '#00ae4e'

  // Black mark across the arc where the warning starts
  const mark_inner = threshold !== null ? point_on_arc(threshold, 64) : null
  const mark_outer = threshold !== null ? point_on_arc(threshold, 96) : null

  return (
    <div className="relative mx-auto w-full max-w-[340px]">
      <svg viewBox="0 0 200 114" className="w-full">
        {/* Thick black outline, then the white track inside it */}
        <path d={ARC_PATH} fill="none" stroke="#000" strokeWidth="24" strokeLinecap="round" />
        <path d={ARC_PATH} fill="none" stroke="#fff" strokeWidth="18" strokeLinecap="round" />
        {available && (
          <path
            d={ARC_PATH}
            fill="none"
            stroke={fill_color}
            strokeWidth="18"
            strokeLinecap="round"
            pathLength={100}
            strokeDasharray="100"
            strokeDashoffset={100 - fuel}
            style={{ transition: 'stroke-dashoffset 0.7s ease, stroke 0.4s ease' }}
          />
        )}
        {available && mark_inner && mark_outer && (
          <line
            x1={mark_inner.x}
            y1={mark_inner.y}
            x2={mark_outer.x}
            y2={mark_outer.y}
            stroke="#000"
            strokeWidth="4"
            style={{ transition: 'all 0.4s ease' }}
          />
        )}
      </svg>

      <div className="absolute inset-x-0 bottom-0 flex flex-col items-center">
        {available ? (
          <>
            <span className="font-heading text-5xl font-black tracking-tight tabular-nums sm:text-6xl">
              {fuel}
              <span className="text-2xl font-extrabold sm:text-3xl"> %</span>
            </span>
            <span className="text-xs font-bold tracking-wider uppercase">Fuel level</span>
          </>
        ) : (
          <>
            <span className="font-heading text-4xl font-black text-neutral-300 sm:text-5xl">--</span>
            <span className="rounded-base border-2 border-border bg-danger px-2 py-0.5 text-xs font-bold">
              {unavailable_text}
            </span>
          </>
        )}
      </div>

      <div className="mt-2 flex justify-between px-1 text-[11px] font-bold tabular-nums">
        <span>0</span>
        <span>100</span>
      </div>
    </div>
  )
}
