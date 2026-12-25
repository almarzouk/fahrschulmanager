"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Wrench } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Pill } from "@/components/app/bits";
import { Field, NativeSelect } from "@/components/app/form";
import { PageHeader, QueryView } from "@/components/app/states";
import { CarLane, ClassPlate, InspectionSticker, NumberPlate } from "@/components/road/details";
import { api } from "@/lib/api";
import { addDays, date, euro, isoDay } from "@/lib/format";
import { toastError } from "@/lib/form-errors";
import { useI18n } from "@/lib/i18n";
import type { MessageKey } from "@/lib/messages/de";

interface Vehicle {
  id: number;
  plate: string;
  make: string;
  model: string;
  transmission: "manual" | "automatic";
  license_class: string;
  hu_due_on: string | null;
  mileage_km: number;
  is_active: boolean;
  branch: { id: number; name: string };
  hu_due_in_days: number | null;
  lessons_this_month: number;
  cost_this_year_cents: number;
}

export default function VehiclesPage() {
  const { t, locale } = useI18n();
  const [block, setBlock] = useState<Vehicle | null>(null);
  const q = useQuery({ queryKey: ["vehicles"], queryFn: async () => (await api<{ data: Vehicle[] }>("/vehicles")).data });
  return (
    <>
      <PageHeader title={t("vehicles.title")} />
      <QueryView query={q} isEmpty={(d) => d.length === 0}>
        {(list) => (
          <ul className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {list.map((v) => {
              const hu = v.hu_due_in_days;
              return (
                <li key={v.id} className="drives panel flex flex-col overflow-hidden">
                  <div className="flex-1 p-5 pb-2">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <h2><NumberPlate plate={v.plate} className="text-[1.625rem] font-extrabold" /></h2>
                        <p className="mt-2.5 text-lg leading-tight font-bold">{v.make} {v.model}</p>
                        <p className="mt-1 flex flex-wrap items-center gap-2 text-muted-foreground">
                          <ClassPlate code={v.license_class} className="text-sm" /> {t(`vehicles.transmission.${v.transmission}` as MessageKey)}, {v.branch.name}
                        </p>
                      </div>
                      {v.hu_due_on ? <InspectionSticker due={v.hu_due_on} className="size-[84px] shrink-0" /> : null}
                    </div>
                    <dl className="facts mt-4">
                      <dt>{t("vehicles.hu")}</dt>
                      <dd className="flex flex-wrap items-center gap-2">
                        {date(v.hu_due_on, locale)}
                        {hu !== null ? (
                          <Pill tone={hu < 0 ? "red" : hu <= 30 ? "amber" : "green"}>
                            {hu < 0 ? t("vehicles.hu_over", { n: -hu }) : t("vehicles.hu_in", { n: hu })}
                          </Pill>
                        ) : null}
                      </dd>
                      <dt>{t("vehicles.mileage")}</dt>
                      <dd className="tabular-nums">{new Intl.NumberFormat(locale === "de" ? "de-DE" : "en-GB").format(v.mileage_km)} km</dd>
                      <dt>{t("vehicles.lessons_month")}</dt>
                      <dd className="tabular-nums">{v.lessons_this_month}</dd>
                      <dt>{t("vehicles.cost_year")}</dt>
                      <dd className="tabular-nums">{euro(v.cost_this_year_cents, locale)}</dd>
                    </dl>
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <Button size="sm" variant="outline" onClick={() => setBlock(v)}>
                        <Wrench aria-hidden /> {t("vehicles.block")}
                      </Button>
                      {!v.is_active ? <Pill tone="red">{t("instructors.inactive")}</Pill> : null}
                    </div>
                  </div>
                  <CarLane color={v.is_active ? "#46535f" : "#aab4bd"} bike={v.license_class.startsWith("A")} />
                </li>
              );
            })}
          </ul>
        )}
      </QueryView>
      <BlockDialog vehicle={block} onClose={() => setBlock(null)} />
    </>
  );
}

function BlockDialog({ vehicle, onClose }: { vehicle: Vehicle | null; onClose: () => void }) {
  const { t } = useI18n();
  const qc = useQueryClient();
  const tomorrow = isoDay(addDays(new Date(), 1));
  const [v, setV] = useState({ day: tomorrow, from: "08:00", to: "12:00", kind: "maintenance", note: "", cost: "" });
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setV({ ...v, [k]: e.target.value });
  const m = useMutation({
    mutationFn: () =>
      api<{ meta: { affected_lessons: number } }>(`/vehicles/${vehicle!.id}/blocks`, {
        method: "POST",
        json: {
          starts_at: `${v.day}T${v.from}:00`,
          ends_at: `${v.day}T${v.to}:00`,
          kind: v.kind,
          note: v.note || null,
          cost_cents: v.cost ? Math.round(Number(v.cost.replace(",", ".")) * 100) : null,
        },
      }),
    onSuccess: (r) => {
      toast.success(t("vehicles.blocked", { n: r.meta.affected_lessons }));
      qc.invalidateQueries({ queryKey: ["vehicles"] });
      qc.invalidateQueries({ queryKey: ["calendar"] });
      onClose();
    },
    onError: (e) => toastError(e, t("common.error")),
  });
  return (
    <Dialog open={!!vehicle} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("vehicles.block")}</DialogTitle>
          <DialogDescription>{vehicle?.plate}</DialogDescription>
        </DialogHeader>
        <form className="grid gap-3 sm:grid-cols-3" onSubmit={(e) => { e.preventDefault(); m.mutate(); }}>
          <Field label={t("common.date")}>{(p) => <Input {...p} type="date" value={v.day} onChange={set("day")} required />}</Field>
          <Field label={t("instructors.from")}>{(p) => <Input {...p} type="time" value={v.from} onChange={set("from")} required />}</Field>
          <Field label={t("instructors.to")}>{(p) => <Input {...p} type="time" value={v.to} onChange={set("to")} required />}</Field>
          <Field label={t("common.reason")} className="sm:col-span-2">
            {(p) => (
              <NativeSelect {...p} value={v.kind} onChange={set("kind")}>
                {["maintenance", "hu", "repair", "other"].map((k) => <option key={k} value={k}>{t(`vehicles.kind.${k}` as MessageKey)}</option>)}
              </NativeSelect>
            )}
          </Field>
          <Field label={`${t("common.amount")} €`}>{(p) => <Input {...p} inputMode="decimal" value={v.cost} onChange={set("cost")} />}</Field>
          <Field label={`${t("common.note")} (${t("common.optional")})`} className="sm:col-span-3">{(p) => <Input {...p} value={v.note} onChange={set("note")} maxLength={255} />}</Field>
          <DialogFooter className="sm:col-span-3">
            <Button type="button" variant="outline" onClick={onClose}>{t("common.cancel")}</Button>
            <Button type="submit" disabled={m.isPending}>{t("common.save")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
