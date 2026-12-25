"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import { Board, BoardExtra } from "@/components/app/board";
import { LessonsPerWeek, LostLessons } from "@/components/app/charts";
import { Stepper, WEEKS, WeekSpan, type Weeks } from "@/components/app/filters";
import { NativeSelect } from "@/components/app/form";
import { ErrorState, LoadingState, PageHeader } from "@/components/app/states";
import { LessonDetailDialog } from "@/components/domain/lessons";
import { PlayButton, RoadStatus, TypeFilter } from "@/components/road/controls";
import { useRoadData } from "@/components/road/from-api";
import { Road, spanOf, useDrive, type RoadLane } from "@/components/road/road";
import { Button, buttonVariants } from "@/components/ui/button";
import { Choice, Live, Panel, RankBars, Trend, countTicks, useUrlState } from "@/components/viz";
import { api } from "@/lib/api";
import { useMe, useMeta } from "@/lib/auth";
import { date, dayOr, euroRound, hours, isoDay, longDay, monthName, percent, shiftDay } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { CalendarData, Lesson, TrendWeek } from "@/lib/types";
import { useNow } from "@/lib/use-now";

interface Dashboard {
  counts: { active_students: number; pending_enrollments: number; exams_next_14_days: number; overdue_invoices: number; open_cents: number; unread_messages: number };
  warnings: { hu_due: { id: number; plate: string; hu_due_on: string }[]; absent_today: { id: number; first_name: string; last_name: string }[] };
}
interface Trends {
  weeks: TrendWeek[];
  instructors: { id: number; name: string; lessons: number; minutes: number; available_minutes: number; rate: number }[];
  exams: { month: string; theory: { passed: number; failed: number }; practical: { passed: number; failed: number } }[];
}

const MINUTE = 60_000;
const BIKE = ["A", "A1", "A2", "AM"];

export default function DashboardPage() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const me = useMe();
  const meta = useMeta();
  const road = useRoadData();
  const today = isoDay(new Date(useNow()));
  const [dayParam, setDay] = useUrlState<string>("tag", "");
  const [branch, setBranch] = useUrlState<string>("filiale", "");
  const [who, setWho] = useUrlState<string>("lehrer", "");
  const [type, setType] = useUrlState<string>("art", "");
  const [weeks, setWeeks] = useUrlState<Weeks>("wochen", "12", WEEKS);
  const [open, setOpen] = useState<Lesson | null>(null);
  const day = dayOr(dayParam, today);

  const counts = useQuery({ queryKey: ["dashboard"], queryFn: async () => (await api<{ data: Dashboard }>("/dashboard")).data, refetchInterval: MINUTE });
  const calendar = useQuery({ queryKey: ["calendar", "day", day], queryFn: async () => (await api<{ data: CalendarData }>(`/calendar?from=${day}&to=${day}`)).data, refetchInterval: MINUTE, placeholderData: keepPreviousData });
  const params = new URLSearchParams({ weeks, ...(branch && { branch_id: branch }), ...(who && { instructor_id: who }) }).toString();
  const trends = useQuery({ queryKey: ["dashboard-trends", params], queryFn: async () => (await api<{ data: Trends }>(`/dashboard/trends?${params}`)).data, refetchInterval: MINUTE, placeholderData: keepPreviousData });

  const lanes = useMemo<RoadLane[]>(() => {
    if (!calendar.data || !meta.data) return [];
    const { lessons, theory, absences } = calendar.data;
    const bikes = new Set(meta.data.vehicles.filter((v) => BIKE.includes(v.license_class)).map((v) => v.id));
    const names = new Map(meta.data.branches.map((b) => [b.id, b.name]));
    return meta.data.instructors
      .filter((i) => (!branch || String(i.branch_id) === branch) && (!who || String(i.id) === who))
      .sort((a, b) => a.branch_id - b.branch_id || a.last_name.localeCompare(b.last_name))
      .map((i) => {
        const own = lessons.filter((l) => l.instructor?.id === i.id);
        const away = absences.find((a) => a.instructor_id === i.id);
        return {
          key: String(i.id),
          label: `${i.first_name} ${i.last_name}`,
          short: i.last_name,
          color: i.color,
          note: names.get(i.branch_id),
          count: own.filter((l) => l.status !== "late_cancelled").length,
          bike: own.length > 0 && own.filter((l) => l.vehicle && bikes.has(l.vehicle.id)).length > own.length / 2,
          lessons: own.map(road.lesson),
          theory: theory.filter((s) => s.instructor.id === i.id).map(road.theory),
          closed: away && own.length === 0 ? road.absence(away) : undefined,
        };
      });
  }, [calendar.data, meta.data, branch, who, road.lesson, road.theory, road.absence]);
  const [from, to] = useMemo(() => spanOf(lanes), [lanes]);
  const drive = useDrive(from, to, day === today ? undefined : day < today ? to : from);

  const lessons = lanes.flatMap((l) => l.lessons).filter((l) => !l.lost);
  const amount = lessons.length === 1 ? t("road.lessons.one") : t("road.lessons", { n: lessons.length });
  const title = lanes.length === 1 ? t("road.title.one", { lessons: amount, name: lanes[0].label }) : t("road.title", { lessons: amount, lanes: lanes.length });
  const typeCounts = lessons.reduce<Record<string, number>>((all, l) => ({ ...all, [l.type]: (all[l.type] ?? 0) + 1 }), {});
  const refresh = () => [calendar, counts, trends].forEach((q) => void q.refetch());
  const seconds = (n: number) => t(n < 60 ? "viz.updated.now" : "viz.updated", { n: Math.round(n / 60) });
  const extras = [
    ...(counts.data?.warnings.hu_due ?? []).map((v) => ({ key: `hu${v.id}`, text: t("dashboard.hu_due", { plate: v.plate, date: date(v.hu_due_on, locale) }), href: "/fahrzeuge" })),
    ...(calendar.data?.absences ?? []).map((a) => ({ key: `ab${a.id}`, text: `${a.instructor}: ${road.absence(a)}`, href: `/personal/${a.instructor_id}` })),
    ...(calendar.data?.vehicle_blocks ?? []).map((b) => ({ key: `vb${b.id}`, text: t("dash.blocked", { plate: b.plate }), href: "/fahrzeuge" })),
  ];
  const calendarLink = (week?: string) => {
    const q = new URLSearchParams({ ...(week && { woche: week }), ...(branch && { filiale: branch }), ...(who && { lehrer: who }) });
    return `/kalender${q.size ? `?${q}` : ""}`;
  };

  return (
    <>
      <PageHeader
        title={longDay(day, locale)}
        description={me.data?.school?.name}
        actions={<Live updatedAt={Math.min(calendar.dataUpdatedAt, counts.dataUpdatedAt, trends.dataUpdatedAt)} busy={calendar.isFetching || counts.isFetching || trends.isFetching} onRefresh={refresh} ago={seconds} refresh={t("viz.refresh")} />}
      />
      <div className="filters">
        <Stepper prev={t("dash.day.prev")} next={t("dash.day.next")} now={t("common.today")} at={day === today} onPrev={() => setDay(shiftDay(day, -1))} onNow={() => setDay("")} onNext={() => setDay(shiftDay(day, 1))} />
        {(meta.data?.branches.length ?? 0) > 1 && (
          <Choice label={t("common.branch")} value={branch} onChange={(v) => { setBranch(v); setWho(""); }} options={[{ value: "", label: t("dash.branches.all") }, ...meta.data!.branches.map((b) => ({ value: String(b.id), label: b.name }))]} />
        )}
        <NativeSelect aria-label={t("common.instructor")} className="w-52" value={who} onChange={(e) => setWho(e.target.value)}>
          <option value="">{t("calendar.all_instructors")}</option>
          {meta.data?.instructors.filter((i) => !branch || String(i.branch_id) === branch).map((i) => <option key={i.id} value={i.id}>{i.first_name} {i.last_name}</option>)}
        </NativeSelect>
        <WeekSpan value={weeks} onChange={setWeeks} />
        {(branch || who || type || dayParam) && (
          <Button variant="ghost" className="max-sm:order-first" onClick={() => { setBranch(""); setWho(""); setType(""); setDay(""); }}>
            <X aria-hidden /> {t("dash.reset")}
          </Button>
        )}
      </div>

      <section className="panel road-panel" aria-labelledby="road-title">
        <header>
          <div className="min-w-0">
            <h2 id="road-title">{title}</h2>
            <RoadStatus lanes={lanes} drive={drive} />
          </div>
          <PlayButton drive={drive} />
        </header>
        <TypeFilter counts={typeCounts} value={type} onChange={setType} />
        {calendar.isError && !calendar.data ? (
          <ErrorState error={calendar.error} onRetry={() => calendar.refetch()} />
        ) : calendar.isPending || meta.isPending ? (
          <div className="mt-6"><LoadingState rows={8} /></div>
        ) : (
          <Road
            label={title}
            lanes={lanes}
            from={from}
            to={to}
            drive={drive}
            before={t("road.before")}
            over={t("road.over")}
            scrubLabel={t("road.scrub")}
            empty={t("road.empty")}
            only={type || null}
            onOpen={(id) => setOpen(calendar.data?.lessons.find((l) => String(l.id) === id) ?? null)}
            onTheory={() => router.push("/theorie")}
            onLane={(key) => setWho(who === key ? "" : key)}
            picked={who}
            laneHint={t(who ? "road.lane.all" : "road.lane.only")}
            busy={calendar.isPlaceholderData}
          />
        )}
      </section>

      <div className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
        <Board
          title={t("dash.board")}
          note={branch || who ? t("dash.board.all") : undefined}
          rows={[
            { label: t("dashboard.pending_enrollments"), value: counts.data?.counts.pending_enrollments ?? "–", href: "/anmeldungen" },
            { label: t("dashboard.exams_14"), value: counts.data?.counts.exams_next_14_days ?? "–", href: "/pruefungen" },
            { label: t("dashboard.unread"), value: counts.data?.counts.unread_messages ?? "–", href: "/nachrichten" },
            { label: t("dashboard.overdue"), value: counts.data?.counts.overdue_invoices ?? "–", href: "/mahnwesen", note: counts.data && t("dash.board.open", { sum: euroRound(counts.data.counts.open_cents, locale) }) },
            { label: t("dashboard.active_students"), value: counts.data?.counts.active_students ?? "–", href: "/schueler?status=active" },
          ]}
        >
          {extras.length > 0 && <BoardExtra items={extras} />}
        </Board>
        {trends.data ? <LessonsPerWeek weeks={trends.data.weeks} only={type || undefined} busy={trends.isPlaceholderData} note={t("dash.lessons.note")} onPick={(week) => router.push(calendarLink(week))} /> : trends.isError ? <ErrorState error={trends.error} onRetry={() => trends.refetch()} /> : <div className="panel p-6"><LoadingState rows={6} /></div>}
      </div>

      {trends.data && (
        <div className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[repeat(2,minmax(0,1fr))] xl:grid-cols-[repeat(3,minmax(0,1fr))]">
          <Panel
            title={t("dash.load")}
            note={t("dash.load.note")}
            tableLabel={t("viz.table")}
            chartLabel={t("viz.chart")}
            table={{ head: [t("common.instructor"), t("dash.lessons.short"), t("dash.hours"), t("dash.load.short")], rows: trends.data.instructors.map((i) => [i.name, i.lessons, hours(i.minutes, locale), percent(i.rate, locale)]) }}
          >
            <RankBars
              max={100}
              format={(v) => percent(v, locale)}
              parts={[...trends.data.instructors].sort((a, b) => b.rate - a.rate).map((i) => ({ key: String(i.id), label: i.name, value: i.rate, note: t("dash.load.of", { h: hours(i.minutes, locale), all: hours(i.available_minutes, locale) }) }))}
              picked={who || undefined}
              onPick={(id) => router.push(`/personal/${id}`)}
            />
          </Panel>
          <ExamPanel months={trends.data.exams} busy={trends.isPlaceholderData} />
          <LostLessons className="lg:col-span-2 xl:col-span-1" weeks={trends.data.weeks} busy={trends.isPlaceholderData} />
        </div>
      )}

      <LessonDetailDialog
        lesson={open}
        onClose={() => setOpen(null)}
        actions={(l) => (
          <>
            <Link href={calendarLink(shiftDay(day, -((new Date(day + "T12:00:00Z").getUTCDay() + 6) % 7)))} className={buttonVariants({ variant: "outline" })}>{t("dash.open.calendar")}</Link>
            {l.student && <Link href={`/schueler/${l.student.id}`} className={buttonVariants()}>{t("dash.open.student")}</Link>}
          </>
        )}
      />
    </>
  );
}

function ExamPanel({ months, busy }: { months: Trends["exams"]; busy: boolean }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [kind, setKind] = useUrlState<"practical" | "theory">("pruefung", "practical", ["practical", "theory"]);
  const passed = months.reduce((s, m) => s + m[kind].passed, 0);
  const all = passed + months.reduce((s, m) => s + m[kind].failed, 0);
  return (
    <Panel
      title={t("dash.exams")}
      note={t("dash.exams.note")}
      tableLabel={t("viz.table")}
      chartLabel={t("viz.chart")}
      table={{ head: [t("dash.month"), t("exams.result.passed"), t("exams.result.failed")], rows: months.map((m) => [monthName(m.month, locale, "long"), m[kind].passed, m[kind].failed]) }}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-baseline gap-3">
          <strong className="figure">{all ? `${Math.round((passed / all) * 100)} %` : "–"}</strong>
          <span className="text-sm text-muted-foreground">{t("dash.exams.of", { n: passed, all })}</span>
        </p>
        <Choice label={t("lesson.type")} value={kind} onChange={setKind} options={[{ value: "practical", label: t("exams.type.practical") }, { value: "theory", label: t("exams.type.theory") }]} />
      </div>
      <Trend
        label={t("dash.exams")}
        kind="stacked"
        height={348}
        x={months.map((m) => monthName(m.month, locale))}
        xLong={months.map((m) => monthName(m.month, locale, "long"))}
        series={[
          { key: "passed", label: t("exams.result.passed"), color: "var(--viz-3)", values: months.map((m) => m[kind].passed) },
          { key: "failed", label: t("exams.result.failed"), color: "var(--viz-bad)", values: months.map((m) => m[kind].failed) },
        ]}
        format={String}
        ticks={countTicks}
        onPick={(i) => router.push(`/pruefungen?ansicht=recent&art=${kind}&monat=${months[i].month}`)}
        busy={busy}
      />
    </Panel>
  );
}
