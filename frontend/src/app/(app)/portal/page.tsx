"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { CalendarPlus } from "lucide-react";
import { StudentStatus } from "@/components/app/bits";
import { PageHeader, QueryView } from "@/components/app/states";
import { typeName } from "@/components/domain/lessons";
import { usePortal, type PortalOverview } from "@/components/domain/portal";
import { RatingDots } from "@/components/domain/progress";
import { Route, StationDetail, useStation, type Station, type StationKey } from "@/components/road/route";
import { TYPE_ORDER, TypeSign, typeColor } from "@/components/road/signs";
import { buttonVariants } from "@/components/ui/button";
import { Live, Panel, RankBars, Split, Trend, countTicks } from "@/components/viz";
import { api } from "@/lib/api";
import { date, dayMonth, euro, hours, isoDay, monthName, time, weekday } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { MessageKey } from "@/lib/messages/de";
import type { Lesson } from "@/lib/types";

const ORDER: StationKey[] = ["documents", "authority", "theory_basic", "theory_class", "theory_exam", "overland", "highway", "night"];

function useStations(d: PortalOverview): Station[] {
  const { t, locale } = useI18n();
  const { items, ready_for_practical } = d.progress.readiness;
  const stations = ORDER.flatMap((key): Station[] => {
    const item = items.find((i) => i.key === key);
    if (!item || item.required === 0) return [];
    const drive = key === "overland" || key === "highway" || key === "night";
    const booked = drive ? d.next_lessons.filter((l) => l.type?.code === key) : [];
    const missing = Math.max(0, (item.required ?? 0) - item.done);
    const dates = booked.map((l) => `${weekday(l.starts_at, locale)} ${dayMonth(l.starts_at, locale)}, ${time(l.starts_at, locale)}`).join("; ");
    return [
      {
        key,
        done: item.done,
        required: item.required,
        ok: item.ok,
        booked: booked.length,
        text: drive && missing ? `${t("station.missing", { n: missing })} ${booked.length ? t("station.booked", { dates }) : t("station.nothing")}` : key === "theory_exam" ? t("station.theory_exam.text") : undefined,
        action: drive
          ? booked.length < missing || item.required === null ? { href: `/portal/buchen?art=${key}`, label: t("nav.book") } : { href: "/portal/termine", label: t("nav.lessons") }
          : key.startsWith("theory_") && key !== "theory_exam" ? { href: "/portal/theorie", label: t("station.to.theory") }
          : key === "theory_exam" ? { href: "/portal/nachrichten", label: t("station.to.office") }
          : { href: "/portal/unterlagen", label: t("nav.documents") },
      },
    ];
  });
  const open = stations.filter((s) => !s.ok).length;
  return [
    ...stations,
    {
      key: "practical_exam",
      done: 0,
      required: 1,
      ok: d.student.status === "passed",
      text: ready_for_practical ? t("station.practical_exam.ready") : t("station.practical_exam.text", { n: open }),
      action: ready_for_practical ? { href: "/portal/nachrichten", label: t("station.to.office") } : undefined,
    },
  ];
}

export default function PortalHome() {
  const q = usePortal();
  return (
    <QueryView query={q} rows={8}>
      {(d) => <Overview d={d} updatedAt={q.dataUpdatedAt} busy={q.isFetching} refresh={() => void q.refetch()} />}
    </QueryView>
  );
}

function Overview({ d, updatedAt, busy, refresh }: { d: PortalOverview; updatedAt: number; busy: boolean; refresh: () => void }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const stations = useStations(d);
  const [station, pick] = useStation(stations);
  const passed = stations.filter((s) => s.ok).length;
  const lessons = useQuery({ queryKey: ["portal-lessons"], queryFn: async () => (await api<{ data: Lesson[] }>("/portal/lessons")).data });
  const next = d.next_lessons[0];
  const paid = Math.min(d.account.credited, d.account.charged);
  return (
    <>
      <PageHeader
        title={t("portal.hello", { name: d.student.name.split(" ")[0] })}
        description={
          <span className="flex flex-wrap items-center gap-2">
            {t("common.class")} {d.student.license_class}, {d.student.branch}
            {d.student.instructor ? `, ${t("common.instructor")} ${d.student.instructor.name}` : ""} <StudentStatus status={d.student.status} />
          </span>
        }
        actions={
          <>
            <Live updatedAt={updatedAt} busy={busy} onRefresh={refresh} ago={(s) => t(s < 60 ? "viz.updated.now" : "viz.updated", { n: Math.round(s / 60) })} refresh={t("viz.refresh")} />
            <Link href="/portal/buchen" className={buttonVariants()}><CalendarPlus aria-hidden /> {t("nav.book")}</Link>
          </>
        }
      />
      <section className="panel road-panel" aria-labelledby="route">
        <header>
          <div>
            <h2 id="route">{t(passed === stations.length ? "route.arrived" : "route.title")}</h2>
            <p className="text-muted-foreground">{t("route.note", { n: passed, all: stations.length })}</p>
          </div>
        </header>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
          <Route stations={stations} picked={station.key} onPick={pick} />
          <div className="max-lg:order-first"><StationDetail station={station} /></div>
        </div>
      </section>

      <div className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[repeat(2,minmax(0,1fr))] xl:grid-cols-[minmax(0,25rem)_minmax(0,1fr)_minmax(0,1fr)]">
       <div className="flex min-w-0 flex-col gap-5">
        <section className="board" style={{ flex: "none" }} aria-labelledby="next">
          <h2 id="next">{t("portal.next")}</h2>
          {next ? (
            <ul>
              {d.next_lessons.slice(0, 4).map((l) => (
                <li key={l.id}>
                  <Link href="/portal/termine">
                    <span>
                      {weekday(l.starts_at, locale)} {dayMonth(l.starts_at, locale)}, {time(l.starts_at, locale)}
                      <small>{typeName(l, locale)}{l.vehicle ? `, ${l.vehicle.plate}` : ""}</small>
                    </span>
                    <TypeSign code={l.type?.code ?? "practice"} className="size-9 shrink-0 rounded-lg outline-2 outline-white" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : <p className="mt-3">{t("portal.no_next")}</p>}
          <p className="mt-4 text-sm font-semibold">{t("portal.rules", { h: d.rules.cancel_deadline_hours, p: d.rules.late_cancel_fee_percent, max: d.rules.max_open_bookings })}</p>
        </section>
        <Curve lessons={lessons.data ?? []} />
       </div>
       <Skills skills={d.progress.skills} score={d.progress.skill_score} />
       <div className="flex min-w-0 flex-col gap-5 lg:col-span-2 xl:col-span-1">
        <Lessons lessons={lessons.data ?? []} minutes={d.progress.minutes_completed} onPick={() => router.push("/portal/termine")} />
        <Panel className="flex-1" title={t("portal.balance")} aside={<Link href="/portal/konto" className="link">{t("portal.account.open")}</Link>}>
          <p className="mb-4 flex flex-wrap items-baseline gap-x-3">
            <strong className="figure">{euro(Math.abs(d.account.balance), locale)}</strong>
            <span className="text-muted-foreground">{d.account.balance > 0 ? t("portal.balance.open") : d.account.balance < 0 ? t("portal.balance.credit") : t("portal.balance.even")}</span>
          </p>
          <Split
            label={t("portal.balance")}
            format={(v) => euro(v, locale)}
            parts={[
              { key: "paid", label: t("portal.account.paid"), value: paid, color: "var(--viz-3)" },
              { key: "open", label: t("portal.account.left"), value: Math.max(0, d.account.charged - paid), color: "var(--viz-1)" },
            ]}
            onPick={() => router.push("/portal/konto")}
          />
        </Panel>
       </div>
      </div>
    </>
  );
}

function Skills({ skills, score }: { skills: PortalOverview["progress"]["skills"]; score: number }) {
  const { t, locale } = useI18n();
  const [picked, setPicked] = useState<string | null>(null);
  const categories = [...new Set(skills.map((s) => s.category))].map((key) => {
    const own = skills.filter((s) => s.category === key);
    const rated = own.filter((s) => s.rating !== null);
    return { key, own, value: rated.length ? rated.reduce((s, x) => s + (x.rating ?? 0), 0) / rated.length : 0 };
  });
  const current = categories.find((c) => c.key === picked);
  const weakest = skills.filter((s) => s.rating !== null && s.rating < 4).sort((a, b) => (a.rating ?? 0) - (b.rating ?? 0)).slice(0, 4);
  const name = (s: (typeof skills)[number]) => (locale === "de" ? s.name_de : s.name_en);
  const number = (v: number) => (v ? new Intl.NumberFormat(locale === "de" ? "de-DE" : "en-GB", { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(v) : "–");
  return (
    <Panel
      title={t("progress.skills")}
      note={t("portal.skills.note")}
      tableLabel={t("viz.table")}
      chartLabel={t("viz.chart")}
      table={{ head: [t("progress.skills"), t("portal.rating")], rows: skills.map((s) => [name(s), s.rating ? `${s.rating}, ${t(`rating.${s.rating}` as MessageKey)}` : "–"]) }}
    >
      <p className="mb-2 flex flex-wrap items-baseline gap-x-3">
        <strong className="figure">{score} %</strong>
        <span className="text-sm text-muted-foreground">{t("progress.skill_score")}</span>
      </p>
      {current ? (
        <>
          <button type="button" className="link mb-2 text-left" onClick={() => setPicked(null)}>{t("portal.skills.back")}</button>
          <h3 className="mb-2 text-lg font-extrabold">{t(`skill.cat.${current.key}` as MessageKey)}</h3>
          <ul className="grid gap-2.5">
            {current.own.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3">{name(s)} <RatingDots value={s.rating} /></li>
            ))}
          </ul>
        </>
      ) : (
        <RankBars max={5} format={number} parts={categories.map((c) => ({ key: c.key, label: t(`skill.cat.${c.key}` as MessageKey), value: c.value }))} onPick={setPicked} />
      )}
      {!current && weakest.length > 0 && (
        <div className="mt-auto pt-5">
          <h3 className="mb-2 border-t pt-4 text-lg font-extrabold">{t("portal.skills.next")}</h3>
          <ul className="grid gap-2">
            {weakest.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3">{name(s)} <RatingDots value={s.rating} /></li>
            ))}
          </ul>
        </div>
      )}
    </Panel>
  );
}

function Lessons({ lessons, minutes, onPick }: { lessons: Lesson[]; minutes: number; onPick: () => void }) {
  const { t, locale } = useI18n();
  const months = useMemo(() => {
    const done = lessons.filter((l) => l.status === "completed");
    if (done.length === 0) return [];
    const by = new Map<string, Record<string, number>>();
    const first = isoDay(new Date(done[done.length - 1].starts_at)).slice(0, 7);
    for (let m = first; m <= isoDay(new Date()).slice(0, 7); m = new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5)), 15)).toISOString().slice(0, 7)) by.set(m, {});
    for (const l of done) {
      const row = by.get(isoDay(new Date(l.starts_at)).slice(0, 7));
      if (row && l.type) row[l.type.code] = (row[l.type.code] ?? 0) + 1;
    }
    return [...by];
  }, [lessons]);
  const types = TYPE_ORDER.filter((c) => months.some(([, r]) => r[c]));
  return (
    <Panel
      title={t("portal.months")}
      note={t("progress.hours", { h: hours(minutes, locale) })}
      tableLabel={t("viz.table")}
      chartLabel={t("viz.chart")}
      table={{ head: [t("dash.month"), ...types.map((c) => t(`type.${c}`))], rows: months.map(([m, r]) => [monthName(m, locale, "long"), ...types.map((c) => r[c] ?? 0)]) }}
    >
      {months.length === 0 ? <p className="py-8 text-muted-foreground">{t("lesson.empty")}</p> : (
        <Trend
          label={t("portal.months")}
          kind="stacked"
          height={272}
          x={months.map(([m]) => monthName(m, locale))}
          xLong={months.map(([m]) => monthName(m, locale, "long"))}
          series={types.map((c) => ({ key: c, label: t(`type.${c}`), color: typeColor(c), values: months.map(([, r]) => r[c] ?? 0) }))}
          format={String}
          ticks={countTicks}
          totalLabel={t("dash.total")}
          onPick={onPick}
        />
      )}
    </Panel>
  );
}

/** Mean rating of each lesson, oldest first. */
function Curve({ lessons }: { lessons: Lesson[] }) {
  const { t, locale } = useI18n();
  const rated = useMemo(() => lessons.filter((l) => l.ratings?.length).map((l) => ({ at: l.starts_at, value: l.ratings!.reduce((s, r) => s + r.rating, 0) / l.ratings!.length })).reverse(), [lessons]);
  const number = (v: number) => new Intl.NumberFormat(locale === "de" ? "de-DE" : "en-GB", { maximumFractionDigits: 1 }).format(v);
  if (rated.length < 2) return null;
  return (
    <Panel
      title={t("portal.curve")}
      note={t("portal.curve.note")}
      tableLabel={t("viz.table")}
      chartLabel={t("viz.chart")}
      table={{ head: [t("common.date"), t("portal.rating")], rows: rated.map((r) => [date(r.at, locale), number(r.value)]) }}
    >
      <Trend label={t("portal.curve")} kind="line" height={230} x={rated.map((r) => dayMonth(r.at, locale))} xLong={rated.map((r) => date(r.at, locale))} series={[{ key: "r", label: t("portal.rating"), color: "var(--viz-2)", values: rated.map((r) => r.value) }]} format={number} ticks={() => [0, 1, 2, 3, 4, 5]} />
    </Panel>
  );
}
