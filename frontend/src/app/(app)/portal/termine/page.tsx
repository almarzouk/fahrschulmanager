"use client";

import { useQuery } from "@tanstack/react-query";
import { PageHeader, QueryView } from "@/components/app/states";
import { LessonTable } from "@/components/domain/lessons";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { useNow } from "@/lib/use-now";
import type { Lesson } from "@/lib/types";

export default function MyLessonsPage() {
  const { t } = useI18n();
  const now = useNow();
  const q = useQuery({ queryKey: ["portal-lessons"], queryFn: async () => (await api<{ data: Lesson[] }>("/portal/lessons")).data });
  return (
    <>
      <PageHeader title={t("nav.lessons")} />
      <QueryView query={q} isEmpty={(d) => d.length === 0} emptyText={t("lesson.empty")}>
        {(all) => {
          const upcoming = all.filter((l) => new Date(l.starts_at).getTime() > now).reverse();
          const past = all.filter((l) => new Date(l.starts_at).getTime() <= now);
          const inv = [["portal-lessons"], ["portal-overview"], ["portal-slots"]];
          return (
            <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
              <section>
                <h2 className="mb-2 card-title">{t("portal.lessons.upcoming")}</h2>
                {upcoming.length ? <LessonTable lessons={upcoming} cancelPath={(l) => `/portal/bookings/${l.id}/cancel`} invalidate={inv} /> : <p className="text-sm text-muted-foreground">{t("portal.no_next")}</p>}
              </section>
              <section>
                <h2 className="mb-2 card-title">{t("portal.lessons.past")}</h2>
                {past.length ? <LessonTable lessons={past} /> : <p className="text-sm text-muted-foreground">{t("lesson.empty")}</p>}
              </section>
            </div>
          );
        }}
      </QueryView>
    </>
  );
}
