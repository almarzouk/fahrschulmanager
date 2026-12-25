"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Choice, type Option } from "@/components/viz";
import { useI18n } from "@/lib/i18n";

/** One day or week back, the current one, one forward. */
export function Stepper({ onPrev, onNow, onNext, now, prev, next, at }: { onPrev: () => void; onNow: () => void; onNext: () => void; now: string; prev: string; next: string; at: boolean }) {
  return (
    <div className="flex">
      <Button variant="outline" size="icon" className="rounded-r-none" aria-label={prev} onClick={onPrev}>
        <ChevronLeft className="size-5" aria-hidden />
      </Button>
      <Button variant="outline" className="-mx-0.5 rounded-none aria-pressed:bg-foreground aria-pressed:text-white" aria-pressed={at} onClick={onNow}>
        {now}
      </Button>
      <Button variant="outline" size="icon" className="rounded-l-none" aria-label={next} onClick={onNext}>
        <ChevronRight className="size-5" aria-hidden />
      </Button>
    </div>
  );
}

export const WEEKS = ["12", "26", "52"] as const;
export type Weeks = (typeof WEEKS)[number];

export function WeekSpan({ value, onChange }: { value: Weeks; onChange: (v: Weeks) => void }) {
  const { t } = useI18n();
  return <Choice<Weeks> label={t("dash.weeks.label")} options={WEEKS.map((w): Option<Weeks> => ({ value: w, label: t("dash.weeks", { n: w }) }))} value={value} onChange={onChange} />;
}
