"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Pill } from "@/components/app/bits";
import { PageHeader, QueryView } from "@/components/app/states";
import { api } from "@/lib/api";
import { dateTime, weekday } from "@/lib/format";
import { toastError } from "@/lib/form-errors";
import { useI18n } from "@/lib/i18n";
import { useNow } from "@/lib/use-now";
import type { MessageKey } from "@/lib/messages/de";

interface Session {
  id: number;
  starts_at: string;
  duration_minutes: number;
  topic: { kind: string; number: number; title_de: string; title_en: string };
  instructor: string;
  attendees: number;
  capacity: number;
  my_status: string | null;
}

export default function PortalTheoryPage() {
  const { t, locale } = useI18n();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["portal-theory"], queryFn: async () => (await api<{ data: Session[] }>("/portal/theory")).data });
  const reg = useMutation({
    mutationFn: ({ id, on }: { id: number; on: boolean }) => api(`/portal/theory/${id}/register`, { method: on ? "POST" : "DELETE" }),
    onSuccess: () => { toast.success(t("common.saved")); qc.invalidateQueries({ queryKey: ["portal-theory"] }); },
    onError: (e) => toastError(e, t("common.error")),
  });
  const now = useNow();
  return (
    <>
      <PageHeader title={t("theory.title")} />
      <QueryView query={q} isEmpty={(d) => d.length === 0} emptyText={t("theory.empty")}>
        {(list) => (
          <ul className="grid gap-3 md:grid-cols-2">
            {list.map((s) => {
              const future = new Date(s.starts_at).getTime() > now;
              const full = s.attendees >= s.capacity;
              return (
                <li key={s.id} className="rounded-xl border bg-card p-4">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm text-muted-foreground">{weekday(s.starts_at, locale)} {dateTime(s.starts_at, locale)}</p>
                    {s.my_status ? <Pill tone={s.my_status === "attended" ? "green" : s.my_status === "absent" ? "red" : "blue"}>{t(`theory.att.${s.my_status}` as MessageKey)}</Pill> : null}
                  </div>
                  <p className="mt-1 font-semibold">{s.topic.kind === "basic" ? t("theory.basic") : t("theory.class")} {s.topic.number}: {locale === "de" ? s.topic.title_de : s.topic.title_en}</p>
                  <p className="text-sm text-muted-foreground">{s.instructor} · {t("theory.seats", { n: s.attendees, cap: s.capacity })}</p>
                  {future ? (
                    <div className="mt-3">
                      {s.my_status === "registered" ? (
                        <Button size="sm" variant="outline" onClick={() => reg.mutate({ id: s.id, on: false })} disabled={reg.isPending}>{t("theory.unregister")}</Button>
                      ) : !s.my_status ? (
                        <Button size="sm" onClick={() => reg.mutate({ id: s.id, on: true })} disabled={full || reg.isPending}>{full ? t("theory.full") : t("theory.register")}</Button>
                      ) : null}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </QueryView>
    </>
  );
}
