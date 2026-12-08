"use client";

import { useI18n } from "@/lib/i18n";
import type { MessageKey } from "@/lib/messages/de";

export function AvailabilityTable({ availability }: { availability: { weekday: number; starts_at: string; ends_at: string }[] }) {
  const { t } = useI18n();
  return (
    <dl className="grid grid-cols-[8rem_1fr] gap-y-1.5 text-sm">
      {[1, 2, 3, 4, 5, 6, 7].map((d) => {
        const slots = availability.filter((a) => a.weekday === d);
        return (
          <div key={d} className="contents">
            <dt className="text-muted-foreground">{t(`weekday.${d}` as MessageKey)}</dt>
            <dd className="tabular-nums">{slots.length ? slots.map((s) => `${s.starts_at}–${s.ends_at}`).join(", ") : "–"}</dd>
          </div>
        );
      })}
    </dl>
  );
}
