"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Field, NativeSelect } from "@/components/app/form";
import { EmptyState, PageHeader, QueryView } from "@/components/app/states";
import { usePortal } from "@/components/domain/portal";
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
  const [type, setType] = useState("practice");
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
              description={`${t("portal.book.with", { name: p.student.instructor.name })} · ${t("portal.rules", { h: p.rules.cancel_deadline_hours, p: p.rules.late_cancel_fee_percent, max: p.rules.max_open_bookings })}`}
            />
            <div className="mb-4 flex flex-wrap items-end gap-3">
              <Field label={t("portal.book.type")}>
                {(fp) => (
                  <NativeSelect {...fp} className="w-52" value={type} onChange={(e) => setType(e.target.value)}>
                    {(meta.data?.lesson_types ?? []).filter((lt) => ["practice", "overland", "highway", "night"].includes(lt.code)).map((lt) => <option key={lt.code} value={lt.code}>{locale === "de" ? lt.name_de : lt.name_en}</option>)}
                  </NativeSelect>
                )}
              </Field>
              <div className="flex gap-2">
                <Button variant="outline" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - 7))}>{t("common.prev")}</Button>
                <Button variant="outline" disabled={offset + 7 >= p.rules.booking_horizon_days} onClick={() => setOffset(offset + 7)}>{t("common.next")}</Button>
              </div>
            </div>
            <QueryView query={slots} isEmpty={(d) => d.length === 0} emptyText={t("calendar.no_slots")}>
              {() => (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {[...byDay.entries()].map(([day, list]) => (
                    <section key={day} className="rounded-xl border bg-card p-3">
                      <h2 className="mb-2 text-sm font-semibold">{weekday(list[0].starts_at, locale, "long")}, {date(list[0].starts_at, locale)}</h2>
                      <div className="flex flex-wrap gap-2">
                        {list.map((s) => (
                          <button key={s.starts_at} type="button" onClick={() => setPick(s)} className={cn("min-h-10 rounded-lg border px-3 text-sm font-medium tabular-nums hover:border-primary hover:bg-accent")}>
                            {time(s.starts_at, locale)}
                          </button>
                        ))}
                      </div>
                    </section>
                  ))}
                </div>
              )}
            </QueryView>
            <section className="mt-6 rounded-xl border bg-card p-4">
              <h2 className="mb-2 text-sm font-semibold">{t("portal.book.waitlist")}</h2>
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
