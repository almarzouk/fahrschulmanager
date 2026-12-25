"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/app/form";
import { EmptyState, PageHeader, QueryView } from "@/components/app/states";
import { usePortal } from "@/components/domain/portal";
import { useUrlState } from "@/components/viz";
import { TypeSign } from "@/components/road/signs";
import { api, newIdempotencyKey } from "@/lib/api";
import { useMeta } from "@/lib/auth";
import { addDays, date, isoDay, time, weekday } from "@/lib/format";
import { toastError } from "@/lib/form-errors";
import { useI18n } from "@/lib/i18n";
import type { Slot } from "@/lib/types";

export default function BookPage() {
  const { t, locale } = useI18n();
  const qc = useQueryClient();
  const portal = usePortal();
  const meta = useMeta();
  const [offset, setOffset] = useState(0);
  const [type, setType] = useUrlState<string>("art", "practice");
  const [pick, setPick] = useState<Slot | null>(null);
  const [key, setKey] = useState(newIdempotencyKey);
  const [waitDay, setWaitDay] = useState(isoDay(addDays(new Date(), 3)));
  const from = isoDay(addDays(new Date(), offset));
  const to = isoDay(addDays(new Date(), offset + 6));
  const slots = useQuery({
    queryKey: ["portal-slots", from],
    queryFn: async () => (await api<{ data: Slot[] }>(`/portal/slots?from=${from}&to=${to}`)).data,
    enabled: !!portal.data?.student.instructor,
  });
  const byDay = useMemo(() => {
    const m = new Map<string, Slot[]>();
    for (const s of slots.data ?? []) {
      const k = isoDay(new Date(s.starts_at));
      m.set(k, [...(m.get(k) ?? []), s]);
    }
    return m;
  }, [slots.data]);

  const book = useMutation({
    mutationFn: () => api("/portal/bookings", { method: "POST", idempotencyKey: key, json: { starts_at: pick!.starts_at, lesson_type: type } }),
    onSuccess: () => {
      toast.success(t("lesson.booked"));
      setPick(null);
      setKey(newIdempotencyKey());
      qc.invalidateQueries({ queryKey: ["portal-slots"] });
      qc.invalidateQueries({ queryKey: ["portal-overview"] });
      qc.invalidateQueries({ queryKey: ["portal-lessons"] });
    },
    onError: (e) => { setKey(newIdempotencyKey()); toastError(e, t("common.error")); },
  });
  const waitlist = useMutation({
    mutationFn: () => api("/portal/waitlist", { method: "POST", json: { wanted_on: waitDay } }),
    onSuccess: () => toast.success(t("portal.book.waitlisted")),
    onError: (e) => toastError(e, t("common.error")),
  });

  return (
    <QueryView query={portal}>
      {(p) =>
        !p.student.instructor ? (
          <>
            <PageHeader title={t("portal.book.title")} />
            <EmptyState text={t("portal.book.no_instructor")} />
          </>
        ) : (
          <>
            <PageHeader
              title={t("portal.book.title")}
              description={`${t("portal.book.with", { name: p.student.instructor.name })}. ${t("portal.rules", { h: p.rules.cancel_deadline_hours, p: p.rules.late_cancel_fee_percent, max: p.rules.max_open_bookings })}`}
            />
            <div className="mb-4 flex flex-wrap items-end gap-3">
              <div role="group" aria-label={t("portal.book.type")} className="flex flex-wrap gap-2">
                {(meta.data?.lesson_types ?? []).filter((lt) => ["practice", "overland", "highway", "night"].includes(lt.code)).map((lt) => {
                  const need = p.progress.readiness.items.find((i) => i.key === lt.code);
                  const left = need?.required ? Math.max(0, need.required - need.done) : 0;
                  return (
                    <button key={lt.code} type="button" className="type-chip type-chip-lg" aria-pressed={type === lt.code} onClick={() => setType(lt.code)}>
                      <TypeSign code={lt.code} className="size-9" />
                      <span className="text-left leading-tight">
                        {locale === "de" ? lt.name_de : lt.name_en}
                        {left > 0 && <small>{t("book.open", { n: left })}</small>}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-2 sm:ml-auto">
                <Button variant="outline" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - 7))}>{t("common.prev")}</Button>
                <Button variant="outline" disabled={offset + 7 >= p.rules.booking_horizon_days} onClick={() => setOffset(offset + 7)}>{t("common.next")}</Button>
              </div>
            </div>
            <QueryView query={slots} isEmpty={(d) => d.length === 0} emptyText={t("calendar.no_slots")}>
              {() => (
                <section className="panel p-5 sm:p-6" aria-labelledby="free">
                  <h2 id="free" className="card-title">{t("book.free")}</h2>
                  <p className="text-muted-foreground">{t("book.free.note")}</p>
                  <ul className="mt-4">
                    {[...byDay.entries()].map(([day, list]) => (
                      <li key={day} className="flex gap-x-6 gap-y-3 border-t py-4 max-sm:flex-col sm:items-start">
                        <h3 className="w-36 shrink-0 leading-tight">
                          <span className="block text-xl font-extrabold">{weekday(list[0].starts_at, locale, "long")}</span>
                          <span className="text-muted-foreground">{date(list[0].starts_at, locale)}</span>
                        </h3>
                        <div className="flex flex-wrap gap-2">
                          {list.map((s) => (
                            <button key={s.starts_at} type="button" onClick={() => setPick(s)} className="time-plate">
                              {time(s.starts_at, locale)}
                            </button>
                          ))}
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </QueryView>
            <section className="panel mt-5 p-5 sm:p-6">
              <h2 className="card-title mb-3">{t("portal.book.waitlist")}</h2>
              <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); waitlist.mutate(); }}>
                <Field label={t("common.date")}>{(fp) => <Input {...fp} type="date" min={isoDay(new Date())} value={waitDay} onChange={(e) => setWaitDay(e.target.value)} className="w-44" />}</Field>
                <Button type="submit" variant="outline" disabled={waitlist.isPending}>{t("portal.book.waitlist_add")}</Button>
              </form>
            </section>
            <Dialog open={!!pick} onOpenChange={(o) => !o && setPick(null)}>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>{t("portal.book.title")}</DialogTitle>
                  <DialogDescription>{pick ? t("portal.book.confirm", { date: date(pick.starts_at, locale), time: time(pick.starts_at, locale) }) : ""}</DialogDescription>
                </DialogHeader>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setPick(null)}>{t("common.cancel")}</Button>
                  <Button onClick={() => book.mutate()} disabled={book.isPending}>
                    {book.isPending ? <Loader2 className="animate-spin" aria-hidden /> : null}
                    {t("common.confirm")}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </>
        )
      }
    </QueryView>
  );
}
