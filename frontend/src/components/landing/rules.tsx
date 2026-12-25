"use client";

import { useState, type CSSProperties } from "react";
import { Button } from "@/components/ui/button";
import { Choice } from "@/components/viz";
import { clock } from "@/components/road/road";
import { euro, hours } from "@/lib/format";
import { useI18n } from "@/lib/i18n";

const OPEN = 8 * 60;
const SHUT = 18 * 60;
const LIMIT = 495;
const BUSY = ["480 Engelmann", "525 Kroll", "570 Fink", "660 Horn", "705 Heck", "840 Adler", "885 Böhme", "930 Seeger", "975 Popp", "1020 Kunze"].map((x) => {
  const [at, name] = x.split(" ");
  return { a: Number(at), b: Number(at) + 45, name };
});
const CAR = { a: 10 * 60 + 15, b: 11 * 60, name: "Anna Becker" };
const hit = (x: { a: number; b: number }, a: number, b: number) => x.a < b && x.b > a;
const place = (a: number, b: number): CSSProperties => ({ left: `${((a - OPEN) / (SHUT - OPEN)) * 100}%`, width: `${((b - a) / (SHUT - OPEN)) * 100}%` });

/** German traffic signs, drawn to their real proportions. */
function NoEntry({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <circle cx="32" cy="32" r="31" fill="#fff" />
      <circle cx="32" cy="32" r="29" className="fill-destructive" />
      <rect x="12" y="26" width="40" height="12" rx="1.500" fill="#fff" />
    </svg>
  );
}
function GreenArrow({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <rect x="1" y="1" width="62" height="62" rx="7" fill="#1b1f24" />
      <path d="M12 25h22V13.500L54 32 34 50.500V39H12Z" fill="#3fae6a" />
    </svg>
  );
}
function Limit({ text, over, className }: { text: string; over: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden>
      <circle cx="60" cy="60" r="59" fill="#fff" stroke={over ? "#6b7885" : "none"} strokeWidth={over ? 2 : 0} />
      {!over && <circle cx="60" cy="60" r="48" fill="none" className="stroke-destructive" strokeWidth="14" />}
      <text x="60" y="75" textAnchor="middle" fontSize="42" fontWeight="900" letterSpacing="-2" fill={over ? "#6b7885" : "#1b1f24"}>{text}</text>
      {over && <path d="M18 88 88 18M24 95 95 24M31 101 101 31M38 106 106 38M44 110 110 44" stroke="#1b1f24" strokeWidth="2.600" />}
    </svg>
  );
}

/** Move a lesson along the day; the checks are the ones of the booking dialog. */
export function ExampleBooking() {
  const { t, locale } = useI18n();
  const [at, setAt] = useState(10 * 60 + 15);
  const [length, setLength] = useState<"45" | "90">("45");
  const minutes = Number(length);
  const start = Math.min(at, SHUT - minutes);
  const end = start + minutes;
  const booked = BUSY.length * 45;
  const lesson = BUSY.find((b) => hit(b, start, end));
  const car = hit(CAR, start, end);
  const total = booked + minutes;
  const span = (x: { a: number; b: number }) => ({ from: clock(x.a), to: clock(x.b) });
  const problem = lesson
    ? { title: t("landing.book.busy"), text: t("landing.book.busy.text", { ...span(lesson), name: lesson.name }) }
    : car
      ? { title: t("landing.book.car"), text: t("landing.book.car.text", { ...span(CAR), name: CAR.name }) }
      : total > LIMIT
        ? { title: t("landing.book.limit"), text: t("landing.book.limit.text", { h: hours(total, locale), max: hours(LIMIT, locale) }) }
        : null;
  const free = [12 * 60 + 30, 13 * 60 + 15].find((x) => x > start) ?? 12 * 60 + 30;
  return (
    <section className="flex min-w-0 flex-col" aria-labelledby="book">
      <h2 id="book" className="landing-sub">{t("landing.book.title")}</h2>
      <p className="mt-2 max-w-[56ch]">{t("landing.book.text")}</p>
      <div className="panel mt-6 flex flex-1 flex-col p-5 sm:p-7">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <Choice label={t("landing.book.length")} value={length} onChange={setLength} options={[{ value: "45", label: t("common.minutes", { n: 45 }) }, { value: "90", label: t("common.minutes", { n: 90 }) }]} />
          <span className="font-semibold text-muted-foreground">{t("day.planned", { h: hours(booked, locale), max: hours(LIMIT, locale) })}</span>
        </div>
        <div className="slotroad">
          <p>Jonas Weber</p>
          <div className="slotroad-lane">{BUSY.map((b) => <i key={b.a} data-hit={hit(b, start, end) || undefined} style={place(b.a, b.b)}><span>{b.name}</span></i>)}</div>
          <p>{t("landing.book.vehicle")}</p>
          <div className="slotroad-lane"><i data-hit={(!lesson && car) || undefined} style={place(CAR.a, CAR.b)}><span>{CAR.name.split(" ")[1]}</span></i></div>
          <div className="slotroad-new" data-ok={!problem || undefined} style={place(start, end)}><b>{clock(start)}</b></div>
          <input type="range" min={OPEN} max={SHUT - minutes} step={15} value={start} onChange={(e) => setAt(Number(e.target.value))} aria-label={t("landing.book.slider")} aria-valuetext={`${clock(start)}, ${problem ? problem.title : t("landing.book.ok")}`} />
        </div>
        <div className="mt-6 flex min-h-24 items-center gap-5" aria-live="polite">
          {problem ? <NoEntry className="size-20 shrink-0" /> : <GreenArrow className="size-20 shrink-0" />}
          <div>
            <p className="text-2xl leading-tight font-black">{problem ? problem.title : t("landing.book.ok")}</p>
            <p>{problem ? problem.text : t("landing.book.ok.text", { from: clock(start), to: clock(end) })}</p>
          </div>
        </div>
        <Button variant="outline" className="mt-6 self-start" onClick={() => { setLength("45"); setAt(free); }}>{t("landing.book.free")}</Button>
      </div>
    </section>
  );
}

const DEADLINE = 24;
const PRICE = { practice: 6500, highway: 8500 } as const;

/** Cancelling: free until the deadline of the school, after that the set share of the price is due. */
export function ExampleCancel() {
  const { t, locale } = useI18n();
  const [before, setBefore] = useState(16);
  const [type, setType] = useState<keyof typeof PRICE>("practice");
  const [share, setShare] = useState<"100" | "50">("100");
  const late = before < DEADLINE;
  const fee = late ? (PRICE[type] * Number(share)) / 100 : 0;
  return (
    <section className="flex min-w-0 flex-col" aria-labelledby="cancel">
      <h2 id="cancel" className="landing-sub">{t("landing.cancel.title")}</h2>
      <p className="mt-2 max-w-[56ch]">{t("landing.cancel.text")}</p>
      <div className="panel mt-6 flex flex-1 flex-col gap-5 p-5 sm:p-7">
        <div className="flex flex-wrap gap-3">
          <Choice label={t("lesson.type")} value={type} onChange={setType} options={[{ value: "practice", label: t("type.practice") }, { value: "highway", label: t("type.highway") }]} />
          <Choice label={t("landing.cancel.share")} value={share} onChange={setShare} options={[{ value: "100", label: "100 %" }, { value: "50", label: "50 %" }]} />
        </div>
        <div className="my-auto flex items-center gap-6">
          <Limit text={`${DEADLINE}h`} over={!late} className="size-28 shrink-0 sm:size-44" />
          <div aria-live="polite">
            <p className="text-6xl leading-none font-black tracking-tight">{euro(fee, locale)}</p>
            <p className="mt-2 text-lg leading-snug font-semibold">{t(late ? "landing.cancel.late" : "landing.cancel.free", { h: before, p: share })}</p>
          </div>
        </div>
        <div>
          <label htmlFor="before" className="flex justify-between gap-3 font-bold">
            {t("landing.cancel.slider")} <span className="tabular-nums">{t("landing.cancel.h", { h: before })}</span>
          </label>
          <div className="cancel-road">
            <span style={{ width: `${(DEADLINE / 72) * 100}%` }} />
            <input id="before" type="range" min={1} max={72} value={before} onChange={(e) => setBefore(Number(e.target.value))} />
          </div>
          <div className="flex justify-between text-sm font-semibold text-muted-foreground" aria-hidden>
            <span>1</span>
            <span style={{ marginLeft: "-28%" }}>{DEADLINE}</span>
            <span>72</span>
          </div>
        </div>
      </div>
    </section>
  );
}
