"use client";

import { useState } from "react";
import { Plus, RotateCcw } from "lucide-react";
import { Route, StationDetail, useStation, type Station, type StationKey } from "@/components/road/route";
import { Button } from "@/components/ui/button";
import { Choice } from "@/components/viz";
import { useI18n } from "@/lib/i18n";

type Cls = "B" | "A" | "BE";
/** The rules stored in the system: FahrschAusbO § 4 and § 5. */
const DUTY: Record<Cls, [StationKey, number][]> = {
  B: [["documents", 3], ["authority", 1], ["theory_basic", 12], ["theory_class", 2], ["theory_exam", 1], ["overland", 5], ["highway", 4], ["night", 3]],
  A: [["documents", 3], ["authority", 1], ["theory_basic", 12], ["theory_class", 4], ["theory_exam", 1], ["overland", 5], ["highway", 4], ["night", 3]],
  BE: [["documents", 3], ["authority", 1], ["overland", 3], ["highway", 1], ["night", 1]],
};
const START: Partial<Record<StationKey, number>> = { documents: 3, authority: 1, theory_basic: 12, theory_class: 2, theory_exam: 1, overland: 2, highway: 1 };

/** Required hours per licence class, to be ticked off one by one. */
export function ExampleWay() {
  const { t } = useI18n();
  const [cls, setCls] = useState<Cls>("B");
  const [done, setDone] = useState(START);
  const [passed, setPassed] = useState(false);
  const duties = DUTY[cls].map(([key, required]): Station => {
    const n = Math.min(required, done[key] ?? 0);
    return { key, done: n, required, ok: n >= required };
  });
  const open = duties.filter((s) => !s.ok).length;
  const stations: Station[] = [...duties, { key: "practical_exam", done: 0, required: 1, ok: passed && open === 0, text: open ? t("station.practical_exam.text", { n: open }) : t("landing.way.ready") }];
  const [station, pick] = useStation(stations);
  const change = (next: Cls) => {
    setCls(next);
    setPassed(false);
  };
  return (
    <section className="mx-auto w-full max-w-[90rem] px-4 py-16 sm:px-6" aria-labelledby="way">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-6">
        <div>
          <h2 id="way" className="landing-title">{t("landing.way.title")}</h2>
          <p className="mt-3 max-w-[60ch] text-lg">{t("landing.way.text")}</p>
        </div>
        <Choice<Cls> label={t("common.class")} value={cls} onChange={change} options={(["B", "A", "BE"] as const).map((c) => ({ value: c, label: `${t("common.class")} ${c}` }))} />
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
        <Route stations={stations} picked={station.key} onPick={pick} />
        <div className="max-lg:order-first [&>div]:rounded-xl [&>div]:bg-card">
          <StationDetail station={station}>
            {!station.ok && station.key !== "practical_exam" && (
              <Button size="lg" onClick={() => { pick(station.key); setDone((d) => ({ ...d, [station.key]: Math.min(station.required ?? 1, (d[station.key] ?? 0) + 1) })); }}>
                <Plus aria-hidden /> {t("landing.way.tick")}
              </Button>
            )}
            {station.key === "practical_exam" && !station.ok && open === 0 && <Button size="lg" onClick={() => setPassed(true)}>{t("landing.way.pass")}</Button>}
            {station.ok && station.key !== "practical_exam" && open > 0 && <Button size="lg" variant="outline" onClick={() => pick(stations.find((s) => !s.ok)!.key)}>{t("landing.way.next")}</Button>}
            {(open === 0 || passed) && <Button size="lg" variant="ghost" onClick={() => { setDone(START); setPassed(false); pick("overland"); }}><RotateCcw aria-hidden /> {t("landing.way.again")}</Button>}
          </StationDetail>
        </div>
      </div>
    </section>
  );
}
