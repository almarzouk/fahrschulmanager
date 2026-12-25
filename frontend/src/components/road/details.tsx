import type { CSSProperties } from "react";
import { cn } from "cn";
import { LearnerBike, LearnerCar } from "./vehicles";

/** License class on a white plate. */
export function ClassPlate({ code, className }: { code: string; className?: string }) {
  return <span className={cn("class-plate", className)}>{code}</span>;
}

/** Number plate. */
export function NumberPlate({ plate, className }: { plate: string; className?: string }) {
  return (
    <span className={cn("kfz", className)}>
      <span>{plate}</span>
    </span>
  );
}

/** Countdown beacon as before a level crossing: one red stripe per dunning level. */
export function Beacon({ level, className }: { level: number; className?: string }) {
  return (
    <svg viewBox="0 0 28 68" className={className} aria-hidden>
      <path d="M11 60h6v8h-6z" fill="#8b96a0" />
      <rect x="1" y="1" width="26" height="60" rx="4" fill="#fff" stroke="#1b1f24" strokeWidth="2" />
      {Array.from({ length: Math.min(3, level) }, (_, i) => (
        <path key={i} d={`M4.5 ${51 - i * 16}v-8.5l19-7v8.5z`} fill="var(--destructive)" />
      ))}
    </svg>
  );
}

// Colour of the inspection sticker by year; the six colours repeat.
const STICKER = ["#c79a6b", "#f29bb4", "#7fc36b", "#f7a13d", "#63aee8", "#ffd21f"];

/** Inspection sticker as on German number plates: the month that is due stands on top, the year in the middle. */
export function InspectionSticker({ due, className }: { due: string; className?: string }) {
  const [year, month] = due.split("-").map(Number);
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden>
      <circle cx="40" cy="40" r="39" fill={STICKER[year % 6]} stroke="#1b1f24" strokeWidth="2" />
      <g transform={`rotate(${month * 30} 40 40)`}>
        <path d="M27.8 2.3A39 39 0 0 1 52.2 2.3L47.5 17.5A23.5 23.5 0 0 0 32.5 17.5Z" fill="#1b1f24" />
        {Array.from({ length: 12 }, (_, i) => (
          <text key={i} x="40" y="14.5" textAnchor="middle" fontSize="10.5" fontWeight="800" fill={i === 0 ? "#fff" : "#1b1f24"} transform={`rotate(${-i * 30} 40 40)`}>
            {i || 12}
          </text>
        ))}
      </g>
      <circle cx="40" cy="40" r="20.5" fill="#fff" fillOpacity=".55" stroke="#1b1f24" strokeWidth="1.4" />
      <text x="40" y="48" textAnchor="middle" fontSize="22" fontWeight="900" fill="#1b1f24">
        {String(year % 100).padStart(2, "0")}
      </text>
    </svg>
  );
}

/** Seats of a classroom, taken ones are dark. */
export function Seats({ taken, seats, className }: { taken: number; seats: number; className?: string }) {
  return (
    <span className={cn("seats seats-lg", className)} aria-hidden>
      {Array.from({ length: Math.min(36, seats) }, (_, i) => (
        <i key={i} data-on={i < taken || undefined} />
      ))}
    </span>
  );
}

/** Strip of road at the foot of a card. The vehicle pulls away when the card is pointed at. */
export function CarLane({ color, bike }: { color: string; bike?: boolean }) {
  const Vehicle = bike ? LearnerBike : LearnerCar;
  return (
    <span className="car-lane" aria-hidden>
      <Vehicle color={color} />
    </span>
  );
}

const FROM = 6 * 60;
const TO = 21 * 60;
const minutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

/** Working hours of one day on a piece of road from 6 to 21 h. */
export function HoursLane({ slots }: { slots: { starts_at: string; ends_at: string }[] }) {
  return (
    <span className="hours-lane" aria-hidden>
      {slots.map((s) => (
        <i key={s.starts_at} style={{ "--s": ((minutes(s.starts_at) - FROM) / (TO - FROM)) * 100, "--w": ((minutes(s.ends_at) - minutes(s.starts_at)) / (TO - FROM)) * 100 } as CSSProperties} />
      ))}
    </span>
  );
}
