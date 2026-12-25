"use client";

import { useState } from "react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { useWidth } from "@/components/viz";
import { useI18n } from "@/lib/i18n";
import type { MessageKey } from "@/lib/messages/de";
import { Rail } from "./rail";
import { LearnerCar } from "./vehicles";

export type StationKey = "documents" | "authority" | "theory_basic" | "theory_class" | "theory_exam" | "overland" | "highway" | "night" | "practical_exam";

export interface Station {
  key: StationKey;
  done: number;
  /** Null: the instructor decides, there is no fixed number. */
  required: number | null;
  ok: boolean;
  /** Agreed but not driven yet. */
  booked?: number;
  /** Where to go for the next step. */
  action?: { href: string; label: string };
  /** What is missing or already agreed. */
  text?: string;
}

const COLOR: Record<StationKey, string> = {
  documents: "#fff",
  authority: "#fff",
  theory_basic: "var(--sign)",
  theory_class: "var(--sign)",
  theory_exam: "var(--sign)",
  overland: "var(--t-overland)",
  highway: "var(--t-highway)",
  night: "var(--t-night)",
  practical_exam: "var(--sign)",
};

/** The sign of a station: coloured once it is passed, a white plate in the same colour before that. */
export function StationSign({ station, ok, className }: { station: StationKey; ok: boolean; className?: string }) {
  const color = COLOR[station];
  const dark = color.startsWith("var(--t");
  const ink = ok && dark ? "#fff" : dark ? color : "#1b1f24";
  const face = ok ? color : "#fff";
  const rim = dark ? color : "#1b1f24";
  const line = { fill: "none", stroke: ink, strokeWidth: 4, strokeLinecap: "round", strokeLinejoin: "round" } as const;
  return (
    <span className={`station-sign ${className ?? ""}`} aria-hidden>
      <svg viewBox="0 0 64 64">
        {station === "practical_exam" ? (
          <>
            <rect x="11" y="11" width="42" height="42" rx="6" transform="rotate(45 32 32)" fill="#1b1f24" />
            <rect x="13" y="13" width="38" height="38" rx="4.500" transform="rotate(45 32 32)" fill="#fff" />
            <rect x="18" y="18" width="28" height="28" rx="2.500" transform="rotate(45 32 32)" fill={ok ? "var(--sign)" : "#e2e7eb"} />
            <rect x="20" y="24.500" width="24" height="15.500" rx="2" fill="#fff" stroke="#1b1f24" strokeWidth="2.200" />
            <path d="M23.500 29h5v6.500h-5ZM32 30h8M32 34.500h6" stroke="#1b1f24" strokeWidth="2" fill="none" />
          </>
        ) : (
          <>
            <rect x="1" y="1" width="62" height="62" rx="9" fill={face} />
            <rect x="3" y="3" width="58" height="58" rx="7" fill="none" stroke={rim} strokeWidth={ok ? 2 : 4} />
            {ok && dark && <rect x="4.500" y="4.500" width="55" height="55" rx="6" fill="none" stroke="#fff" strokeWidth="2" />}
            {station === "documents" && (
              <>
                <path d="M20 13h17l8 8v30H20Z" {...line} strokeWidth="3.500" />
                <path d="M26 28h13M26 35h13M26 42h8" {...line} strokeWidth="3" />
              </>
            )}
            {station === "authority" && <path d="M13 28 32 15l19 13ZM17 48h30M21 29v18M32 29v18M43 29v18" {...line} strokeWidth="3.500" />}
            {(station === "theory_basic" || station === "theory_class") && (
              <>
                <path d="M32 21c-5-4-11-5-18-4v27c7-1 13 0 18 4 5-4 11-5 18-4V17c-7-1-13 0-18 4Zm0 0v27" {...line} strokeWidth="3.500" />
                {station === "theory_class" && <path d="M38.500 26.500c2-.6 4-.8 6-.7M38.500 33.500c2-.6 4-.8 6-.7" {...line} strokeWidth="3" />}
              </>
            )}
            {station === "theory_exam" && (
              <>
                <rect x="13" y="16" width="38" height="25" rx="2.500" {...line} strokeWidth="3.500" />
                <path d="m24 28.500 5.500 5.500L41 23M25 49h14" {...line} />
              </>
            )}
            {station === "overland" && <path d="M12 47c10 0 8-15 20-15s10-15 20-15" {...line} strokeWidth="6.500" />}
            {station === "highway" && <path d="M23 50 27 14M41 50 37 14M13 25h38M18 25l-2.500 7M46 25l2.500 7" {...line} strokeWidth="4.800" strokeLinecap="butt" />}
            {station === "night" && <path d="M38 14a19 19 0 1 0 13 25.500A16.500 16.500 0 0 1 38 14Z" fill={ink} />}
          </>
        )}
      </svg>
      {ok && (
        <svg viewBox="0 0 26 26" className="tick">
          <circle cx="13" cy="13" r="12" fill="var(--success)" stroke="#fff" strokeWidth="2" />
          <path d="m7.500 13.400 3.700 3.700 7.300-7.800" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </span>
  );
}

const share = (s: Station) => (s.ok ? 1 : s.required ? Math.min(0.94, s.done / s.required) : 0);
const HEIGHT = 280;
const STEPS = 18;

/** The way to the driving test: one station per duty, painted as far as the learner has come. */
export function Route({ stations, picked, onPick }: { stations: Station[]; picked: StationKey; onPick: (key: StationKey) => void }) {
  const { t } = useI18n();
  const [ref, width] = useWidth<HTMLDivElement>(1200);
  const gap = width / (stations.length + 0.15);
  const at = (i: number) => gap * (i + 0.62);
  const wave = (x: number) => 236 + Math.sin((x / width) * Math.PI * 5) * 16;
  const line = (a: number, b: number) => Array.from({ length: STEPS + 1 }, (_, i) => { const x = a + ((b - a) * i) / STEPS; return `${i ? "L" : "M"}${x.toFixed(1)} ${wave(x).toFixed(1)}`; }).join("");
  const whole = Array.from({ length: 121 }, (_, i) => { const x = (width * i) / 120; return `${i ? "L" : "M"}${x.toFixed(1)} ${wave(x).toFixed(1)}`; }).join("");
  const next = stations.findIndex((s) => !s.ok);
  const segment = (i: number) => [i ? at(i - 1) : 0, at(i)] as const;
  const [a, b] = segment(next < 0 ? stations.length - 1 : next);
  const x = next < 0 ? at(stations.length - 1) : Math.max(104, a + (b - a) * share(stations[next]));
  const y = wave(x) - 14;
  const angle = (Math.atan2(wave(x) - wave(x - 70), 70) * 180) / Math.PI;
  return (
    <>
      <div className="route max-lg:hidden" ref={ref} style={{ height: HEIGHT }}>
        <svg width={width} height={HEIGHT} aria-hidden>
          <path d={whole} className="route-kerb" />
          <path d={whole} className="route-road" />
          {stations.map((s, i) => {
            const [from, to] = segment(i);
            return share(s) > 0 && <path key={s.key} d={line(from, from + (to - from) * share(s) + (s.ok ? 0.6 : 0))} className="route-paint" />;
          })}
          <path d={whole} className="route-dash" />
        </svg>
        {stations.map((s, i) => (
          <button key={s.key} type="button" className="station" aria-pressed={picked === s.key} onClick={() => onPick(s.key)} style={{ left: at(i), bottom: HEIGHT - wave(at(i)) + 21 }}>
            <StationSign station={s.key} ok={s.ok} />
            <span className="station-plate">
              {t(`station.${s.key}`)}
              <small>{stationState(s, t)}</small>
            </span>
          </button>
        ))}
        <span className="route-car" style={{ transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${angle.toFixed(2)}deg)` }}>
          <LearnerCar color="#b8121b" />
        </span>
      </div>
      <ol className="stops lg:hidden">
        {stations.map((s, i) => (
          <li key={s.key}>
            <Rail fill={share(s)} car={i === (next < 0 ? stations.length - 1 : next)} color="#b8121b" />
            <button type="button" aria-pressed={picked === s.key} onClick={() => onPick(s.key)} className="flex min-h-[86px] items-center gap-4 text-left">
              <StationSign station={s.key} ok={s.ok} />
              <span className="min-w-0 flex-1">
                <span className="block text-lg leading-tight font-extrabold">{t(`station.${s.key}`)}</span>
                <span className="text-muted-foreground">{stationState(s, t)}</span>
              </span>
            </button>
          </li>
        ))}
      </ol>
    </>
  );
}

type T = (key: MessageKey, vars?: Record<string, string | number>) => string;
function stationState(s: Station, t: T) {
  if (s.ok) return t("station.done");
  if (s.required && s.required > 1) return t("station.count", { n: s.done, all: s.required });
  return t("station.open");
}

/** What the chosen station still needs, and the way to it. */
export function StationDetail({ station, children }: { station: Station; children?: React.ReactNode }) {
  const { t } = useI18n();
  const missing = station.ok || station.required === null ? 0 : Math.max(0, station.required - station.done);
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-4 rounded-lg bg-muted p-5" aria-live="polite">
      <StationSign station={station.key} ok={station.ok} className="max-sm:hidden" />
      <div className="min-w-0 flex-1 basis-64">
        <h3 className="text-2xl leading-tight font-black">
          {t(`station.${station.key}`)}
          {station.required !== null && station.required > 1 && <span className="ml-2 font-bold text-muted-foreground">{t("station.count", { n: Math.min(station.done, station.required), all: station.required })}</span>}
        </h3>
        <p className="mt-1">{station.ok ? t("station.ok") : (station.text ?? (station.required === null ? t("progress.judgement") : station.required === 1 ? t("station.missing.one") : t("station.missing", { n: missing })))}</p>
        {station.required !== null && station.required > 1 && (
          <div className="pips mt-3" aria-hidden>
            {Array.from({ length: station.required }, (_, i) => (
              <i key={i} data-on={i < station.done ? "done" : i < station.done + (station.booked ?? 0) ? "booked" : undefined} />
            ))}
          </div>
        )}
      </div>
      {children}
      {!station.ok && station.action && (
        <Link href={station.action.href} className={buttonVariants({ size: "lg" })}>
          {station.action.label}
        </Link>
      )}
    </div>
  );
}

/** Keeps the choice; until somebody clicks, the first open station is shown. */
export function useStation(stations: Station[]) {
  const [picked, setPicked] = useState<StationKey | null>(null);
  const current = stations.find((s) => s.key === picked) ?? stations.find((s) => !s.ok) ?? stations[stations.length - 1];
  return [current, setPicked] as const;
}
