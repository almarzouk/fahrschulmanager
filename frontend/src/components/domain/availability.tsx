"use client";

import { HoursLane } from "@/components/road/details";
import { useI18n } from "@/lib/i18n";
import type { MessageKey } from "@/lib/messages/de";

/** Working hours: every weekday is a piece of road, painted where the instructor works. */
export function AvailabilityTable({ availability }: { availability: { weekday: number; starts_at: string; ends_at: string }[] }) {
  const { t } = useI18n();
  return (
    <dl className="grid gap-y-1">
      {[1, 2, 3, 4, 5, 6, 7].map((d) => {
        const slots = availability.filter((a) => a.weekday === d);
        return (
          <div key={d} className="grid grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-x-4 py-1 sm:grid-cols-[6.5rem_minmax(0,1fr)_14.5rem]">
            <dt className="font-bold">{t(`weekday.${d}` as MessageKey)}</dt>
            <dd className="contents">
              <HoursLane slots={slots} />
              <span className="whitespace-nowrap max-sm:col-start-2 max-sm:mt-1 sm:tabular-nums sm:text-right">{slots.length ? slots.map((s) => `${s.starts_at}–${s.ends_at}`).join(", ") : t("hours.free")}</span>
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
