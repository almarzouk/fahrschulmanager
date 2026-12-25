"use client";

import { useQuery } from "@tanstack/react-query";
import { PageHeader, QueryView } from "@/components/app/states";
import { AvailabilityTable } from "@/components/domain/availability";
import { api } from "@/lib/api";
import { date, hours } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { MessageKey } from "@/lib/messages/de";
import type { Instructor } from "@/lib/types";

export default function MyHoursPage() {
  const { t, locale } = useI18n();
  const q = useQuery({ queryKey: ["instructor-me"], queryFn: async () => (await api<{ data: Instructor }>("/instructor/me")).data });
  return (
    <>
      <PageHeader title={t("hours.title")} />
      <QueryView query={q}>
        {(i) => (
          <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <section className="panel p-5">
              <h2 className="mb-1 card-title">{t("instructors.availability")}</h2>
              <p className="mb-3 text-sm text-muted-foreground">{t("instructors.daily_max")}: {hours(i.daily_max_minutes, locale)} h, {i.branch?.name}</p>
              <AvailabilityTable availability={i.availability ?? []} />
            </section>
            <section className="panel p-5">
              <h2 className="mb-3 card-title">{t("instructors.absences")}</h2>
              {i.absences?.length ? (
                <ul className="divide-y">
                  {i.absences.map((a) => (
                    <li key={a.id} className="py-2">{date(a.starts_on, locale)} – {date(a.ends_on, locale)} · {t(`instructors.absence.${a.reason}` as MessageKey)}</li>
                  ))}
                </ul>
              ) : <p className="text-sm text-muted-foreground">{t("common.none")}</p>}
            </section>
          </div>
        )}
      </QueryView>
    </>
  );
}
