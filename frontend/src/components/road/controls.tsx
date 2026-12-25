"use client";

import { Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";
import { clock, countAt, type Drive, type RoadLane } from "./road";
import { TYPE_ORDER, TypeSign } from "./signs";

/** Lesson types as roadside signs; one of them can be picked. */
export function TypeFilter({ counts, value, onChange }: { counts: Record<string, number>; value: string; onChange: (code: string) => void }) {
  const { t } = useI18n();
  return (
    <div role="group" aria-label={t("lesson.type")} className="type-signs">
      {TYPE_ORDER.map((code) => (
        <button key={code} type="button" className="type-chip" aria-pressed={value === code} onClick={() => onChange(value === code ? "" : code)}>
          <TypeSign code={code} className="size-6" />
          {t(`type.${code}`)}
          <b>{counts[code] ?? 0}</b>
        </button>
      ))}
    </div>
  );
}

/** "Um 11:20 Uhr: 6 unterwegs, 23 gefahren, 33 kommen noch." */
export function RoadStatus({ lanes, drive }: { lanes: RoadLane[]; drive: Drive }) {
  const { t } = useI18n();
  const c = countAt(lanes, drive.now);
  return (
    <p className="text-muted-foreground tabular-nums">
      {t("road.status", { time: clock(drive.now), driving: c.driving, done: c.done, open: c.total - c.done - c.driving })}
      {c.theory > 0 && ` ${t("road.status.theory", { n: c.theory })}`}
    </p>
  );
}

/** Plays the day from start to end; dragging the time plate does the same by hand. */
export function PlayButton({ drive, resettable = true }: { drive: Drive; resettable?: boolean }) {
  const { t } = useI18n();
  return (
    <div className="flex gap-1.5">
      {resettable && !drive.live && !drive.playing && (
        <Button variant="ghost" onClick={drive.reset}>
          {t("road.reset")}
        </Button>
      )}
      <Button onClick={drive.toggle} className="min-w-40">
        {drive.playing ? <Pause className="fill-current" aria-hidden /> : <Play className="fill-current" aria-hidden />}
        {t(drive.playing ? "road.pause" : "road.play")}
      </Button>
    </div>
  );
}
