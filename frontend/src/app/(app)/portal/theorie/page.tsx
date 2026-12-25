"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Pill } from "@/components/app/bits";
import { PageHeader, QueryView } from "@/components/app/states";
import { usePortal } from "@/components/domain/portal";
import { Seats } from "@/components/road/details";
import { api } from "@/lib/api";
import { useMeta } from "@/lib/auth";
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

const topicKey = (s: { topic: { kind: string; number: number } }) => `${s.topic.kind}-${s.topic.number}`;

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
  const meta = useMeta();
  const cls = usePortal().data?.student.license_class;
  return (
    <>
      <PageHeader title={t("theory.title")} />
      <QueryView query={q} isEmpty={(d) => d.length === 0} emptyText={t("theory.empty")}>
        {(list) => {
          const attended = new Set(list.filter((s) => s.my_status === "attended").map(topicKey));
          const topics = (meta.data?.theory_topics ?? []).filter((x) => !x.license_class || !cls || x.license_class === cls);
          const next = list.filter((s) => new Date(s.starts_at).getTime() > now);
          const past = list.filter((s) => new Date(s.starts_at).getTime() <= now && s.my_status).reverse();
          return (
            <div className="grid grid-cols-[minmax(0,1fr)] gap-8">
              {topics.length > 0 && (
                <section className="panel p-5 sm:p-6" aria-labelledby="topics">
                  <h2 id="topics" className="card-title">{t("topics.title")}</h2>
                  <p className="text-muted-foreground">{t("topics.note", { n: topics.filter((x) => attended.has(topicKey({ topic: x }))).length, all: topics.length })}</p>
                  <ul className="mt-5 grid gap-x-8 gap-y-3 sm:grid-cols-2 xl:grid-cols-3">
                    {topics.map((x) => (
                      <li key={x.id} className="flex items-center gap-3.5">
                        <span className="topic-plate" data-open={!attended.has(topicKey({ topic: x })) || undefined} aria-hidden>{x.number}</span>
                        <span className="min-w-0 leading-tight">
                          <span className="block text-sm text-muted-foreground">{x.kind === "basic" ? t("theory.basic") : t("theory.class")} {x.number}{attended.has(topicKey({ topic: x })) ? `, ${t("station.done")}` : `, ${t("station.open")}`}</span>
                          <span className="block font-bold">{locale === "de" ? x.title_de : x.title_en}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {next.length > 0 && (
                <section aria-labelledby="next">
                  <h2 id="next" className="mb-3 text-2xl font-black tracking-tight">{t("topics.next")}</h2>
                  <ul className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                    {next.map((s) => {
                      const full = s.attendees >= s.capacity;
                      return (
                        <li key={s.id} className="panel flex flex-col p-5">
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-semibold">{weekday(s.starts_at, locale)} {dateTime(s.starts_at, locale)}</p>
                            {s.my_status ? <Pill tone={s.my_status === "absent" ? "red" : "blue"}>{t(`theory.att.${s.my_status}` as MessageKey)}</Pill> : <Pill tone={attended.has(topicKey(s)) ? "gray" : "amber"}>{t(attended.has(topicKey(s)) ? "topics.again" : "topics.missing")}</Pill>}
                          </div>
                          <h3 className="mt-1 flex-1 text-xl leading-tight font-extrabold">{locale === "de" ? s.topic.title_de : s.topic.title_en}</h3>
                          <p className="mt-1 text-muted-foreground">{s.topic.kind === "basic" ? t("theory.basic") : t("theory.class")} {s.topic.number}, {s.instructor}</p>
                          <Seats taken={s.attendees} seats={s.capacity} className="mt-4" />
                          <div className="mt-3 flex items-center justify-between gap-3">
                            <span className="font-semibold tabular-nums">{t("theory.seats", { n: s.attendees, cap: s.capacity })}</span>
                            {s.my_status === "registered" ? (
                              <Button size="sm" variant="outline" onClick={() => reg.mutate({ id: s.id, on: false })} disabled={reg.isPending}>{t("theory.unregister")}</Button>
                            ) : !s.my_status ? (
                              <Button size="sm" variant={attended.has(topicKey(s)) ? "outline" : "default"} onClick={() => reg.mutate({ id: s.id, on: true })} disabled={full || reg.isPending}>{full ? t("theory.full") : t("theory.register")}</Button>
                            ) : null}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              )}
              {past.length > 0 && (
                <section aria-labelledby="past">
                  <h2 id="past" className="mb-3 text-2xl font-black tracking-tight">{t("topics.past")}</h2>
                  <ul className="panel divide-y px-5">
                    {past.map((s) => (
                      <li key={s.id} className="flex flex-wrap items-center gap-x-5 gap-y-1 py-3">
                        <span className="w-52 shrink-0 font-semibold whitespace-nowrap tabular-nums">{weekday(s.starts_at, locale)} {dateTime(s.starts_at, locale)}</span>
                        <span className="min-w-0 flex-1 basis-56 font-bold">{locale === "de" ? s.topic.title_de : s.topic.title_en}</span>
                        <span className="text-muted-foreground max-md:hidden">{s.instructor}</span>
                        <Pill tone={s.my_status === "attended" ? "green" : s.my_status === "absent" ? "red" : "blue"}>{t(`theory.att.${s.my_status}` as MessageKey)}</Pill>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          );
        }}
      </QueryView>
    </>
  );
}
