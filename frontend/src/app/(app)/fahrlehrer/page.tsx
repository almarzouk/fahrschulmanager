"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { PenLine } from "lucide-react";
import { LessonStatus, Pill } from "@/components/app/bits";
import { LessonsPerWeek } from "@/components/app/charts";
import { Stepper, WEEKS, WeekSpan, type Weeks } from "@/components/app/filters";
import { ErrorState, LoadingState, PageHeader } from "@/components/app/states";
import { typeName } from "@/components/domain/lessons";
import { useRoadData } from "@/components/road/from-api";
import { Rail } from "@/components/road/rail";
import { Road, clock, spanOf, useDrive, type RoadLane } from "@/components/road/road";
import { TypeSign } from "@/components/road/signs";
import { buttonVariants } from "@/components/ui/button";
import { Live, Meter, Panel, Trend, useUrlState } from "@/components/viz";
import { api } from "@/lib/api";
import { dayMonth, dayOr, hours, isoDay, longDay, minutesOfDay, percent, shiftDay, time, weekday } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { CalendarData, Lesson, TrendWeek } from "@/lib/types";
import { useNow } from "@/lib/use-now";

interface Week {
  from: string;
  to: string;
  daily_max_minutes: number;
  lessons: Lesson[];
  theory: { id: number; starts_at: string; ends_at: string; topic: string; topic_en: string; attendees: number; capacity: number }[];
  absences: CalendarData["absences"];
}
interface OwnTrends {
  weeks: TrendWeek[];
  utilization: { minutes: number; available_minutes: number; rate: number; color: string } | null;
}

const MINUTE = 60_000;
const at12 = (day: string) => new Date(day + "T12:00:00Z");
const mondayOf = (day: string) => shiftDay(day, -((at12(day).getUTCDay() + 6) % 7));
const dayOf = (iso: string) => isoDay(new Date(iso));

export default function MyDayPage() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const road = useRoadData();
  const now = useNow();
  const today = isoDay(new Date(now));
  const [dayParam, setDay] = useUrlState<string>("tag", "");
  const [span, setSpan] = useUrlState<Weeks>("wochen", "12", WEEKS);
  const day = dayOr(dayParam, today);
  const monday = mondayOf(day);
  const pick = (d: string) => setDay(d === today ? "" : d);

  const week = useQuery({ queryKey: ["my-week", monday], queryFn: async () => (await api<{ data: Week }>(`/instructor/week?date=${monday}`)).data, refetchInterval: MINUTE, placeholderData: keepPreviousData });
  const trends = useQuery({ queryKey: ["my-trends", span], queryFn: async () => (await api<{ data: OwnTrends }>(`/instructor/trends?weeks=${span}`)).data, refetchInterval: MINUTE, placeholderData: keepPreviousData });

  const days = useMemo(() => {
    if (!week.data) return [];
    const { lessons, theory, absences, from } = week.data;
    return Array.from({ length: 7 }, (_, i) => shiftDay(from, i))
      .map((d) => {
        const own = lessons.filter((l) => dayOf(l.starts_at) === d);
        return {
          day: d,
          lessons: own,
          theory: theory.filter((s) => dayOf(s.starts_at) === d),
          absence: absences.find((a) => a.starts_on <= d && a.ends_on >= d),
          minutes: own.filter((l) => l.status !== "late_cancelled").reduce((s, l) => s + l.minutes, 0),
        };
      })
      .filter((d, i) => i < 6 || d.lessons.length + d.theory.length > 0);
  }, [week.data]);

  const lanes = useMemo<RoadLane[]>(
    () =>
      days.map((d) => ({
        key: d.day,
        label: `${weekday(at12(d.day), locale)} ${dayMonth(at12(d.day), locale)}`,
        count: d.lessons.filter((l) => l.status !== "late_cancelled").length,
        color: trends.data?.utilization?.color,
        lessons: d.lessons.map(road.lesson),
        theory: d.theory.map((s) => road.theory({ ...s, topic: locale === "de" ? s.topic : s.topic_en })),
        closed: d.absence && d.lessons.length === 0 ? road.absence(d.absence) : undefined,
        at: d.day < today ? 24 * 60 : d.day > today ? 0 : undefined,
      })),
    [days, today, locale, road.lesson, road.theory, road.absence, trends.data?.utilization?.color],
  );
  const [from, to] = useMemo(() => spanOf(lanes), [lanes]);
  const drive = useDrive(from, to);

  const chosen = days.find((d) => d.day === day);
  const max = week.data?.daily_max_minutes ?? 0;
  const booked = week.data?.lessons.filter((l) => l.status === "booked") ?? [];
  const next = day === today ? booked.find((l) => new Date(l.ends_at).getTime() > now) : chosen?.lessons.find((l) => l.status !== "late_cancelled");
  const running = next && new Date(next.starts_at).getTime() <= now && new Date(next.ends_at).getTime() > now;

  return (
    <>
      <PageHeader
        title={longDay(day, locale)}
        description={chosen && t("day.planned", { h: hours(chosen.minutes, locale), max: hours(max, locale) })}
        actions={
          <Live
            updatedAt={Math.min(week.dataUpdatedAt, trends.dataUpdatedAt)}
            busy={week.isFetching || trends.isFetching}
            onRefresh={() => { void week.refetch(); void trends.refetch(); }}
            ago={(s) => t(s < 60 ? "viz.updated.now" : "viz.updated", { n: Math.round(s / 60) })}
            refresh={t("viz.refresh")}
          />
        }
      />
      <div className="filters">
        <Stepper prev={t("dash.day.prev")} next={t("dash.day.next")} now={t("common.today")} at={day === today} onPrev={() => pick(shiftDay(day, -1))} onNow={() => setDay("")} onNext={() => pick(shiftDay(day, 1))} />
        <WeekSpan value={span} onChange={setSpan} />
      </div>

      {!week.data || !chosen ? (
        week.isError && !week.data ? <ErrorState error={week.error} onRetry={() => week.refetch()} /> : week.isPending ? <LoadingState rows={8} /> : <p className="panel p-6">{t("day.empty")}</p>
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 xl:grid-cols-[25rem_minmax(0,1fr)]">
          <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
            {next ? <NextLesson lesson={next} running={Boolean(running)} now={now} today={today} /> : null}
            <section className="panel p-5" aria-labelledby="stops">
              <h2 id="stops" className="mb-4 text-[1.375rem] leading-tight font-extrabold">{t("day.stops", { n: chosen.lessons.length + chosen.theory.length })}</h2>
              <Stops day={chosen} now={now} color={trends.data?.utilization?.color} />
            </section>
          </div>

          <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
            <section className="panel road-panel" aria-labelledby="week-road">
              <header>
                <div>
                  <h2 id="week-road">{t("day.week", { from: dayMonth(at12(week.data.from), locale), to: dayMonth(at12(week.data.to), locale) })}</h2>
                  <p className="text-muted-foreground">{t("day.week.note")}</p>
                </div>
                <Stepper prev={t("calendar.prev")} next={t("calendar.next")} now={t("day.week.now")} at={monday === mondayOf(today)} onPrev={() => pick(shiftDay(monday, -7))} onNow={() => setDay("")} onNext={() => pick(shiftDay(monday, 7))} />
              </header>
              <Road
                label={t("day.week.label")}
                lanes={lanes}
                from={from}
                to={to}
                drive={drive}
                line={false}
                before={t("road.before")}
                over={t("road.over")}
                scrubLabel={t("road.scrub")}
                empty={t("road.empty")}
                onOpen={(id) => router.push(`/fahrlehrer/stunde/${id}`)}
                onLane={pick}
                picked={day}
                laneHint={t("day.lane")}
                busy={week.isPlaceholderData}
              />
            </section>
            <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[repeat(2,minmax(0,1fr))]">
              <Panel
                title={t("day.hours")}
                note={t("day.hours.note", { max: hours(max, locale) })}
                tableLabel={t("viz.table")}
                chartLabel={t("viz.chart")}
                table={{ head: [t("common.date"), t("dash.hours")], rows: days.map((d) => [longDay(d.day, locale), hours(d.minutes, locale)]) }}
              >
                <Trend
                  label={t("day.hours")}
                  kind="bar"
                  height={250}
                  x={days.map((d) => weekday(at12(d.day), locale))}
                  xLong={days.map((d) => longDay(d.day, locale))}
                  series={[{ key: "h", label: t("dash.hours"), color: "var(--viz-1)", values: days.map((d) => d.minutes / 60) }]}
                  reference={{ value: max / 60, label: t("day.hours.max") }}
                  format={(v) => t("day.h", { h: hours(v * 60, locale) })}
                  axisFormat={(v) => hours(v * 60, locale)}
                  onPick={(i) => pick(days[i].day)}
                />
                {trends.data?.utilization && (
                  <div className="mt-5 border-t pt-4">
                    <p className="mb-2 flex items-baseline justify-between gap-3 font-semibold">
                      {t("day.load")} <strong className="text-2xl font-black">{percent(trends.data.utilization.rate, locale)}</strong>
                    </p>
                    <Meter label={t("day.load")} value={trends.data.utilization.rate} />
                    <p className="mt-2 text-sm text-muted-foreground">{t("day.load.note", { h: hours(trends.data.utilization.minutes, locale), all: hours(trends.data.utilization.available_minutes, locale) })}</p>
                  </div>
                )}
              </Panel>
              {trends.data ? <LessonsPerWeek weeks={trends.data.weeks} busy={trends.isPlaceholderData} note={t("day.weeks.note")} onPick={pick} /> : trends.isError ? <ErrorState error={trends.error} onRetry={() => trends.refetch()} /> : <div className="panel p-6"><LoadingState rows={5} /></div>}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

const canDocument = (l: Lesson, now: number) => l.status === "booked" && new Date(l.starts_at).getTime() - 30 * MINUTE <= now;

/** The yellow plate says who is next and where to go. */
function NextLesson({ lesson, running, now, today }: { lesson: Lesson; running: boolean; now: number; today: string }) {
  const { t, locale } = useI18n();
  const wait = Math.round((new Date(lesson.starts_at).getTime() - now) / MINUTE);
  const when = dayOf(lesson.starts_at);
  return (
    <section className="plate-sign p-7" aria-labelledby="next">
      <h2 id="next" className="flex items-center justify-between gap-3 text-lg font-extrabold">
        {t(running ? "day.running" : when === today ? "day.next" : "day.first")}
        {when !== today ? <span>{`${weekday(lesson.starts_at, locale)} ${dayMonth(lesson.starts_at, locale)}`}</span> : !running && wait > 0 && wait < 180 ? <span>{t("day.in", { n: wait })}</span> : null}
      </h2>
      <p className="mt-1 text-[4.25rem] leading-none font-black tracking-tight">{time(lesson.starts_at, locale)}</p>
      <p className="mt-3 text-2xl leading-tight font-extrabold">{lesson.student?.name}</p>
      <p className="mt-2 flex flex-wrap items-center gap-2.5 font-semibold">
        <TypeSign code={lesson.type?.code ?? "practice"} className="size-7 rounded-md outline-2 outline-white" />
        {typeName(lesson, locale)}
        {lesson.vehicle && <span className="kfz text-lg"><span>{lesson.vehicle.plate}</span></span>}
      </p>
      <div className="mt-5 flex flex-wrap gap-2">
        <Link href={`/fahrlehrer/stunde/${lesson.id}`} className={buttonVariants({ size: "lg", variant: "ink" })}>
          {canDocument(lesson, now) ? <><PenLine aria-hidden /> {t("day.document")}</> : t("day.view")}
        </Link>
        {lesson.student && <Link href={`/fahrlehrer/schueler/${lesson.student.id}`} className={buttonVariants({ size: "lg", variant: "outline" })}>{t("student.tab.progress")}</Link>}
      </div>
    </section>
  );
}

function Stops({ day, now, color }: { day: { day: string; lessons: Lesson[]; theory: Week["theory"] }; now: number; color?: string }) {
  const { t, locale } = useI18n();
  const items = [...day.lessons.map((l) => ({ key: `l${l.id}`, a: l.starts_at, b: l.ends_at, l })), ...day.theory.map((s) => ({ key: `t${s.id}`, a: s.starts_at, b: s.ends_at, s }))].sort((x, y) => x.a.localeCompare(y.a));
  if (items.length === 0) return <p className="py-6 text-muted-foreground">{t("day.empty")}</p>;
  const ends = items.map((i) => new Date(i.b).getTime());
  const current = ends.findIndex((e) => e > now);
  const onRoad = now >= new Date(items[0].a).getTime() && current >= 0;
  return (
    <ol className="stops">
      {items.map((it, i) => {
        const a = new Date(it.a).getTime();
        const fill = (now - a) / (ends[i] - a);
        return (
          <li key={it.key}>
            <Rail fill={fill} car={onRoad ? i === current : now < a ? i === 0 && current === 0 : i === items.length - 1 && current < 0} color={color} />
            {"s" in it && it.s ? (
              <div>
                <p className="font-extrabold">{clock(minutesOfDay(it.a))} – {clock(minutesOfDay(it.b))}</p>
                <p className="font-semibold">{t("day.theory", { topic: locale === "de" ? it.s.topic : it.s.topic_en })}</p>
                <p className="text-sm text-muted-foreground">{t("road.seats", { n: it.s.attendees, all: it.s.capacity })}</p>
              </div>
            ) : "l" in it && it.l ? (
              <Link href={`/fahrlehrer/stunde/${it.l.id}`} className="group block">
                <span className="flex items-start justify-between gap-2">
                  <span className="font-extrabold">{clock(minutesOfDay(it.a))} – {clock(minutesOfDay(it.b))}</span>
                  {it.l.status !== "booked" ? <LessonStatus status={it.l.status} /> : canDocument(it.l, now) ? <Pill tone="amber">{t("day.document")}</Pill> : null}
                </span>
                <span className="block text-lg leading-snug font-bold group-hover:underline">{it.l.student?.name}</span>
                <span className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                  <TypeSign code={it.l.type?.code ?? "practice"} className="size-5" /> {typeName(it.l, locale)}{it.l.vehicle ? `, ${it.l.vehicle.plate}` : ""}
                </span>
              </Link>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
