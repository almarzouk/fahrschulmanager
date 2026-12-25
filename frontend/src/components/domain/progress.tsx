"use client";

import { cn } from "cn";
import { StationSign, type StationKey } from "@/components/road/route";
import { hours } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { MessageKey } from "@/lib/messages/de";
import type { Progress } from "@/lib/types";

export function ProgressPanel({ progress }: { progress: Progress }) {
  const { t, locale } = useI18n();
  const r = progress.readiness;
  const categories = Array.from(new Set(progress.skills.map((s) => s.category)));
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <div className="grid grid-cols-2 gap-5 max-sm:gap-3 md:grid-cols-4">
        <Stat label={t("progress.lessons_completed")} value={progress.lessons_completed} sub={t("progress.hours", { h: hours(progress.minutes_completed, locale) })} />
        <Stat label={t("progress.upcoming")} value={progress.lessons_upcoming} />
        <Stat label={t("progress.theory")} value={progress.theory_attended} />
        <Stat label={t("progress.skill_score")} value={`${progress.skill_score} %`} />
      </div>

      <section aria-labelledby="req" className="panel p-6">
        <h3 id="req" className="card-title mb-4">
          {t("progress.requirements")}
        </h3>
        <ul className="grid gap-x-10 sm:grid-cols-2">
          {r.items.map((item) => (
            <li key={item.key} className="flex items-center gap-4 border-t py-3">
              <StationSign station={item.key as StationKey} ok={item.ok} className="!size-12 shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-3 font-bold">
                  {t(`req.${item.key}` as MessageKey)}
                  <span className="shrink-0 tabular-nums">{item.mode === "instructor_judgement" ? item.done : t("station.count", { n: Math.min(item.done, item.required ?? 0), all: item.required ?? 0 })}</span>
                </span>
                {item.mode === "instructor_judgement" ? (
                  <span className="text-sm text-muted-foreground">{t("progress.judgement")}</span>
                ) : (
                  <span className="pips pips-sm mt-1.5" aria-hidden>
                    {Array.from({ length: item.required ?? 0 }, (_, i) => <i key={i} data-on={i < item.done ? "done" : undefined} />)}
                  </span>
                )}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="skills" className="panel p-6">
          <h3 id="skills" className="card-title mb-4">
            {t("progress.skills")}
          </h3>
          <div className="gap-x-10 md:columns-2 [&>div]:mb-6 [&>div]:break-inside-avoid">
            {categories.map((cat) => (
              <div key={cat}>
                <h4 className="mb-2 text-lg font-extrabold">{t(`skill.cat.${cat}` as MessageKey)}</h4>
                <ul className="[&>li]:border-t [&>li]:py-2">
                  {progress.skills
                    .filter((s) => s.category === cat)
                    .map((s) => (
                      <li key={s.id} className="flex items-center gap-3">
                        <span className="flex-1">{locale === "de" ? s.name_de : s.name_en}</span>
                        <RatingDots value={s.rating} />
                      </li>
                    ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
    </div>
  );
}

export function RatingDots({ value }: { value: number | null }) {
  const { t } = useI18n();
  const label = value ? t(`rating.${value}` as MessageKey) : "–";
  return (
    <span className="flex items-center gap-1" title={label} aria-label={label} role="img">
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className={cn("size-3 rounded-[3px]", value && n <= value ? (value >= 4 ? "bg-success" : value >= 3 ? "bg-primary" : "bg-warning") : "bg-road")} />
      ))}
    </span>
  );
}

function Stat({ label, value, sub }: { label: string; value: React.ReactNode; sub?: string }) {
  return (
    <div className="panel p-5">
      <p className="font-semibold text-muted-foreground">{label}</p>
      <p className="mt-1 text-4xl leading-none font-black tracking-tight">{value}</p>
      {sub ? <p className="mt-1.5 text-sm text-muted-foreground">{sub}</p> : null}
    </div>
  );
}
