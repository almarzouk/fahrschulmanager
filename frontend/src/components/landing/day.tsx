"use client";

import { useMemo, useState } from "react";
import { PlayButton, RoadStatus, TypeFilter } from "@/components/road/controls";
import { Road, clock, useDrive, type RoadLane } from "@/components/road/road";
import { useI18n } from "@/lib/i18n";

type Row = { name: string; note: string; color: string; plate?: string; bike?: boolean; lessons?: string; theory?: [number, number, string, string, number, number]; closed?: true };

/** Invented example day. Lessons are written as "start type name". */
const DAY: Row[] = [
  { name: "Jonas Weber", note: "VW Golf", color: "#0f766e", plate: "L-GP 101", lessons: "480 p Engelmann;525 p Kroll;570 h Fink;615 p Heck;660 p Horn;765 p Adler;825 o Seeger;870 p Böhme;960 e Brandt" },
  { name: "Lena Hoffmann", note: "Opel Corsa-e", color: "#1d4ed8", plate: "L-GP 103", lessons: "510 p Jahn;555 p Seiler;630 e Fröhlich;675 e Heck;780 p Schrader;840 h Brenner;885 h Bayer;1005 n Wirth" },
  { name: "Felix Wagner", note: "Yamaha MT-07", color: "#be123c", plate: "L-GP 211", bike: true, lessons: "540 p Ehlers;600 o Mohr;645 o Müller;720 p Wahl;810 p Moritz" , theory: [1080, 1170, "Fahren in der Gruppe", "Riding in a group", 9, 16] },
  { name: "Anna Becker", note: "", color: "#7c3aed", closed: true },
  { name: "Michael Schulz", note: "VW Golf", color: "#a16207", plate: "L-GP 104", lessons: "480 p Thiele;570 e Hartmann;660 p Strauß;705 p Wenzel;795 h Kunze;900 p Geisler", theory: [1080, 1170, "Verhalten bei Fahrmanövern", "Conduct in manoeuvres", 21, 24] },
];
const CODES: Record<string, string> = { p: "practice", o: "overland", h: "highway", e: "exam_prep", n: "night" };
const REST = 11 * 60 + 20;
const FROM = 7 * 60;
const TO = 20 * 60;

/** The road of the office with an example day, playable without signing in. */
export function ExampleDay() {
  const { t, locale } = useI18n();
  const [type, setType] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const drive = useDrive(FROM, TO, REST);
  const lanes = useMemo<RoadLane[]>(
    () =>
      DAY.map((row) => {
        const lessons = (row.lessons?.split(";") ?? []).map((text) => {
          const [at, code, name] = text.split(" ");
          const start = Number(at);
          const kind = CODES[code];
          return { id: `${row.name}-${at}`, start, end: start + 45, name, type: kind, tip: [name, `${t(`type.${kind}` as "type.night")}, ${clock(start)} – ${clock(start + 45)}`, `${row.note}, ${row.plate}`] };
        });
        const s = row.theory;
        return {
          key: row.name,
          label: row.name,
          short: row.name.split(" ")[1],
          note: row.closed ? undefined : row.note,
          count: lessons.length,
          bike: row.bike,
          color: row.color,
          lessons,
          theory: s ? [{ id: `${row.name}-t`, start: s[0], end: s[1], title: locale === "de" ? s[2] : s[3], taken: s[4], seats: s[5], tip: [locale === "de" ? s[2] : s[3], `${t("calendar.theory")}, ${clock(s[0])} – ${clock(s[1])}`, t("road.seats", { n: s[4], all: s[5] })] }] : [],
          closed: row.closed ? t("landing.day.closed") : undefined,
        };
      }),
    [t, locale],
  );
  const lessons = lanes.flatMap((l) => l.lessons);
  const counts = lessons.reduce<Record<string, number>>((all, l) => ({ ...all, [l.type]: (all[l.type] ?? 0) + 1 }), {});
  const lane = lanes.find((l) => [...l.lessons, ...l.theory].some((x) => x.id === open));
  const chosen = lane && [...lane.lessons, ...lane.theory].find((x) => x.id === open);
  return (
    <section className="bg-card" aria-labelledby="day">
      <div className="mx-auto max-w-[90rem] px-4 pt-6 pb-8 sm:px-6">
        <div className="road-panel !p-0">
          <header>
            <div className="min-w-0">
              <h2 id="day">{t("landing.day.title", { n: lessons.length, lanes: lanes.length })}</h2>
              <RoadStatus lanes={lanes} drive={drive} />
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <TypeFilter counts={counts} value={type} onChange={setType} />
              <PlayButton drive={drive} resettable={false} />
            </div>
          </header>
          <Road label={t("landing.day.title", { n: lessons.length, lanes: lanes.length })} lanes={lanes} from={FROM} to={TO} drive={drive} before={t("road.before")} over={t("road.over")} scrubLabel={t("road.scrub")} empty={t("road.empty")} only={type || null} onOpen={setOpen} onTheory={setOpen} />
        </div>
        <p className="mt-4 min-h-12 max-w-[80ch] text-muted-foreground" aria-live="polite">
          {chosen ? (
            <>
              <strong className="font-extrabold text-foreground">{chosen.tip.join(", ")}, {lane.label}.</strong> {t("landing.day.opened")}
            </>
          ) : t("landing.day.hint")}
        </p>
      </div>
    </section>
  );
}
