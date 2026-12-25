"use client";

import { useCallback } from "react";
import { date, minutesOfDay } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { MessageKey } from "@/lib/messages/de";
import type { CalendarData, Lesson } from "@/lib/types";
import { clock, type RoadLesson, type RoadTheory } from "./road";

const span = (a: number, b: number) => `${clock(a)} – ${clock(b)}`;

/** Turns records of the API into what the road draws, in the language of the page. */
export function useRoadData() {
  const { t, locale } = useI18n();

  const lesson = useCallback(
    (l: Lesson): RoadLesson => {
      const start = minutesOfDay(l.starts_at);
      const end = minutesOfDay(l.ends_at);
      const name = l.student?.name ?? l.instructor?.name ?? "";
      const type = l.type ? (locale === "de" ? l.type.name_de : l.type.name_en) : "";
      return {
        id: String(l.id),
        start,
        end,
        name: name.split(" ").at(-1) ?? "",
        type: l.type?.code ?? "practice",
        lost: l.status === "late_cancelled",
        tip: [name, `${type}, ${span(start, end)}`, ...(l.vehicle ? [`${l.vehicle.name}, ${l.vehicle.plate}`] : []), ...(l.status === "booked" ? [] : [t(`lesson.status.${l.status}`)])],
      };
    },
    [t, locale],
  );

  const theory = useCallback(
    (s: { id: number; starts_at: string; ends_at: string; topic: string; attendees: number; capacity: number }): RoadTheory => {
      const start = minutesOfDay(s.starts_at);
      const end = minutesOfDay(s.ends_at);
      return { id: String(s.id), start, end, title: s.topic, taken: s.attendees, seats: s.capacity, tip: [s.topic, `${t("calendar.theory")}, ${span(start, end)}`, t("road.seats", { n: s.attendees, all: s.capacity })] };
    },
    [t],
  );

  const absence = useCallback((a: Pick<CalendarData["absences"][number], "reason" | "ends_on">) => `${t(`instructors.absence.${a.reason}` as MessageKey)}, ${t("road.until", { date: date(a.ends_on, locale) })}`, [t, locale]);

  return { lesson, theory, absence };
}
