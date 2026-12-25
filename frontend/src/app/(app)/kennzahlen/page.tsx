"use client";

import { useRouter } from "next/navigation";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { Board } from "@/components/app/board";
import { PageHeader, QueryView } from "@/components/app/states";
import { TYPE_ORDER, typeColor } from "@/components/road/signs";
import { buttonVariants } from "@/components/ui/button";
import { Choice, Live, Panel, RankBars, Split, Trend, useUrlState } from "@/components/viz";
import { api } from "@/lib/api";
import { count, euroRound, hours, monthName, percent } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { MessageKey } from "@/lib/messages/de";

interface Kpis {
  year: number;
  pass_rates: Record<string, { passed: number; total: number; rate: number | null }>;
  revenue_by_month: { month: number; cents: number }[];
  utilization_28_days: { id: number; name: string; minutes: number; available_minutes: number; rate: number }[];
  students_by_status: Record<string, number>;
  lessons_by_type: Record<string, number>;
}
type Counts = { counts: { overdue_invoices: number; open_cents: number } };

const MINUTE = 60_000;
const STATUS = [["active", "var(--viz-2)"], ["exam_ready", "var(--viz-1)"], ["passed", "var(--viz-3)"], ["paused", "var(--viz-6)"], ["cancelled", "var(--viz-4)"]] as const;
const load = (year: number) => async () => (await api<{ data: Kpis }>(`/reports/kpis?year=${year}`)).data;

export default function KpiPage() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const now = new Date().getFullYear();
  const years = [now - 2, now - 1, now].map(String);
  const [picked, setYear] = useUrlState<string>("jahr", String(now), years);
  const year = Number(picked);
  const q = useQuery({ queryKey: ["kpis", year], queryFn: load(year), refetchInterval: MINUTE, placeholderData: keepPreviousData });
  const before = useQuery({ queryKey: ["kpis", year - 1], queryFn: load(year - 1), placeholderData: keepPreviousData });
  const counts = useQuery({ queryKey: ["dashboard"], queryFn: async () => (await api<{ data: Counts }>("/dashboard")).data, refetchInterval: MINUTE });
  const months = Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, "0")}`);
  const upTo = year === now ? new Date().getMonth() + 1 : 12;

  return (
    <>
      <PageHeader
        title={t("kpis.title")}
        actions={
          <>
            <Live updatedAt={q.dataUpdatedAt} busy={q.isFetching} onRefresh={() => { void q.refetch(); void counts.refetch(); }} ago={(s) => t(s < 60 ? "viz.updated.now" : "viz.updated", { n: Math.round(s / 60) })} refresh={t("viz.refresh")} />
            <a href={`/api/v1/reports/mobilithek.csv?year=${year}`} className={buttonVariants({ variant: "outline" })} title={t("kpis.mobilithek.text")}>
              <Download aria-hidden /> {t("kpis.mobilithek")}
            </a>
          </>
        }
      />
      <div className="filters">
        <Choice label={t("kpis.year")} value={picked} onChange={setYear} options={years.map((y) => ({ value: y, label: y }))} />
      </div>
      <QueryView query={q} rows={8}>
        {(k) => {
          const revenue = k.revenue_by_month.map((m) => m.cents);
          const last = before.data?.year === k.year - 1 ? before.data.revenue_by_month.map((m) => m.cents) : [];
          const total = revenue.reduce((s, c) => s + c, 0);
          const same = last.slice(0, upTo).reduce((s, c) => s + c, 0);
          const best = Math.max(...revenue);
          const driven = Object.values(k.lessons_by_type).some((n) => n > 0);
          return (
            <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
              <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[repeat(2,minmax(0,1fr))]">
                {(["practical", "theory"] as const).map((type) => <PassRate key={type} type={type} data={k.pass_rates[type]} />)}
              </div>
              <div className="grid grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
                <Panel
                  title={t("kpis.revenue")}
                  tableLabel={t("viz.table")}
                  chartLabel={t("viz.chart")}
                  table={{ head: [t("dash.month"), String(k.year), ...(same ? [String(k.year - 1)] : [])], rows: months.map((m, i) => [monthName(m, locale, "long"), euroRound(revenue[i], locale), ...(same ? [euroRound(last[i], locale)] : [])]) }}
                >
                  <p className="mb-3 flex flex-wrap items-baseline gap-x-3">
                    <strong className="figure">{euroRound(total, locale)}</strong>
                    <span className="text-sm text-muted-foreground">{same ? t("kpis.revenue.before", { p: `${total >= same ? "+" : "−"}${Math.abs(Math.round((total / same - 1) * 100))}`, year: k.year - 1 }) : t("kpis.revenue.in", { year: k.year })}</span>
                  </p>
                  {total === 0 && same === 0 ? <p className="py-8 text-muted-foreground">{t("kpis.none.revenue")}</p> : <Trend
                    label={t("kpis.revenue")}
                    kind={same ? "line" : "bar"}
                    height={290}
                    x={months.map((m) => monthName(m, locale))}
                    xLong={months.map((m) => monthName(m, locale, "long"))}
                    series={[
                      { key: "now", label: String(k.year), color: "var(--viz-1)", values: revenue.map((c, i) => (i < upTo ? c : null)) },
                      ...(same ? [{ key: "before", label: String(k.year - 1), color: "var(--viz-6)", values: last, dashed: true }] : []),
                    ]}
                    format={(v) => euroRound(v, locale)}
                    axisFormat={(v) => euroRound(v, locale)}
                    onPick={() => router.push("/zahlungen")}
                    busy={q.isPlaceholderData}
                  />}
                </Panel>
                <Board
                  title={t("kpis.board")}
                  rows={[
                    { label: t("dashboard.open_amount"), value: counts.data ? euroRound(counts.data.counts.open_cents, locale) : "–", href: "/rechnungen?status=open" },
                    { label: t("dashboard.overdue"), value: counts.data?.counts.overdue_invoices ?? "–", href: "/mahnwesen" },
                    { label: t("kpis.month.now"), value: euroRound(k.revenue_by_month[upTo - 1].cents, locale), href: "/zahlungen", note: monthName(months[upTo - 1], locale, "long") },
                    { label: t("kpis.month.best"), value: best > 0 ? euroRound(best, locale) : "–", href: "/zahlungen", note: best > 0 ? monthName(months[revenue.indexOf(best)], locale, "long") : undefined },
                  ]}
                />
              </div>
              <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[repeat(2,minmax(0,1fr))]">
                <Panel title={t("dash.load")} note={t("dash.load.note")} tableLabel={t("viz.table")} chartLabel={t("viz.chart")} table={{ head: [t("common.instructor"), t("dash.hours"), t("dash.load.short")], rows: k.utilization_28_days.map((u) => [u.name, hours(u.minutes, locale), percent(u.rate, locale)]) }}>
                  <RankBars
                    max={100}
                    format={(v) => percent(v, locale)}
                    parts={[...k.utilization_28_days].sort((a, b) => b.rate - a.rate).map((u) => ({ key: String(u.id), label: u.name, value: u.rate, note: t("dash.load.of", { h: hours(u.minutes, locale), all: hours(u.available_minutes, locale) }) }))}
                    onPick={(id) => router.push(`/personal/${id}`)}
                  />
                </Panel>
                <div className="flex min-w-0 flex-col gap-5">
                  <Panel title={t("kpis.by_status")} note={t("kpis.by_status.note")}>
                    <Split label={t("kpis.by_status")} format={(v) => count(v, locale)} parts={STATUS.map(([s, color]) => ({ key: s, label: t(`status.${s}`), value: k.students_by_status[s] ?? 0, color }))} onPick={(s) => router.push(`/schueler?status=${s}`)} />
                  </Panel>
                  <Panel className="flex-1" title={t("kpis.by_type")} note={t("kpis.by_type.note", { year: k.year })}>
                    {driven ? (
                      <Split label={t("kpis.by_type")} format={(v) => count(v, locale)} parts={TYPE_ORDER.map((c) => ({ key: c, label: t(`type.${c}`), value: k.lessons_by_type[c] ?? 0, color: typeColor(c) }))} onPick={(c) => router.push(`/buero?art=${c}&wochen=52`)} />
                    ) : <p className="py-4 text-muted-foreground">{t("kpis.none.lessons")}</p>}
                  </Panel>
                </div>
              </div>
            </div>
          );
        }}
      </QueryView>
    </>
  );
}

/** Every exam is one sign: the yellow priority diamond for passed, a white one with a red rim for failed. */
function PassRate({ type, data }: { type: "practical" | "theory"; data?: { passed: number; total: number; rate: number | null } }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const title = t("kpis.pass_rate", { type: t(`exams.type.${type}` as MessageKey) });
  if (!data?.total) {
    return (
      <section className="panel p-6">
        <h2 className="text-[1.375rem] leading-tight font-extrabold">{title}</h2>
        <p className="mt-3 text-muted-foreground">{t("kpis.none.exams")}</p>
      </section>
    );
  }
  const shown = Math.min(120, data.total);
  const failed = data.total - data.passed;
  return (
    <button type="button" onClick={() => router.push(`/pruefungen?ansicht=recent&art=${type}`)} className="panel group flex flex-wrap items-center gap-x-8 gap-y-4 p-6 text-left hover:bg-accent">
      <span className="min-w-44">
        <span className="block text-[1.375rem] leading-tight font-extrabold">{title}</span>
        <span className="mt-2 block text-7xl leading-none font-black tracking-tight">{percent(data.rate, locale)}</span>
        <span className="mt-2 block text-muted-foreground">{t("dash.exams.of", { n: data.passed, all: data.total })}</span>
      </span>
      <span className="diamonds" aria-hidden>
        {Array.from({ length: shown }, (_, i) => <i key={i} data-failed={i >= shown - failed || undefined} />)}
      </span>
    </button>
  );
}
