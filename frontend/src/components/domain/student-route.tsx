"use client";

import { Route, StationDetail, useStation, type Station, type StationKey } from "@/components/road/route";
import { Pill } from "@/components/app/bits";
import { useI18n } from "@/lib/i18n";
import type { Progress } from "@/lib/types";

export const STATIONS: StationKey[] = ["documents", "authority", "theory_basic", "theory_class", "theory_exam", "overland", "highway", "night"];

/** The route to the driving test as the office and the instructor see it: the same stations, without steps to take. */
export function StudentRoute({ progress, passed }: { progress: Progress; passed: boolean }) {
  const { t } = useI18n();
  const { items, ready_for_practical, ready_for_theory, theory_passed } = progress.readiness;
  const duties = STATIONS.flatMap((key): Station[] => {
    const item = items.find((i) => i.key === key);
    return !item || item.required === 0 ? [] : [{ key, done: item.done, required: item.required, ok: item.ok }];
  });
  const open = duties.filter((s) => !s.ok).length;
  const stations: Station[] = [...duties, { key: "practical_exam", done: 0, required: 1, ok: passed, text: ready_for_practical ? t("station.practical_exam.all") : t("station.practical_exam.text", { n: open }) }];
  const [station, pick] = useStation(stations);
  return (
    <section className="panel road-panel" aria-labelledby="route">
      <header>
        <div>
          <h2 id="route">{t("route.staff")}</h2>
          <p className="text-muted-foreground">{t("route.note", { n: stations.filter((s) => s.ok).length, all: stations.length })}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {ready_for_theory && !theory_passed && <Pill tone="green">{t("progress.ready_theory")}</Pill>}
          {ready_for_practical && !passed && <Pill tone="green">{t("progress.ready_practical")}</Pill>}
        </div>
      </header>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
        <Route stations={stations} picked={station.key} onPick={pick} />
        <div className="max-lg:order-first"><StationDetail station={station} /></div>
      </div>
    </section>
  );
}
