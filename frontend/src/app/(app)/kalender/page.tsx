"use client";

import { useMemo, useState } from "react";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { CalendarPlus, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/app/form";
import { PageHeader, QueryView } from "@/components/app/states";
import { BookLessonDialog } from "@/components/domain/book-dialog";
import { LessonDetailDialog, ReasonDialog, typeName } from "@/components/domain/lessons";
import { api } from "@/lib/api";
import { useMeta } from "@/lib/auth";
import { addDays, dayMonth, isoDay, minutesOfDay, startOfWeek, time, weekday } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { Lesson } from "@/lib/types";

interface CalendarData {
  lessons: Lesson[];
  theory: { id: number; starts_at: string; ends_at: string; topic: string; number: number; kind: string; instructor: { id: number; name: string }; attendees: number; capacity: number }[];
  absences: { id: number; instructor_id: number; instructor: string; starts_on: string; ends_on: string; reason: string }[];
  vehicle_blocks: { id: number; plate: string; starts_at: string; ends_at: string; kind: string }[];
}

const START = 7 * 60;
const END = 21 * 60;
const PX_PER_MIN = 0.9;

interface Placed<T> {
  item: T;
  lane: number;
}

/** Puts overlapping events side by side: each gets the first free lane. */
function layout<T extends { starts_at: string; ends_at: string }>(items: T[]): { placed: Placed<T>[]; lanes: number } {
  const sorted = [...items].sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const laneEnds: number[] = [];
  const placed = sorted.map((item) => {
    const start = new Date(item.starts_at).getTime();
    let lane = laneEnds.findIndex((end) => end <= start);
    if (lane === -1) lane = laneEnds.push(0) - 1;
    laneEnds[lane] = new Date(item.ends_at).getTime();
    return { item, lane };
  });
  return { placed, lanes: Math.max(1, laneEnds.length) };
}

function isoWeek(d: Date) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const y = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return Math.ceil(((t.getTime() - y.getTime()) / 86400000 + 1) / 7);
}

export default function CalendarPage() {
  const { t, locale } = useI18n();
  const meta = useMeta();
  const [monday, setMonday] = useState(() => startOfWeek(new Date()));
  const [instructor, setInstructor] = useState("");
  const [branch, setBranch] = useState("");
  const [detail, setDetail] = useState<Lesson | null>(null);
  const [cancel, setCancel] = useState<Lesson | null>(null);
  const [booking, setBooking] = useState<{ day?: string } | null>(null);

  const days = useMemo(() => Array.from({ length: 6 }, (_, i) => addDays(monday, i)), [monday]);
  const from = isoDay(days[0]);
  const to = isoDay(days[5]);
  const params = new URLSearchParams({ from, to });
  if (instructor) params.set("instructor_id", instructor);
  if (branch) params.set("branch_id", branch);
  const q = useQuery({
    queryKey: ["calendar", params.toString()],
    queryFn: async () => (await api<{ data: CalendarData }>(`/calendar?${params}`)).data,
    placeholderData: keepPreviousData,
  });
  const today = isoDay(new Date());

  return (
    <>
      <PageHeader
        title={t("calendar.title")}
        description={`${t("calendar.week", { n: isoWeek(monday) })} · ${dayMonth(days[0], locale)} – ${dayMonth(days[5], locale)}`}
        actions={
          <Button onClick={() => setBooking({})}>
            <CalendarPlus aria-hidden /> {t("calendar.new")}
          </Button>
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button variant="outline" size="icon" onClick={() => setMonday(addDays(monday, -7))} aria-label={t("calendar.prev")}>
          <ChevronLeft aria-hidden />
        </Button>
        <Button variant="outline" onClick={() => setMonday(startOfWeek(new Date()))}>
          {t("common.today")}
        </Button>
        <Button variant="outline" size="icon" onClick={() => setMonday(addDays(monday, 7))} aria-label={t("calendar.next")}>
          <ChevronRight aria-hidden />
        </Button>
        <NativeSelect aria-label={t("common.instructor")} className="w-48" value={instructor} onChange={(e) => setInstructor(e.target.value)}>
          <option value="">{t("calendar.all_instructors")}</option>
          {meta.data?.instructors.map((i) => (
            <option key={i.id} value={i.id}>
              {i.first_name} {i.last_name}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect aria-label={t("common.branch")} className="w-48" value={branch} onChange={(e) => setBranch(e.target.value)}>
          <option value="">{t("common.branch")}: {t("common.all")}</option>
          {meta.data?.branches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </NativeSelect>
        {q.isFetching && !q.isPending ? <span className="text-xs text-muted-foreground">{t("common.loading")}</span> : null}
      </div>

      <QueryView query={q} rows={10}>
        {(data) => {
          const byDay = (d: Date) => {
            const key = isoDay(d);
            return {
              lessons: data.lessons.filter((l) => isoDay(new Date(l.starts_at)) === key),
              theory: data.theory.filter((s) => isoDay(new Date(s.starts_at)) === key),
              absences: data.absences.filter((a) => a.starts_on <= key && a.ends_on >= key),
            };
          };
          const layouts = days.map((d) => {
            const b = byDay(d);
            return layout<{ starts_at: string; ends_at: string; lesson?: Lesson; theory?: CalendarData["theory"][number] }>([
              ...b.lessons.map((l) => ({ starts_at: l.starts_at, ends_at: l.ends_at, lesson: l })),
              ...b.theory.map((x) => ({ starts_at: x.starts_at, ends_at: x.ends_at, theory: x })),
            ]);
          });
          const cols = `3.5rem ${layouts.map((l) => `minmax(${Math.max(160, l.lanes * 120)}px, ${l.lanes}fr)`).join(" ")}`;
          return (
            <>
              {/* Desktop: week grid */}
              <div className="hidden overflow-x-auto rounded-xl border bg-card md:block">
                <div className="grid" style={{ gridTemplateColumns: cols }}>
                  <div className="border-b" />
                  {days.map((d) => (
                    <div key={d.toISOString()} className={cn("border-b border-l px-2 py-2 text-sm", isoDay(d) === today && "bg-primary/5")}>
                      <button type="button" className="font-medium hover:underline" onClick={() => setBooking({ day: isoDay(d) })} title={t("calendar.new")}>
                        {weekday(d, locale)} {dayMonth(d, locale)}
                      </button>
                      {byDay(d).absences.map((a) => (
                        <p key={a.id} className="truncate text-xs text-warning">
                          {a.instructor} {t("calendar.absent")}
                        </p>
                      ))}
                    </div>
                  ))}
                  <div className="relative" style={{ height: (END - START) * PX_PER_MIN }}>
                    {Array.from({ length: (END - START) / 60 }, (_, i) => (
                      <span key={i} className="absolute right-1 -translate-y-1/2 text-[11px] text-muted-foreground tabular-nums" style={{ top: i * 60 * PX_PER_MIN }}>
                        {String(7 + i).padStart(2, "0")}:00
                      </span>
                    ))}
                  </div>
                  {days.map((d, di) => {
                    const { placed, lanes } = layouts[di];
                    return (
                      <div key={d.toISOString()} className={cn("relative border-l", isoDay(d) === today && "bg-primary/5")} style={{ height: (END - START) * PX_PER_MIN }}>
                        {Array.from({ length: (END - START) / 60 }, (_, i) => (
                          <div key={i} className="absolute inset-x-0 border-t border-dashed border-border/70" style={{ top: i * 60 * PX_PER_MIN }} />
                        ))}
                        {placed.map(({ item, lane }) => {
                          const top = (minutesOfDay(item.starts_at) - START) * PX_PER_MIN;
                          const pos = { top, left: `calc(${(lane / lanes) * 100}% + 2px)`, width: `calc(${100 / lanes}% - 4px)` };
                          if (item.theory) {
                            const s = item.theory;
                            const h = (minutesOfDay(s.ends_at) - minutesOfDay(s.starts_at)) * PX_PER_MIN;
                            return (
                              <div key={`t${s.id}`} className="absolute overflow-hidden rounded-md border border-dashed border-primary/50 bg-primary/10 px-1.5 py-0.5 text-[11px]" style={{ ...pos, height: h }}>
                                <p className="font-semibold">{t("calendar.theory")} {s.number}</p>
                                <p className="truncate">{s.topic}</p>
                                <p className="truncate text-muted-foreground">{s.instructor.name} · {s.attendees}/{s.capacity}</p>
                              </div>
                            );
                          }
                          const l = item.lesson!;
                          const h = Math.max(l.minutes * PX_PER_MIN, 22);
                          return (
                            <button
                              key={l.id}
                              type="button"
                              onClick={() => setDetail(l)}
                              className={cn(
                                "absolute overflow-hidden rounded-md border-l-4 bg-background px-1.5 py-0.5 text-left text-[11px] leading-tight shadow-xs ring-1 ring-border transition hover:z-10 hover:shadow-md focus-visible:z-10",
                                l.status === "completed" && "bg-muted/60",
                                l.status === "late_cancelled" && "line-through opacity-60",
                              )}
                              style={{ ...pos, height: h - 2, borderLeftColor: l.instructor?.color }}
                            >
                              <span className="block truncate"><span className="font-semibold tabular-nums">{time(l.starts_at, locale)}</span> {l.student?.name}</span>
                              <span className="block truncate text-muted-foreground">
                                {typeName(l, locale)} · {l.instructor?.name.split(" ")[0]}
                                {l.vehicle ? ` · ${l.vehicle.plate}` : ""}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Mobile: agenda */}
              <div className="space-y-4 md:hidden">
                {days.map((d) => {
                  const { lessons, theory, absences } = byDay(d);
                  return (
                    <section key={d.toISOString()} className="rounded-xl border bg-card">
                      <h2 className={cn("border-b px-3 py-2 text-sm font-semibold", isoDay(d) === today && "text-primary")}>
                        {weekday(d, locale, "long")} {dayMonth(d, locale)}
                      </h2>
                      {absences.map((a) => (
                        <p key={a.id} className="px-3 pt-2 text-xs text-warning">
                          {a.instructor} {t("calendar.absent")}
                        </p>
                      ))}
                      <ul className="divide-y text-sm">
                        {[...theory.map((s) => ({ k: `t${s.id}`, at: s.starts_at, node: <span>{t("day.theory", { topic: s.topic })} · {s.instructor.name}</span> })),
                          ...lessons.map((l) => ({
                            k: `l${l.id}`,
                            at: l.starts_at,
                            node: (
                              <button type="button" className="text-left" onClick={() => setDetail(l)}>
                                <span className="mr-2 inline-block size-2 rounded-full" style={{ background: l.instructor?.color }} aria-hidden />
                                {l.student?.name} · {typeName(l, locale)} · {l.instructor?.name}
                              </button>
                            ),
                          }))]
                          .sort((a, b) => a.at.localeCompare(b.at))
                          .map((e) => (
                            <li key={e.k} className="flex gap-3 px-3 py-2">
                              <span className="w-12 shrink-0 tabular-nums text-muted-foreground">{time(e.at, locale)}</span>
                              {e.node}
                            </li>
                          ))}
                        {lessons.length + theory.length === 0 ? <li className="px-3 py-3 text-muted-foreground">–</li> : null}
                      </ul>
                    </section>
                  );
                })}
              </div>
            </>
          );
        }}
      </QueryView>

      <LessonDetailDialog
        lesson={detail}
        onClose={() => setDetail(null)}
        actions={(l) =>
          l.status === "booked" && new Date(l.starts_at) > new Date() ? (
            <Button
              variant="destructive"
              onClick={() => {
                setCancel(l);
                setDetail(null);
              }}
            >
              {t("lesson.cancel")}
            </Button>
          ) : null
        }
      />
      <ReasonDialog
        open={!!cancel}
        title={t("lesson.cancel.title")}
        confirmLabel={t("lesson.cancel")}
        path={cancel ? `/lessons/${cancel.id}/cancel` : ""}
        successText={t("lesson.cancelled")}
        onClose={() => setCancel(null)}
        invalidate={[["calendar"]]}
      />
      <BookLessonDialog open={!!booking} onClose={() => setBooking(null)} day={booking?.day} instructorId={instructor ? Number(instructor) : undefined} />
    </>
  );
}
