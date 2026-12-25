"use client";

import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { cx } from "@/components/viz";
import { useNow } from "@/components/viz/core";
import { minutesOfDay } from "@/lib/format";
import { typeColor, TypeSign } from "./signs";
import { LearnerBike, LearnerCar } from "./vehicles";

/** All times are minutes of the day. */
export interface RoadLesson {
  id: string;
  start: number;
  end: number;
  /** Printed on the dash. */
  name: string;
  type: string;
  /** Lines of the read-out, the first one is the headline. */
  tip: string[];
  /** Cancelled too late: the time stays blocked, nobody drives. */
  lost?: boolean;
}
export interface RoadTheory {
  id: string;
  start: number;
  end: number;
  title: string;
  taken: number;
  seats: number;
  tip: string[];
}
export interface RoadLane {
  key: string;
  label: string;
  /** Used on phones, where the signs are small. */
  short?: string;
  note?: string;
  /** Paint of the learner car. */
  color?: string;
  /** Number on the sign. */
  count?: number;
  bike?: boolean;
  lessons: RoadLesson[];
  theory: RoadTheory[];
  /** Why the lane is closed. */
  closed?: string;
  /** Own time for this lane, for roads whose lanes are days: past days are driven, coming days are not. Only today has a car. */
  at?: number;
}

export const clock = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(Math.floor(minutes % 60)).padStart(2, "0")}`;

const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * The clock of a road: follows the real time, can be dragged, and can play the whole day.
 * `rest` is where the clock stands when nobody touches it; without it the real time of day is used.
 */
export function useDrive(from: number, to: number, rest?: number) {
  const ms = useNow(20_000);
  const real = rest ?? (ms === null ? null : minutesOfDay(new Date(ms).toISOString()));
  const home = real === null ? from : Math.min(to, Math.max(from, real));
  const [hand, setHand] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const frame = useRef(0);
  const started = useRef(false);

  const run = useCallback((a: number, b: number, duration: number, ease: boolean, done: () => void) => {
    cancelAnimationFrame(frame.current);
    const begin = performance.now();
    const step = (t: number) => {
      const p = Math.min(1, Math.max(0, (t - begin) / duration));
      setHand(a + (b - a) * (ease ? 1 - (1 - p) ** 3 : p));
      if (p < 1) frame.current = requestAnimationFrame(step);
      else done();
    };
    frame.current = requestAnimationFrame(step);
  }, []);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  // On arrival the cars drive from the start of the day to where they are now.
  useEffect(() => {
    if (real === null || started.current) return;
    started.current = true;
    if (still() || home - from < 30) return;
    run(from, home, 1600, true, () => setHand(null));
  }, [real, home, from, run]);

  const stop = () => {
    cancelAnimationFrame(frame.current);
    setPlaying(false);
  };
  return {
    now: hand ?? home,
    real,
    live: hand === null,
    playing,
    set: (minutes: number) => {
      stop();
      setHand(minutes);
    },
    reset: () => {
      stop();
      setHand(null);
    },
    toggle: () => {
      if (playing) return stop();
      const at = hand ?? home;
      const start = at >= to - 5 ? from : at;
      setPlaying(true);
      run(start, to, still() ? 1 : ((to - start) / (to - from)) * 16_000, false, () => {
        setPlaying(false);
        setHand(null);
      });
    },
  };
}
export type Drive = ReturnType<typeof useDrive>;

/** Opening hours of the picture: whole hours around everything that happens. */
export function spanOf(lanes: RoadLane[], least: [number, number] = [8 * 60, 19 * 60]): [number, number] {
  const all = lanes.flatMap((l) => [...l.lessons, ...l.theory]);
  // The cars wait behind the first lesson, so the road starts a little earlier.
  return [Math.floor((Math.min(least[0], ...all.map((x) => x.start)) - 45) / 60) * 60, Math.ceil(Math.max(least[1], ...all.map((x) => x.end)) / 60) * 60];
}

type Tip = { x: number; y: number; lines: string[] };
type Show = (el: HTMLElement | null, lines?: string[]) => void;

const Lane = memo(function Lane({ lane, only, onOpen, onTheory, sign, show, stop, onStop, empty }: { lane: RoadLane; only: string | null; onOpen: (id: string) => void; onTheory?: (id: string) => void; sign: ReactNode; show: Show; stop: boolean; onStop: (id: string) => void; empty: string }) {
  const driven = lane.lessons.filter((l) => !l.lost);
  const first = Math.min(...driven.map((l) => l.start));
  const last = Math.max(...driven.map((l) => l.end));
  const parked = lane.at !== undefined;
  const Vehicle = lane.bike ? LearnerBike : LearnerCar;
  const hover = (lines: string[]) => ({
    onPointerEnter: (e: React.PointerEvent<HTMLElement>) => e.pointerType === "mouse" && show(e.currentTarget, lines),
    onPointerLeave: () => show(null),
    onBlur: () => show(null),
  });
  return (
    <li className="road-lane" style={{ ...(lane.at !== undefined && { "--now": lane.at }), ...(parked || driven.length === 0 ? { "--a": 0, "--b": 0 } : { "--a": first, "--b": last }) } as CSSProperties}>
      <div className="road-post">{sign}</div>
      <div className="road-track">
        <div className="road-strip" />
        {lane.lessons.map((l) => (
          <span key={`s${l.id}`}>
            {l.type !== "practice" && !(only && only !== l.type) && (
              <i className="road-type" style={{ "--s": l.start } as CSSProperties}>
                <TypeSign code={l.type} />
              </i>
            )}
          </span>
        ))}
        {lane.lessons.map((l, i) => (
          <button
            key={l.id}
            type="button"
            className="road-lesson"
            data-off={Boolean(only && only !== l.type)}
            data-lost={l.lost || undefined}
            tabIndex={stop && i === 0 ? 0 : -1}
            aria-label={l.tip.join(", ")}
            style={{ "--s": l.start, "--e": l.end, "--paint": l.type === "practice" ? "var(--sign)" : typeColor(l.type), "--on": l.type === "practice" ? "var(--foreground)" : "#fff" } as CSSProperties}
            onClick={() => onOpen(l.id)}
            {...hover(l.tip)}
            onFocus={(e) => {
              onStop(lane.key);
              if (e.currentTarget.matches(":focus-visible")) show(e.currentTarget, l.tip);
            }}
          >
            <span>{l.name}</span>
            {/* The painted copy comes from CSS, so the name stands in the markup only once. */}
            <span className="road-paint" data-name={l.name} aria-hidden />
          </button>
        ))}
        {lane.theory.map((s) => (
          <button key={s.id} type="button" className="road-theory" aria-label={s.tip.join(", ")} style={{ "--s": s.start, "--e": s.end } as CSSProperties} onClick={() => onTheory?.(s.id)} {...hover(s.tip)} onFocus={(e) => e.currentTarget.matches(":focus-visible") && show(e.currentTarget, s.tip)}>
            <span className="seats" aria-hidden>
              {Array.from({ length: Math.min(36, s.seats) }, (_, i) => (
                <i key={i} data-on={i < s.taken || undefined} />
              ))}
            </span>
            <p>{s.title}</p>
          </button>
        ))}
        {lane.closed ? (
          <div className="road-closed">
            <span className="barrier" style={{ left: 12 }} aria-hidden />
            <p>{lane.closed}</p>
            <span className="barrier" style={{ left: "46%" }} aria-hidden />
            <span className="barrier" style={{ right: 12 }} aria-hidden />
          </div>
        ) : driven.length > 0 ? (
          !parked && (
            <span className="road-car">
              <Vehicle color={lane.color ?? "#2f363d"} />
            </span>
          )
        ) : (
          lane.theory.length + lane.lessons.length === 0 && <p className="road-empty">{empty}</p>
        )}
      </div>
    </li>
  );
});

interface RoadProps {
  label: string;
  lanes: RoadLane[];
  from: number;
  to: number;
  drive: Drive;
  /** Texts on the time plate while the real time is before the first or after the last hour. */
  before: string;
  over: string;
  scrubLabel: string;
  empty: string;
  /** Only this lesson type keeps its colour. */
  only?: string | null;
  onOpen: (id: string) => void;
  onTheory?: (id: string) => void;
  /** Makes the signs buttons. */
  onLane?: (key: string) => void;
  laneHint?: string;
  /** Lane whose sign is shown as chosen. */
  picked?: string;
  /** Lanes with their own time have no common now line. */
  line?: boolean;
  busy?: boolean;
}

/** One lane per row, lessons as road markings that are painted as the learner car passes. */
export function Road({ label, lanes, from, to, drive, before, over, scrubLabel, empty, only = null, onOpen, onTheory, onLane, laneHint, picked, line = true, busy }: RoadProps) {
  const root = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<Tip | null>(null);
  const [stop, setStop] = useState<string | null>(null);
  const current = lanes.some((l) => l.key === stop && l.lessons.length) ? stop : lanes.find((l) => l.lessons.length)?.key;
  const hours = Array.from({ length: (to - from) / 60 + 1 }, (_, i) => from + i * 60);
  const outside = !drive.live || drive.real === null ? null : drive.real > to ? over : drive.real < from ? before : null;
  const share = (drive.now - from) / (to - from);

  const show = useCallback<Show>((el, lines) => {
    if (!el || !lines || !root.current) return setTip(null);
    const a = el.getBoundingClientRect();
    const b = root.current.getBoundingClientRect();
    setTip({ x: Math.min(b.width - 135, Math.max(135, a.left - b.left + a.width / 2)), y: a.top - b.top, lines });
  }, []);

  // Phones see a part of the day only: start where the cars are.
  const centred = useRef(false);
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el || centred.current || drive.real === null) return;
    centred.current = true;
    const wide = el.scrollWidth - el.clientWidth;
    if (wide > 0) el.scrollLeft = Math.max(0, ((Math.min(to, Math.max(from, drive.real)) - from) / (to - from)) * (el.scrollWidth - 116) - (el.clientWidth - 116) * 0.55);
  }, [drive.real, from, to]);

  // One tab stop for all lessons, arrow keys move along the lane and to the lane above or below.
  const move = (e: KeyboardEvent) => {
    const here = document.activeElement as HTMLElement;
    if (!here?.classList.contains("road-lesson")) return;
    const rows = [...(root.current?.querySelectorAll(".road-lane") ?? [])].map((r) => [...r.querySelectorAll<HTMLElement>(".road-lesson")]).filter((r) => r.length);
    const r = rows.findIndex((row) => row.includes(here));
    const c = rows[r].indexOf(here);
    let next: HTMLElement | undefined;
    if (e.key === "ArrowRight") next = rows[r][c + 1];
    else if (e.key === "ArrowLeft") next = rows[r][c - 1];
    else if (e.key === "Home") next = rows[r][0];
    else if (e.key === "End") next = rows[r][rows[r].length - 1];
    else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      const row = rows[r + (e.key === "ArrowDown" ? 1 : -1)];
      const x = here.getBoundingClientRect().left;
      next = row?.reduce((best, el) => (Math.abs(el.getBoundingClientRect().left - x) < Math.abs(best.getBoundingClientRect().left - x) ? el : best));
    } else return;
    e.preventDefault();
    next?.focus();
    next?.scrollIntoView({ block: "nearest", inline: "nearest" });
  };

  return (
    <div className="road" data-days={!line || undefined} ref={root} onKeyDown={move}>
      <div className="road-scroll" ref={scroller} onScroll={() => setTip(null)}>
        <div className="road-body" style={{ "--from": from, "--to": to, "--now": Math.round(drive.now * 10) / 10 } as CSSProperties}>
          <div className="road-axis">
            {hours.map((h) => (
              <span key={h} style={{ left: `${((h - from) / (to - from)) * 100}%`, visibility: line && Math.abs(h - drive.now) < ((to - from) / 1100) * 48 ? "hidden" : undefined }} aria-hidden>
                {h / 60}
              </span>
            ))}
            {line && (
              <input
                type="range"
                className="road-scrub"
                min={from}
                max={to}
                step={5}
                value={Math.round(drive.now / 5) * 5}
                aria-label={scrubLabel}
                aria-valuetext={outside ?? clock(drive.now)}
                onChange={(e) => drive.set(Number(e.target.value))}
              />
            )}
          </div>
          <ul className={cx("road-lanes", busy && "vz-busy")} aria-label={label}>
            {lanes.map((lane) => (
              <Lane
                key={lane.key}
                lane={lane}
                only={only}
                onOpen={onOpen}
                onTheory={onTheory}
                show={show}
                stop={lane.key === current}
                onStop={setStop}
                empty={empty}
                sign={<LaneSign lane={lane} onLane={onLane} hint={laneHint} picked={picked === lane.key} />}
              />
            ))}
          </ul>
          {line && (
            <div className="road-now" data-edge={share > 0.96 ? "end" : share < 0.03 ? "start" : undefined} aria-hidden>
              <b>{outside ?? clock(drive.now)}</b>
            </div>
          )}
        </div>
      </div>
      {tip && (
        <div className="road-tip" style={{ left: tip.x, top: tip.y }} aria-hidden>
          {tip.lines.map((l, i) => (i ? <span key={i} className="block">{l}</span> : <b key={i}>{l}</b>))}
        </div>
      )}
    </div>
  );
}

function LaneSign({ lane, onLane, hint, picked }: { lane: RoadLane; onLane?: (key: string) => void; hint?: string; picked: boolean }) {
  const body = (
    <>
      <span>
        {lane.short ? <span className="road-short">{lane.short}</span> : null}
        <span className={lane.short ? "road-long" : undefined}>{lane.label}</span>
        {lane.note && <small>{lane.note}</small>}
      </span>
      {lane.count !== undefined && <b>{lane.count}</b>}
    </>
  );
  return onLane ? (
    <button type="button" className="signpost road-sign" title={hint} aria-pressed={picked} onClick={() => onLane(lane.key)}>
      {body}
    </button>
  ) : (
    <span className="signpost road-sign">{body}</span>
  );
}

/** What is going on at the chosen time. */
export function countAt(lanes: RoadLane[], now: number) {
  const lessons = lanes.flatMap((l) => l.lessons).filter((l) => !l.lost);
  return {
    total: lessons.length,
    driving: lessons.filter((l) => l.start <= now && l.end > now).length,
    done: lessons.filter((l) => l.end <= now).length,
    theory: lanes.flatMap((l) => l.theory).filter((s) => s.start <= now && s.end > now).length,
  };
}
