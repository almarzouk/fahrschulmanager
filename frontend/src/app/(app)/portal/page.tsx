"use client";

import Link from "next/link";
import { CalendarPlus } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { StudentStatus } from "@/components/app/bits";
import { PageHeader, QueryView } from "@/components/app/states";
import { typeName } from "@/components/domain/lessons";
import { usePortal } from "@/components/domain/portal";
import { ProgressPanel } from "@/components/domain/progress";
import { euro, time, weekday, date } from "@/lib/format";
import { useI18n } from "@/lib/i18n";

export default function PortalHome() {
  const { t, locale } = useI18n();
  const q = usePortal();
  return (
    <QueryView query={q} rows={8}>
      {(d) => (
        <>
          <PageHeader
            title={t("portal.hello", { name: d.student.name.split(" ")[0] })}
            description={
              <span className="flex flex-wrap items-center gap-2">
                {d.student.number} · {t("common.class")} {d.student.license_class} · {d.student.branch}
                {d.student.instructor ? ` · ${d.student.instructor.name}` : ""} <StudentStatus status={d.student.status} />
              </span>
            }
            actions={<Link href="/portal/buchen" className={buttonVariants()}><CalendarPlus aria-hidden /> {t("nav.book")}</Link>}
          />
          <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
            <ProgressPanel progress={d.progress} />
            <div className="grid content-start gap-4">
              <section className="rounded-xl border bg-card p-4">
                <h2 className="mb-2 font-semibold">{t("portal.next")}</h2>
                {d.next_lessons.length ? (
                  <ul className="divide-y text-sm">
                    {d.next_lessons.map((l) => (
                      <li key={l.id} className="py-2">
                        <p className="font-medium">{weekday(l.starts_at, locale)} {date(l.starts_at, locale)}, {time(l.starts_at, locale)}</p>
                        <p className="text-muted-foreground">{typeName(l, locale)} · {l.instructor?.name}{l.vehicle ? ` · ${l.vehicle.plate}` : ""}</p>
                      </li>
                    ))}
                  </ul>
                ) : <p className="text-sm text-muted-foreground">{t("portal.no_next")}</p>}
                <Link href="/portal/termine" className="mt-2 inline-block text-sm text-primary hover:underline">{t("nav.lessons")} →</Link>
              </section>
              <section className="rounded-xl border bg-card p-4">
                <h2 className="mb-1 font-semibold">{t("portal.balance")}</h2>
                <p className={`text-2xl font-semibold tabular-nums ${d.account.balance > 0 ? "text-destructive" : "text-success"}`}>{euro(Math.abs(d.account.balance), locale)}</p>
                <p className="text-sm text-muted-foreground">{d.account.balance > 0 ? t("portal.balance.open") : d.account.balance < 0 ? t("portal.balance.credit") : ""}</p>
                <Link href="/portal/konto" className="mt-2 inline-block text-sm text-primary hover:underline">{t("nav.account")} →</Link>
              </section>
              <p className="rounded-xl bg-muted/60 p-3 text-xs text-muted-foreground">
                {t("portal.rules", { h: d.rules.cancel_deadline_hours, p: d.rules.late_cancel_fee_percent, max: d.rules.max_open_bookings })}
              </p>
            </div>
          </div>
        </>
      )}
    </QueryView>
  );
}
