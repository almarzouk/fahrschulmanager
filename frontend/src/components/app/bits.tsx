"use client";

import { cn } from "cn";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";
import type { MessageKey } from "@/lib/messages/de";

const tones = {
  green: "bg-success/10 text-green-900 ring-success/25",
  amber: "bg-warning/10 text-amber-900 ring-warning/30",
  red: "bg-destructive/10 text-red-900 ring-destructive/25",
  blue: "bg-primary/10 text-teal-900 ring-primary/25",
  gray: "bg-muted text-muted-foreground ring-border",
} as const;

export type Tone = keyof typeof tones;

export function Pill({ tone = "gray", children, className }: { tone?: Tone; children: React.ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap", tones[tone], className)}>
      {children}
    </span>
  );
}

const studentTone: Record<string, Tone> = { active: "blue", exam_ready: "amber", passed: "green", paused: "gray", cancelled: "red" };
export function StudentStatus({ status }: { status: string }) {
  const { t } = useI18n();
  return <Pill tone={studentTone[status] ?? "gray"}>{t(`status.${status}` as MessageKey)}</Pill>;
}

const lessonTone: Record<string, Tone> = { booked: "blue", completed: "green", cancelled: "gray", late_cancelled: "amber", no_show: "red" };
export function LessonStatus({ status }: { status: string }) {
  const { t } = useI18n();
  return <Pill tone={lessonTone[status] ?? "gray"}>{t(`lesson.status.${status}` as MessageKey)}</Pill>;
}

export function InvoiceStatus({ status, overdue }: { status: string; overdue?: number }) {
  const { t } = useI18n();
  if (status === "open" && overdue && overdue > 0) return <Pill tone="red">{t("invoices.status.overdue")}</Pill>;
  const tone: Tone = status === "paid" ? "green" : status === "cancelled" ? "gray" : "amber";
  return <Pill tone={tone}>{t(`invoices.status.${status}` as MessageKey)}</Pill>;
}

export function Pagination({ page, last, onPage, total }: { page: number; last: number; total?: number; onPage: (p: number) => void }) {
  const { t } = useI18n();
  if (last <= 1) return total !== undefined ? <p className="mt-3 text-sm text-muted-foreground">{t("common.total", { n: total })}</p> : null;
  return (
    <nav aria-label="Pagination" className="mt-4 flex items-center justify-between gap-2 text-sm">
      <span className="text-muted-foreground">
        {t("common.page", { page, last })}
        {total !== undefined ? ` · ${t("common.total", { n: total })}` : ""}
      </span>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          <ChevronLeft aria-hidden /> {t("common.prev")}
        </Button>
        <Button variant="outline" size="sm" disabled={page >= last} onClick={() => onPage(page + 1)}>
          {t("common.next")} <ChevronRight aria-hidden />
        </Button>
      </div>
    </nav>
  );
}

export function StatCard({ label, value, sub, href, tone }: { label: string; value: React.ReactNode; sub?: React.ReactNode; href?: string; tone?: Tone }) {
  const body = (
    <>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className={cn("mt-1 text-2xl font-semibold tabular-nums", tone === "red" && "text-destructive", tone === "amber" && "text-warning")}>{value}</p>
      {sub ? <p className="mt-1 text-xs text-muted-foreground">{sub}</p> : null}
    </>
  );
  const cls = "rounded-xl border bg-card p-4 shadow-xs";
  return href ? (
    <a href={href} className={cn(cls, "block transition-colors hover:border-primary/40 hover:bg-accent/40")}>
      {body}
    </a>
  ) : (
    <div className={cls}>{body}</div>
  );
}

export function DemoBanner() {
  const { t } = useI18n();
  if (process.env.NEXT_PUBLIC_DEMO_MODE !== "true") return null;
  return (
    <div role="note" className="bg-amber-100 px-4 py-1.5 text-center text-xs font-medium text-amber-950 sm:text-sm">
      {t("demo.banner")}
    </div>
  );
}

export function LanguageSwitch({ className }: { className?: string }) {
  const { locale, setLocale, t } = useI18n();
  return (
    <div role="group" aria-label={t("nav.language")} className={cn("inline-flex rounded-lg border p-0.5 text-xs", className)}>
      {(["de", "en"] as const).map((l) => (
        <button
          key={l}
          type="button"
          aria-pressed={locale === l}
          onClick={() => setLocale(l)}
          className={cn("rounded-md px-2 py-1 font-medium uppercase", locale === l ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}
        >
          {l}
        </button>
      ))}
    </div>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-semibold", className)}>
      <svg viewBox="0 0 32 32" className="size-7" aria-hidden>
        <rect width="32" height="32" rx="8" className="fill-primary" />
        <path d="M9 22 L16 8 L23 22 M12 17 H20" stroke="white" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span>FahrschulManager</span>
    </span>
  );
}
