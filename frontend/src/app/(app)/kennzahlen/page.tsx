"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { StatCard } from "@/components/app/bits";
import { NativeSelect } from "@/components/app/form";
import { PageHeader, QueryView } from "@/components/app/states";
import { api } from "@/lib/api";
import { euro, percent } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { MessageKey } from "@/lib/messages/de";

interface Kpis {
  year: number;
  pass_rates: Record<string, { passed: number; total: number; rate: number | null }>;
  revenue_by_month: { month: number; cents: number }[];
  utilization_28_days: { id: number; name: string; color: string; minutes: number; available_minutes: number; rate: number }[];
  students_by_status: Record<string, number>;
  lessons_by_type: Record<string, number>;
}

function Bars({ items, format }: { items: { label: string; value: number; color?: string }[]; format: (n: number) => string }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className="space-y-2">
      {items.map((i) => (
        <li key={i.label} className="grid grid-cols-[7rem_1fr_6rem] items-center gap-3 text-sm">
          <span className="truncate text-muted-foreground">{i.label}</span>
          <span className="h-3 rounded-full bg-muted" aria-hidden>
            <span className="block h-3 rounded-full" style={{ width: `${(i.value / max) * 100}%`, background: i.color ?? "var(--primary)" }} />
          </span>
          <span className="text-right tabular-nums">{format(i.value)}</span>
        </li>
      ))}
    </ul>
  );
}

export default function KpiPage() {
  const { t, locale } = useI18n();
  const now = new Date().getFullYear();
  const [year, setYear] = useState(now);
  const q = useQuery({ queryKey: ["kpis", year], queryFn: async () => (await api<{ data: Kpis }>(`/reports/kpis?year=${year}`)).data });
  const months = Array.from({ length: 12 }, (_, i) => new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "en-GB", { month: "short" }).format(new Date(2026, i, 1)));
  return (
    <>
      <PageHeader
        title={t("kpis.title")}
        actions={
          <>
            <NativeSelect aria-label="Jahr" className="w-28" value={year} onChange={(e) => setYear(Number(e.target.value))}>
              {[now, now - 1, now - 2].map((y) => <option key={y} value={y}>{y}</option>)}
            </NativeSelect>
            <a href={`/api/v1/reports/mobilithek.csv?year=${year}`} className="inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-sm font-medium hover:bg-muted" title={t("kpis.mobilithek.text")}>
              <Download className="size-4" aria-hidden /> {t("kpis.mobilithek")}
            </a>
          </>
        }
      />
      <QueryView query={q} rows={8}>
        {(k) => {
          const totalRevenue = k.revenue_by_month.reduce((s, m) => s + m.cents, 0);
          return (
            <div className="grid gap-6">
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {(["theory", "practical"] as const).map((type) => (
                  <StatCard
                    key={type}
                    label={t("kpis.pass_rate", { type: t(`exams.type.${type}` as MessageKey) })}
                    value={percent(k.pass_rates[type]?.rate, locale)}
                    sub={k.pass_rates[type] ? `${k.pass_rates[type].passed} / ${k.pass_rates[type].total}` : "–"}
                  />
                ))}
                <StatCard label={t("kpis.revenue")} value={euro(totalRevenue, locale)} sub={String(k.year)} />
                <StatCard label={t("dashboard.active_students")} value={(k.students_by_status.active ?? 0) + (k.students_by_status.exam_ready ?? 0)} />
              </div>
              <section className="rounded-xl border bg-card p-4">
                <h2 className="mb-4 font-semibold">{t("kpis.revenue")}</h2>
                <div className="flex h-48 items-end gap-2" role="img" aria-label={t("kpis.revenue")}>
                  {k.revenue_by_month.map((m) => {
                    const max = Math.max(1, ...k.revenue_by_month.map((x) => x.cents));
                    return (
                      <div key={m.month} className="flex flex-1 flex-col items-center gap-1">
                        <div className="w-full rounded-t-md bg-primary/80" style={{ height: `${(m.cents / max) * 100}%`, minHeight: m.cents ? 2 : 0 }} title={euro(m.cents, locale)} />
                        <span className="text-[11px] text-muted-foreground">{months[m.month - 1]}</span>
                      </div>
                    );
                  })}
                </div>
                <table className="sr-only">
                  <tbody>
                    {k.revenue_by_month.map((m) => <tr key={m.month}><th>{months[m.month - 1]}</th><td>{euro(m.cents, locale)}</td></tr>)}
                  </tbody>
                </table>
              </section>
              <div className="grid gap-6 lg:grid-cols-2">
                <section className="rounded-xl border bg-card p-4">
                  <h2 className="mb-4 font-semibold">{t("kpis.utilization")}</h2>
                  <Bars items={k.utilization_28_days.map((u) => ({ label: u.name, value: u.rate, color: u.color }))} format={(n) => percent(n, locale)} />
                </section>
                <section className="rounded-xl border bg-card p-4">
                  <h2 className="mb-4 font-semibold">{t("kpis.by_status")}</h2>
                  <Bars items={Object.entries(k.students_by_status).map(([s, n]) => ({ label: t(`status.${s}` as MessageKey), value: n }))} format={String} />
                  <h2 className="mt-6 mb-4 font-semibold">{t("kpis.by_type")}</h2>
                  <Bars items={Object.entries(k.lessons_by_type).map(([c, n]) => ({ label: c, value: n }))} format={String} />
                </section>
              </div>
            </div>
          );
        }}
      </QueryView>
    </>
  );
}
