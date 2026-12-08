"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, ChevronLeft, ChevronRight, PenLine } from "lucide-react";
import { cn } from "cn";
import { Button, buttonVariants } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { LessonStatus } from "@/components/app/bits";
import { PageHeader, QueryView } from "@/components/app/states";
import { typeName } from "@/components/domain/lessons";
import { api } from "@/lib/api";
import { addDays, isoDay, time, weekday, date , hours } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { useNow } from "@/lib/use-now";
import type { Lesson } from "@/lib/types";

interface Day {
  date: string;
  minutes_planned: number;
  daily_max_minutes: number;
  lessons: Lesson[];
  theory: { id: number; starts_at: string; duration_minutes: number; topic: string; topic_en: string; attendees: number }[];
}

export default function MyDayPage() {
  const { t, locale } = useI18n();
  const [day, setDay] = useState(() => new Date());
  const key = isoDay(day);
  const q = useQuery({ queryKey: ["my-day", key], queryFn: async () => (await api<{ data: Day }>(`/instructor/day?date=${key}`)).data });
  const now = useNow();

  return (
    <>
      <PageHeader title={t("day.title")} description={`${weekday(day, locale, "long")}, ${date(day.toISOString(), locale)}`} />
      <div className="mb-4 flex items-center gap-2">
        <Button variant="outline" size="icon" aria-label={t("common.prev")} onClick={() => setDay(addDays(day, -1))}><ChevronLeft aria-hidden /></Button>
        <Button variant="outline" onClick={() => setDay(new Date())}>{t("common.today")}</Button>
        <Button variant="outline" size="icon" aria-label={t("common.next")} onClick={() => setDay(addDays(day, 1))}><ChevronRight aria-hidden /></Button>
      </div>
      <QueryView query={q} rows={6}>
        {(d) => {
          const items = [
            ...d.lessons.map((l) => ({ at: l.starts_at, kind: "lesson" as const, l })),
            ...d.theory.map((s) => ({ at: s.starts_at, kind: "theory" as const, s })),
          ].sort((a, b) => a.at.localeCompare(b.at));
          const pct = Math.min(100, Math.round((d.minutes_planned / d.daily_max_minutes) * 100));
          return (
            <div className="grid gap-4">
              <div className="rounded-xl border bg-card p-4">
                <p className="text-sm">{t("day.planned", { h: hours(d.minutes_planned, locale), max: hours(d.daily_max_minutes, locale) })}</p>
                <Progress value={pct} className="mt-2 h-2" aria-label={t("day.planned", { h: hours(d.minutes_planned, locale), max: hours(d.daily_max_minutes, locale) })} />
              </div>
              {items.length === 0 ? (
                <p className="rounded-xl border border-dashed px-4 py-10 text-center text-muted-foreground">{t("day.empty")}</p>
              ) : (
                <ol className="grid gap-3">
                  {items.map((it) =>
                    it.kind === "theory" ? (
                      <li key={`t${it.s.id}`} className="flex items-center gap-3 rounded-xl border border-dashed border-primary/40 bg-primary/5 p-4">
                        <BookOpen className="size-5 text-primary" aria-hidden />
                        <div className="flex-1">
                          <p className="font-medium tabular-nums">{time(it.s.starts_at, locale)} · {it.s.duration_minutes} min</p>
                          <p className="text-sm">{t("day.theory", { topic: locale === "de" ? it.s.topic : it.s.topic_en })} · {it.s.attendees}</p>
                        </div>
                      </li>
                    ) : (
                      <li key={it.l.id} className={cn("rounded-xl border bg-card p-4", it.l.status === "completed" && "opacity-80")}>
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className="text-lg font-semibold tabular-nums">{time(it.l.starts_at, locale)}–{time(it.l.ends_at, locale)}</p>
                            <p className="font-medium">{it.l.student?.name}</p>
                            <p className="text-sm text-muted-foreground">{typeName(it.l, locale)}{it.l.vehicle ? ` · ${it.l.vehicle.plate} (${it.l.vehicle.name})` : ""}</p>
                          </div>
                          <LessonStatus status={it.l.status} />
                        </div>
                        <div className="mt-3 flex gap-2">
                          {it.l.status === "booked" && new Date(it.l.starts_at).getTime() - 30 * 60_000 <= now ? (
                            <Link href={`/fahrlehrer/stunde/${it.l.id}`} className={buttonVariants({ className: "h-10 px-4" })}>
                              <PenLine aria-hidden /> {t("day.document")}
                            </Link>
                          ) : (
                            <Link href={`/fahrlehrer/stunde/${it.l.id}`} className={buttonVariants({ variant: "outline" })}>{t("day.view")}</Link>
                          )}
                          {it.l.student ? <Link href={`/fahrlehrer/schueler/${it.l.student.id}`} className={buttonVariants({ variant: "ghost" })}>{t("student.tab.progress")}</Link> : null}
                        </div>
                      </li>
                    ),
                  )}
                </ol>
              )}
            </div>
          );
        }}
      </QueryView>
    </>
  );
}
