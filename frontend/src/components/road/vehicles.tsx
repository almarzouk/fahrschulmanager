import type { CSSProperties } from "react";

/** Learner car from the side, driving to the right. The wheels turn with --turn. */
export function LearnerCar({ color, className, style }: { color: string; className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 132 60" className={className} style={{ ...style, "--car": color } as CSSProperties} aria-hidden>
      <path d="M36 9.5V6.6h2V9.5M64 9.5V6.6h2v3" fill="#1b1f24" />
      <rect x="33" y=".9" width="36" height="7.2" rx="1.6" fill="#fc0" stroke="#1b1f24" strokeWidth="1.2" />
      <text x="51" y="6.5" textAnchor="middle" fontSize="5.6" fontWeight="800" fill="#1b1f24" letterSpacing=".1">
        FAHRSCHULE
      </text>
      <path
        d="M5.5 49.5C4.6 48.5 4 47 4 45V34.5c0-3.6 1.3-6 4-7.5l9.6-12.4C20 11.4 23 9.8 27.5 9.8H67c5.8 0 9.8 1.2 14 4.4L98 27c10.5.8 19.5 2.5 25 5.2 4 2 5.5 4.6 5.5 9v5.3c0 1.8-1 3-3 3Z"
        fill="var(--car)"
      />
      <path d="M4 41h124.5v4.3c0 2.7-1 4.2-3 4.2H6.5C4.8 49 4 47 4 45Z" fill="#000" fillOpacity=".18" />
      <path d="M21.8 26.8 29.6 16c1-1.3 2-1.8 3.6-1.8h13.6v12.6Z" fill="#dfeaf2" />
      <path d="M50.2 14.2H67c4.4 0 7.4.9 10.6 3.3l12 9.3H50.2Z" fill="#dfeaf2" />
      <path d="m60 14.2-7 12.6h6.5l7-12.6Z" fill="#fff" fillOpacity=".8" />
      <path d="M48.5 14v33M85.5 27.5c1.5 6 1 13-1.5 19M23 28c-1 6 0 12 1 16" stroke="#000" strokeOpacity=".28" strokeWidth=".9" fill="none" />
      <path d="M41 31.5h5M77 31.5h5" stroke="#000" strokeOpacity=".5" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M88 24.5c2.6-1.6 6-.6 6 1.8 0 1.3-1 1.8-2.5 1.8H87Z" fill="#1b1f24" />
      <path d="M126.2 34.8c-4.6-1.4-8.7-1.5-12.2-1 1.4 2.7 4.8 4 14 4.4Z" fill="#fff" />
      <path d="M4.3 33c.4-2.6 1.6-4.5 3.6-5.8h3.3c.3 3-.8 5.5-3 7l-4 .8Z" fill="#c1121c" />
      <circle cx="29.5" cy="48" r="12.4" fill="#fff" className="car-gap" />
      <circle cx="104" cy="48" r="12.4" fill="#fff" className="car-gap" />
      <Wheel x={29.5} y={48} />
      <Wheel x={104} y={48} />
    </svg>
  );
}

function Wheel({ x, y, r = 10.6 }: { x: number; y: number; r?: number }) {
  return (
    <g className="wheel" style={{ transformOrigin: `${x}px ${y}px` }}>
      <circle cx={x} cy={y} r={r} fill="#1b1f24" />
      <circle cx={x} cy={y} r={r * 0.58} fill="#eef1f4" />
      {[0, 72, 144, 216, 288].map((a) => (
        <path key={a} d={`M${x} ${y}v${-r * 0.55}`} stroke="#6b7885" strokeWidth={r * 0.19} transform={`rotate(${a} ${x} ${y})`} />
      ))}
      <circle cx={x} cy={y} r={r * 0.17} fill="#1b1f24" />
    </g>
  );
}

/** Training motorcycle with rider, same scale as the car. */
export function LearnerBike({ color, className, style }: { color: string; className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 132 60" className={className} style={{ ...style, "--car": color } as CSSProperties} aria-hidden>
      <Wheel x={41} y={48.4} r={10.6} />
      <Wheel x={99} y={48.4} r={10.6} />
      <path d="M41 48.4 63 43M99 48.4 88.5 24.5" stroke="#1b1f24" strokeWidth="3" strokeLinecap="round" />
      <path d="M60 35h19l4 11-6 5H62l-5-7Z" fill="#535c66" />
      <path d="M62 50H46" stroke="#87919b" strokeWidth="3.6" strokeLinecap="round" />
      <path d="M38 31.5 54 30l10 1.5 4 5-8 2-22-4Z" fill="#1b1f24" />
      <path d="M63 32c2.5-5.5 7-7.5 13-7.5h11.5l2.5 7c-5 4.5-11 6.5-19 6.5-5 0-9-1.5-8-6Z" fill="var(--car)" />
      <path d="M88 24.5 84 19l-5.5-.5" stroke="#1b1f24" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <path d="M88.5 25.5c3.5-.8 6 .8 6 3.5s-2 3.6-5 3.3Z" fill="#fff" stroke="#1b1f24" strokeWidth="1" />
      <path d="M57 30.5 73 34l-3 11.5 5 1.5" stroke="#2f363d" strokeWidth="6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M52 30.5C50.5 21 56 12.5 65 11.5l6 3.5-6 16.5Z" fill="#fc0" stroke="#1b1f24" strokeWidth="1" />
      <path d="m53 20.5 14 4.8" stroke="#fff" strokeWidth="2.6" />
      <path d="M67 15.5 73 23l8-3.5" stroke="#2f363d" strokeWidth="4.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M62.5 7.5C62.5 3 66 .8 70 .8s7.5 2.7 7.5 7-3 6-6.5 6-8.5-1.5-8.5-6.3Z" fill="var(--car)" />
      <path d="M71.5 5.5h6c.3 2.2 0 3.6-.8 5l-4.7-.6c-1.3-1.6-1.3-3-.5-4.4Z" fill="#1b1f24" />
    </svg>
  );
}

/** Learner car seen from above, driving down, for the vertical road. */
export function TopCar({ color = "#2f363d", className }: { color?: string; className?: string }) {
  return (
    <svg viewBox="0 0 40 78" className={className} aria-hidden>
      <path d="M1 27h5v7H2.500Q1 34 1 32ZM39 27h-5v7h3.500q1.500 0 1.500-2Z" fill="#1b1f24" transform="translate(0 18)" />
      <path d="M8 5Q9 1 14 1h12q5 0 6 4l2.500 9q1 4 1 9v33q0 8-2.500 14-2 7-13 7T7 70q-2.500-6-2.500-14V23q0-5 1-9Z" fill={color} />
      <path d="M9.500 14Q20 9 30.500 14L29 21Q20 18 11 21Z" fill="#dfeaf2" />
      <path d="M8 57Q20 63 32 57L30 47Q20 50 10 47Z" fill="#dfeaf2" />
      <path d="M8 24.500 10 23v23l-2 6ZM32 24.500 30 23v23l2 6Z" fill="#dfeaf2" fillOpacity=".85" />
      <rect x="9.500" y="30" width="21" height="7" rx="1.500" fill="#fc0" stroke="#1b1f24" strokeWidth="1.200" />
      <path d="M7 69q3 4 7 5l-1.500-6ZM33 69q-3 4-7 5l1.500-6Z" fill="#fff" />
      <path d="M8 4.500 13 2l-.5 3L8 7ZM32 4.500 27 2l.5 3L32 7Z" fill="#c1121c" />
    </svg>
  );
}
