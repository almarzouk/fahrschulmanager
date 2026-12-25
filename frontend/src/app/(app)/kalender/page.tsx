"use client";

import { useCallback, useMemo, useState, type CSSProperties } from "react";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { CalendarPlus } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Stepper } from "@/components/app/filters";
import { NativeSelect } from "@/components/app/form";
import { PageHeader, QueryView } from "@/components/app/states";
import { BookLessonDialog } from "@/components/domain/book-dialog";
import { LessonDetailDialog, ReasonDialog, typeName } from "@/components/domain/lessons";
import { useUrlState } from "@/components/viz";
import { clock } from "@/components/road/road";
import { TypeSign } from "@/components/road/signs";
import { Seats } from "@/components/road/details";
import { api } from "@/lib/api";
import { useMeta } from "@/lib/auth";
import { addDays, dayMonth, dayOr, isoDay, minutesOfDay, startOfWeek, time, weekday } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { CalendarData, Lesson } from "@/lib/types";
import { useNow } from "@/lib/use-now";

const START = 7 * 60;
const END = 21 * 60;
const PX_PER_MIN = 1.05;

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
  const [week, setWeek] = useUrlState<string>("woche", "");
  const thisMonday = isoDay(startOfWeek(new Date()));
  const start = dayOr(week, thisMonday);
  const monday = useMemo(() => startOfWeek(new Date(start + "T12:00:00")), [start]);
  const setMonday = (d: Date) => setWeek(isoDay(d) === thisMonday ? "" : isoDay(d));
  const [instructor, setInstructor] = useUrlState<string>("lehrer", "");
  const [branch, setBranch] = useUrlState<string>("filiale", "");
  const [phoneDay, setPhoneDay] = useState("");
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
  const now = useNow();
  const today = isoDay(new Date(now));
  const minute = minutesOfDay(new Date(now).toISOString());
  // Phones show one day: the chosen one, today, or the first of the week.
  const shown = days.find((d) => isoDay(d) === phoneDay) ?? days.find((d) => isoDay(d) === today) ?? days[0];
  // Wide weeks scroll sideways: start at the current day.
  const toToday = useCallback((el: HTMLDivElement | null) => {
    const box = el?.closest<HTMLElement>(".cal");
    if (el && box) box.scrollLeft = Math.max(0, el.offsetLeft - 150);
  }, []);

  return (
    <>
      <PageHeader
        title={t("calendar.title")}
        description={`${t("calendar.week", { n: isoWeek(monday) })}, ${dayMonth(days[0], locale)} – ${dayMonth(days[5], locale)}`}
        actions={
          <Button onClick={() => setBooking({})}>
            <CalendarPlus aria-hidden /> {t("calendar.new")}
          </Button>
        }
      />
      <div className="filters">
        <Stepper prev={t("calendar.prev")} next={t("calendar.next")} now={t("common.today")} at={start === thisMonday} onPrev={() => setMonday(addDays(monday, -7))} onNow={() => setWeek("")} onNext={() => setMonday(addDays(monday, 7))} />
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
          const cols = `4rem ${layouts.map((l) => `minmax(${Math.max(168, l.lanes * 122)}px, ${l.lanes}fr)`).join(" ")}`;
          return (
            <>
              {/* Desktop: week grid */}
              <div className="cal panel relative hidden overflow-x-auto md:block">
                <div className="grid" style={{ gridTemplateColumns: cols }}>
                  <div className="sticky left-0 z-10 bg-card" />
                  {days.map((d) => (
                    <div key={d.toISOString()} ref={isoDay(d) === today ? toToday : undefined} className="border-l px-2 pt-3 pb-2">
                      <button type="button" className={cn("sticky left-20", isoDay(d) === today ? "signpost" : "min-h-10 rounded-md px-2 text-lg font-bold hover:bg-muted")} onClick={() => setBooking({ day: isoDay(d) })} title={t("calendar.new")}>
                        {weekday(d, locale)} {dayMonth(d, locale)}
                      </button>
                      {byDay(d).absences.map((a) => (
                        <p key={a.id} className="mt-1 truncate px-2 text-xs font-semibold text-warning">
                          {a.instructor} {t("calendar.absent")}
                        </p>
                      ))}
                    </div>
                  ))}
                  <div className="sticky left-0 z-10 bg-card" aria-hidden style={{ height: (END - START) * PX_PER_MIN }}>
                    {Array.from({ length: (END - START) / 60 }, (_, i) => (
                      <span key={i} className={cn("absolute right-3 text-sm font-semibold text-muted-foreground tabular-nums", i && "-translate-y-1/2")} style={{ top: i * 60 * PX_PER_MIN }}>
                        {7 + i}
                      </span>
                    ))}
                    {days.some((d) => isoDay(d) === today) && minute > START && minute < END && <b className="cal-hour-now" style={{ top: (minute - START) * PX_PER_MIN }}>{clock(minute)}</b>}
                  </div>
                  {days.map((d, di) => {
                    const { placed, lanes } = layouts[di];
                    return (
                      <div key={d.toISOString()} className="relative border-l bg-[#f7f9fa]" style={{ height: (END - START) * PX_PER_MIN }}>
                        {Array.from({ length: (END - START) / 60 }, (_, i) => (
                          <div key={i} className="absolute inset-x-0 border-t" style={{ top: i * 60 * PX_PER_MIN }} />
                        ))}
                        {placed.map(({ item, lane }) => {
                          const top = (minutesOfDay(item.starts_at) - START) * PX_PER_MIN;
                          const pos = { top, left: `calc(${(lane / lanes) * 100}% + 2px)`, width: `calc(${100 / lanes}% - 4px)` };
                          if (item.theory) {
                            const s = item.theory;
                            const h = (minutesOfDay(s.ends_at) - minutesOfDay(s.starts_at)) * PX_PER_MIN;
                            return (
                              <div key={`t${s.id}`} className="absolute overflow-hidden rounded-md border-2 border-foreground bg-card px-2 py-1 text-sm leading-tight" style={{ ...pos, height: h - 3 }}>
                                <Seats taken={s.attendees} seats={s.capacity} className="cal-seats" />
                                <p className="mt-1 truncate font-bold">{s.topic}</p>
                                <p className="truncate">{time(s.starts_at, locale)}, {s.attendees}/{s.capacity}</p>
                                <p className="truncate text-muted-foreground">{s.instructor.name}</p>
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
                              className="cal-lesson"
                              data-driven={new Date(l.ends_at).getTime() <= now || undefined}
                              data-lost={l.status === "late_cancelled" || undefined}
                              title={`${l.student?.name}, ${typeName(l, locale)}, ${l.instructor?.name}${l.vehicle ? `, ${l.vehicle.plate}` : ""}`}
                              style={{ ...pos, height: h - 3, "--done": Math.min(100, Math.max(0, ((now - new Date(l.starts_at).getTime()) / (l.minutes * 60_000)) * 100)) } as CSSProperties}
                            >
                              <span className="flex items-center gap-1.5">
                                <b style={{ background: l.instructor?.color }}>{time(l.starts_at, locale)}</b>
                                {l.type && l.type.code !== "practice" && <TypeSign code={l.type.code} className="size-4.5 shrink-0" />}
                                <span className="truncate text-muted-foreground">{l.instructor?.name.split(" ")[0]}</span>
                              </span>
                              <span className="block truncate font-bold">{l.student?.name}</span>
                            </button>
                          );
                        })}
                        {isoDay(d) === today && minute > START && minute < END && (
                          <div className="cal-now" style={{ top: (minute - START) * PX_PER_MIN }} aria-hidden />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Mobile: agenda */}
              <div className="md:hidden">
                <div role="group" aria-label={t("common.date")} className="mb-3 grid grid-cols-6 gap-1.5">
                  {days.map((d) => (
                    <button key={d.toISOString()} type="button" aria-pressed={isoDay(d) === isoDay(shown)} onClick={() => setPhoneDay(isoDay(d))} className="panel min-h-14 text-center leading-tight font-extrabold aria-pressed:bg-foreground aria-pressed:text-white">
                      {weekday(d, locale)}
                      <span className="block text-sm font-semibold">{byDay(d).lessons.length}</span>
                    </button>
                  ))}
                </div>
                {[shown].map((d) => {
                  const { lessons, theory, absences } = byDay(d);
                  return (
                    <section key={d.toISOString()} className="panel">
                      <h2 className="px-3 pt-3 pb-1 text-lg font-extrabold">
                        <span className={isoDay(d) === today ? "signpost" : "px-1"}>{weekday(d, locale, "long")} {dayMonth(d, locale)}</span>
                      </h2>
                      {absences.map((a) => (
                        <p key={a.id} className="px-4 pt-1 text-xs font-semibold text-warning">
                          {a.instructor} {t("calendar.absent")}
                        </p>
                      ))}
                      <ul className="divide-y text-sm">
                        {[...theory.map((s) => ({ k: `t${s.id}`, at: s.starts_at, node: <span className="text-base font-bold">{t("day.theory", { topic: s.topic })}<span className="block text-sm font-normal text-muted-foreground">{s.instructor.name}</span></span> })),
                          ...lessons.map((l) => ({
                            k: `l${l.id}`,
                            at: l.starts_at,
                            node: (
                              <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setDetail(l)}>
                                <span className="flex items-center gap-2 text-base font-bold"><TypeSign code={l.type?.code ?? "practice"} className="size-5 shrink-0" /> {l.student?.name}</span>
                                <span className="text-muted-foreground">{typeName(l, locale)}, {l.instructor?.name}</span>
                              </button>
                            ),
                          }))]
                          .sort((a, b) => a.at.localeCompare(b.at))
                          .map((e) => (
                            <li key={e.k} className="flex gap-3 px-4 py-2.5">
                              <span className="w-12 shrink-0 text-base font-bold tabular-nums">{time(e.at, locale)}</span>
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
