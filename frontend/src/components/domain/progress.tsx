"use client";

import { CheckCircle2, Circle } from "lucide-react";
import { cn } from "cn";
import { Progress as Bar } from "@/components/ui/progress";
import { Pill } from "@/components/app/bits";
import { hours } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { MessageKey } from "@/lib/messages/de";
import type { Progress } from "@/lib/types";

export function ProgressPanel({ progress, compact = false }: { progress: Progress; compact?: boolean }) {
  const { t, locale } = useI18n();
  const r = progress.readiness;
  const categories = Array.from(new Set(progress.skills.map((s) => s.category)));
  return (
    <div className="grid gap-6">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label={t("progress.lessons_completed")} value={progress.lessons_completed} sub={t("progress.hours", { h: hours(progress.minutes_completed, locale) })} />
        <Stat label={t("progress.upcoming")} value={progress.lessons_upcoming} />
        <Stat label={t("progress.theory")} value={progress.theory_attended} />
        <Stat label={t("progress.skill_score")} value={`${progress.skill_score} %`} />
      </div>

      <section aria-labelledby="req" className="rounded-xl border bg-card p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 id="req" className="font-semibold">
            {t("progress.requirements")}
          </h3>
          <div className="flex flex-wrap gap-2">
            <Pill tone={r.ready_for_theory || r.theory_passed ? "green" : "gray"}>{t("progress.ready_theory")}</Pill>
            <Pill tone={r.ready_for_practical ? "green" : "gray"}>{t("progress.ready_practical")}</Pill>
          </div>
        </div>
        <ul className="grid gap-2 sm:grid-cols-2">
          {r.items.map((item) => {
            const pct = item.required ? Math.min(100, Math.round((item.done / item.required) * 100)) : item.ok ? 100 : 0;
            return (
              <li key={item.key} className="rounded-lg border p-3">
                <div className="flex items-center gap-2 text-sm">
                  {item.ok ? <CheckCircle2 className="size-4 text-success" aria-label="✓" /> : <Circle className="size-4 text-muted-foreground" aria-label="–" />}
                  <span className="flex-1 font-medium">{t(`req.${item.key}` as MessageKey)}</span>
                  <span className="tabular-nums text-muted-foreground">
                    {item.mode === "instructor_judgement" ? item.done : `${Math.min(item.done, item.required ?? 0)} / ${item.required}`}
                  </span>
                </div>
                {item.mode === "instructor_judgement" ? (
                  <p className="mt-1 text-xs text-muted-foreground">{t("progress.judgement")}</p>
                ) : (
                  <Bar value={pct} className="mt-2 h-1.5" aria-label={t(`req.${item.key}` as MessageKey)} />
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {!compact ? (
        <section aria-labelledby="skills" className="rounded-xl border bg-card p-4">
          <h3 id="skills" className="mb-3 font-semibold">
            {t("progress.skills")}
          </h3>
          <div className="grid gap-5 md:grid-cols-2">
            {categories.map((cat) => (
              <div key={cat}>
                <h4 className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">{t(`skill.cat.${cat}` as MessageKey)}</h4>
                <ul className="space-y-1.5">
                  {progress.skills
                    .filter((s) => s.category === cat)
                    .map((s) => (
                      <li key={s.id} className="flex items-center gap-3 text-sm">
                        <span className="flex-1">{locale === "de" ? s.name_de : s.name_en}</span>
                        <RatingDots value={s.rating} />
                      </li>
                    ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

export function RatingDots({ value }: { value: number | null }) {
  const { t } = useI18n();
  const label = value ? t(`rating.${value}` as MessageKey) : "–";
  return (
    <span className="flex items-center gap-1" title={label} aria-label={label} role="img">
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className={cn("size-2.5 rounded-full", value && n <= value ? (value >= 4 ? "bg-success" : value >= 3 ? "bg-primary" : "bg-warning") : "bg-muted")} />
      ))}
    </span>
  );
}

function Stat({ label, value, sub }: { label: string; value: React.ReactNode; sub?: string }) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
      {sub ? <p className="text-xs text-muted-foreground">{sub}</p> : null}
    </div>
  );
}
