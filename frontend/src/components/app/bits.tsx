"use client";

import { cn } from "cn";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";
import type { MessageKey } from "@/lib/messages/de";

const tones = {
  green: "bg-[#d9eee2] text-[#12492d]",
  amber: "bg-[#ffe999] text-[#4a3500]",
  red: "bg-[#fbdcdc] text-[#8a0d14]",
  blue: "bg-[#dbe8f6] text-[#0a3f7f]",
  gray: "bg-secondary text-[#3f4851]",
} as const;

export type Tone = keyof typeof tones;

export function Pill({ tone = "gray", children, className }: { tone?: Tone; children: React.ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-[4px] px-2 py-0.5 text-xs font-bold whitespace-nowrap", tones[tone], className)}>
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

export function DemoBanner() {
  const { t } = useI18n();
  if (process.env.NEXT_PUBLIC_DEMO_MODE !== "true") return null;
  return (
    <div role="note" className="bg-secondary px-4 py-1 text-center text-xs font-semibold text-foreground">
      <span>{t("demo.banner")}</span> <span className="max-sm:hidden">{t("demo.banner.more")}</span>
    </div>
  );
}

export function LanguageSwitch({ className }: { className?: string }) {
  const { locale, setLocale, t } = useI18n();
  return (
    <div role="group" aria-label={t("nav.language")} className={cn("inline-flex gap-0.5 text-sm font-bold", className)}>
      {(["de", "en"] as const).map((l) => (
        <button
          key={l}
          type="button"
          aria-pressed={locale === l}
          onClick={() => setLocale(l)}
          className={cn("min-h-9 min-w-9 rounded-md px-1.5 uppercase", locale === l ? "bg-foreground text-white" : "text-foreground hover:bg-foreground/10")}
        >
          {l}
        </button>
      ))}
    </div>
  );
}

/** The priority-road diamond with a road that runs to the horizon. */
export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden>
      <rect x="8.3" y="8.3" width="31.4" height="31.4" rx="5" transform="rotate(45 24 24)" fill="#1b1f24" />
      <rect x="10.2" y="10.2" width="27.6" height="27.6" rx="3.6" transform="rotate(45 24 24)" fill="#fff" />
      <rect x="13.9" y="13.9" width="20.2" height="20.2" rx="2.2" transform="rotate(45 24 24)" fill="#fc0" />
      <path d="M18.2 32.4 22.4 15.6Q24 14 25.6 15.6L29.8 32.4 24 38.1Z" fill="#1b1f24" />
      <path d="M24 17.4v2.2M24 22v3M24 28v4.4" stroke="#fff" strokeWidth="1.7" />
    </svg>
  );
}

export function Logo({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 text-[1.375rem] leading-none font-extrabold tracking-tight", className)}>
      <Mark className="size-11 shrink-0" />
      <span className={compact ? "sr-only" : undefined}>FahrschulManager</span>
    </span>
  );
}
