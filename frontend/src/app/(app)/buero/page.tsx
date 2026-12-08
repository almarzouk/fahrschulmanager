"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle } from "lucide-react";
import { LessonStatus, StatCard } from "@/components/app/bits";
import { PageHeader, QueryView } from "@/components/app/states";
import { api } from "@/lib/api";
import { useMe } from "@/lib/auth";
import { date, euro, time } from "@/lib/format";
import { useI18n } from "@/lib/i18n";

interface Dashboard {
  today: {
    lessons: number;
    completed: number;
    items: { id: number; starts_at: string; ends_at: string; status: string; student: string; instructor: string; color: string; type: string; type_en: string; plate: string | null }[];
  };
  counts: { active_students: number; pending_enrollments: number; exams_next_14_days: number; overdue_invoices: number; open_cents: number; unread_messages: number };
  warnings: { hu_due: { id: number; plate: string; hu_due_on: string }[]; absent_today: { id: number; first_name: string; last_name: string }[] };
}

export default function DashboardPage() {
  const { t, locale } = useI18n();
  const me = useMe();
  const q = useQuery({ queryKey: ["dashboard"], queryFn: async () => (await api<{ data: Dashboard }>("/dashboard")).data });
  return (
    <>
      <PageHeader title={t("dashboard.title")} description={`${me.data?.school?.name ?? ""} · ${date(new Date().toISOString(), locale)}`} />
      <QueryView query={q} rows={8}>
        {(d) => (
          <div className="grid gap-6">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
              <StatCard label={t("dashboard.today")} value={d.today.lessons} sub={t("dashboard.completed", { done: d.today.completed, all: d.today.lessons })} href="/kalender" />
              <StatCard label={t("dashboard.active_students")} value={d.counts.active_students} href="/schueler" />
              <StatCard label={t("dashboard.pending_enrollments")} value={d.counts.pending_enrollments} href="/anmeldungen" tone={d.counts.pending_enrollments ? "amber" : undefined} />
              <StatCard label={t("dashboard.exams_14")} value={d.counts.exams_next_14_days} href="/pruefungen" />
              <StatCard label={t("dashboard.overdue")} value={d.counts.overdue_invoices} sub={`${t("dashboard.open_amount")}: ${euro(d.counts.open_cents, locale)}`} href="/mahnwesen" tone={d.counts.overdue_invoices ? "red" : undefined} />
              <StatCard label={t("dashboard.unread")} value={d.counts.unread_messages} href="/nachrichten" />
            </div>
            <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
              <section className="rounded-xl border bg-card" aria-labelledby="today">
                <h2 id="today" className="border-b px-4 py-3 font-semibold">
                  {t("dashboard.today")}
                </h2>
                {d.today.items.length === 0 ? (
                  <p className="px-4 py-8 text-center text-sm text-muted-foreground">{t("dashboard.no_lessons")}</p>
                ) : (
                  <ul className="divide-y">
                    {d.today.items.map((l) => (
                      <li key={l.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                        <span className="w-24 shrink-0 font-medium tabular-nums">
                          {time(l.starts_at, locale)}–{time(l.ends_at, locale)}
                        </span>
                        <span className="size-2.5 shrink-0 rounded-full" style={{ background: l.color }} aria-hidden />
                        <span className="min-w-0 flex-1 truncate">
                          <span className="font-medium">{l.student}</span>
                          <span className="text-muted-foreground"> · {l.instructor} · {locale === "de" ? l.type : l.type_en}{l.plate ? ` · ${l.plate}` : ""}</span>
                        </span>
                        <LessonStatus status={l.status} />
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              <section className="rounded-xl border bg-card" aria-labelledby="warnings">
                <h2 id="warnings" className="border-b px-4 py-3 font-semibold">
                  {t("dashboard.warnings")}
                </h2>
                <ul className="divide-y text-sm">
                  {d.warnings.hu_due.map((v) => (
                    <li key={`hu${v.id}`} className="flex gap-2 px-4 py-2.5">
                      <AlertTriangle className="size-4 shrink-0 text-warning" aria-hidden />
                      <Link href="/fahrzeuge" className="hover:underline">
                        {t("dashboard.hu_due", { plate: v.plate, date: date(v.hu_due_on, locale) })}
                      </Link>
                    </li>
                  ))}
                  {d.warnings.absent_today.map((i) => (
                    <li key={`ab${i.id}`} className="flex gap-2 px-4 py-2.5">
                      <AlertTriangle className="size-4 shrink-0 text-warning" aria-hidden />
                      <Link href={`/personal/${i.id}`} className="hover:underline">
                        {t("dashboard.absent", { name: `${i.first_name} ${i.last_name}` })}
                      </Link>
                    </li>
                  ))}
                  {d.warnings.hu_due.length + d.warnings.absent_today.length === 0 ? (
                    <li className="px-4 py-8 text-center text-muted-foreground">{t("dashboard.no_warnings")}</li>
                  ) : null}
                </ul>
              </section>
            </div>
          </div>
        )}
      </QueryView>
    </>
  );
}
