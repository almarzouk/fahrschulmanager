"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileText, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Pill } from "@/components/app/bits";
import { Field, NativeSelect } from "@/components/app/form";
import { ErrorState, LoadingState, PageHeader } from "@/components/app/states";
import { AvailabilityTable } from "@/components/domain/availability";
import { ClassPlate } from "@/components/road/details";
import { api } from "@/lib/api";
import { useMeta } from "@/lib/auth";
import { addDays, date, hours, isoDay } from "@/lib/format";
import { toastError } from "@/lib/form-errors";
import { useI18n } from "@/lib/i18n";
import type { MessageKey } from "@/lib/messages/de";
import type { Instructor } from "@/lib/types";

export default function InstructorDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { t, locale } = useI18n();
  const meta = useMeta();
  const qc = useQueryClient();
  const [absence, setAbsence] = useState(false);
  const [reassign, setReassign] = useState(false);
  const [recordDay, setRecordDay] = useState(isoDay(new Date()));
  const q = useQuery({ queryKey: ["instructor", id], queryFn: async () => (await api<{ data: Instructor }>(`/instructors/${id}`)).data });
  const del = useMutation({
    mutationFn: (absenceId: number) => api(`/absences/${absenceId}`, { method: "DELETE" }),
    onSuccess: () => { toast.success(t("common.saved")); qc.invalidateQueries({ queryKey: ["instructor", id] }); },
    onError: (e) => toastError(e, t("common.error")),
  });

  if (q.isPending) return <LoadingState rows={6} />;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  const i = q.data;
  return (
    <>
      <PageHeader
        title={i.name}
        description={
          <span className="flex flex-wrap items-center gap-2">
            {i.license_classes.map((c) => <ClassPlate key={c} code={c} className="text-sm" />)}
            {[i.branch?.name, i.email, i.phone].filter(Boolean).join(", ")}
          </span>
        }
        actions={
          <>
            <Button variant="outline" onClick={() => setReassign(true)}>{t("instructors.reassign")}</Button>
            <Button onClick={() => setAbsence(true)}><Plus aria-hidden /> {t("instructors.add_absence")}</Button>
          </>
        }
      />
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <section className="panel p-5">
          <h2 className="mb-3 card-title">{t("instructors.availability")}</h2>
          <p className="mb-2 text-sm text-muted-foreground">{t("instructors.daily_max")}: {hours(i.daily_max_minutes, locale)} h</p>
          <AvailabilityTable availability={i.availability ?? []} />
        </section>
        <section className="panel p-5">
          <h2 className="mb-3 card-title">{t("instructors.absences")}</h2>
          {i.absences?.length ? (
            <ul className="divide-y">
              {i.absences.map((a) => (
                <li key={a.id} className="flex items-center gap-3 py-2">
                  <span className="flex-1">
                    {date(a.starts_on, locale)} – {date(a.ends_on, locale)}, {t(`instructors.absence.${a.reason}` as MessageKey)}
                    {a.note ? <span className="text-muted-foreground">, {a.note}</span> : null}
                  </span>
                  <Button variant="ghost" size="icon-sm" aria-label={`${t("common.cancel")} ${date(a.starts_on, locale)}`} onClick={() => del.mutate(a.id)}>
                    <Trash2 aria-hidden />
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">{t("common.none")}</p>
          )}
        </section>
        <section className="panel p-5">
          <h2 className="mb-3 card-title">{t("instructors.daily_record")}</h2>
          <div className="flex flex-wrap items-end gap-2">
            <Field label={t("common.date")}>{(p) => <Input {...p} type="date" value={recordDay} onChange={(e) => setRecordDay(e.target.value)} className="w-44" />}</Field>
            <a className={buttonVariants({ variant: "outline" })} target="_blank" rel="noopener" href={`/api/v1/instructors/${i.id}/daily-record.pdf?date=${recordDay}`}>
              <FileText className="size-4" aria-hidden /> PDF
            </a>
          </div>
        </section>
      </div>
      <AbsenceDialog open={absence} onClose={() => setAbsence(false)} instructorId={i.id} />
      <ReassignDialog open={reassign} onClose={() => setReassign(false)} instructorId={i.id} others={(meta.data?.instructors ?? []).filter((x) => x.id !== i.id)} />
    </>
  );
}

function AbsenceDialog({ open, onClose, instructorId }: { open: boolean; onClose: () => void; instructorId: number }) {
  const { t } = useI18n();
  const qc = useQueryClient();
  const [v, setV] = useState({ starts_on: isoDay(addDays(new Date(), 1)), ends_on: isoDay(addDays(new Date(), 1)), reason: "vacation", note: "" });
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setV({ ...v, [k]: e.target.value });
  const m = useMutation({
    mutationFn: () => api(`/instructors/${instructorId}/absences`, { method: "POST", json: { ...v, note: v.note || null } }),
    onSuccess: () => { toast.success(t("common.saved")); qc.invalidateQueries({ queryKey: ["instructor"] }); onClose(); },
    onError: (e) => toastError(e, t("common.error")),
  });
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>{t("instructors.add_absence")}</DialogTitle></DialogHeader>
        <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); m.mutate(); }}>
          <Field label={t("instructors.from")}>{(p) => <Input {...p} type="date" value={v.starts_on} onChange={set("starts_on")} required />}</Field>
          <Field label={t("instructors.to")}>{(p) => <Input {...p} type="date" value={v.ends_on} min={v.starts_on} onChange={set("ends_on")} required />}</Field>
          <Field label={t("common.reason")} className="sm:col-span-2">
            {(p) => (
              <NativeSelect {...p} value={v.reason} onChange={set("reason")}>
                {["vacation", "sick", "training", "other"].map((r) => <option key={r} value={r}>{t(`instructors.absence.${r}` as MessageKey)}</option>)}
              </NativeSelect>
            )}
          </Field>
          <Field label={`${t("common.note")} (${t("common.optional")})`} className="sm:col-span-2">{(p) => <Input {...p} value={v.note} onChange={set("note")} maxLength={255} />}</Field>
          <DialogFooter className="sm:col-span-2">
            <Button type="button" variant="outline" onClick={onClose}>{t("common.cancel")}</Button>
            <Button type="submit" disabled={m.isPending}>{t("common.save")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ReassignDialog({ open, onClose, instructorId, others }: { open: boolean; onClose: () => void; instructorId: number; others: { id: number; first_name: string; last_name: string }[] }) {
  const { t } = useI18n();
  const qc = useQueryClient();
  const [day, setDay] = useState(isoDay(new Date()));
  const [to, setTo] = useState("");
  const m = useMutation({
    mutationFn: () => api<{ data: { moved?: number } | unknown[] }>(`/instructors/${instructorId}/reassign`, { method: "POST", json: { date: day, to_instructor_id: Number(to) } }),
    onSuccess: (r) => {
      const d = r.data as { moved?: number } | unknown[];
      const n = Array.isArray(d) ? d.length : (d.moved ?? 0);
      toast.success(t("instructors.reassigned", { n }));
      qc.invalidateQueries({ queryKey: ["calendar"] });
      onClose();
    },
    onError: (e) => toastError(e, t("common.error")),
  });
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>{t("instructors.reassign")}</DialogTitle></DialogHeader>
        <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); if (to) m.mutate(); }}>
          <Field label={t("common.date")}>{(p) => <Input {...p} type="date" min={isoDay(new Date())} value={day} onChange={(e) => setDay(e.target.value)} required />}</Field>
          <Field label={t("instructors.reassign.to")}>
            {(p) => (
              <NativeSelect {...p} value={to} onChange={(e) => setTo(e.target.value)} required>
                <option value="">–</option>
                {others.map((o) => <option key={o.id} value={o.id}>{o.first_name} {o.last_name}</option>)}
              </NativeSelect>
            )}
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>{t("common.cancel")}</Button>
            <Button type="submit" disabled={!to || m.isPending}>{t("common.confirm")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
