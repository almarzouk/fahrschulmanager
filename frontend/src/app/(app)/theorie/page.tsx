"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Plus, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Pill } from "@/components/app/bits";
import { Field, NativeSelect } from "@/components/app/form";
import { LoadingState, PageHeader, QueryView } from "@/components/app/states";
import { Stepper } from "@/components/app/filters";
import { Seats } from "@/components/road/details";
import { api } from "@/lib/api";
import { useMeta } from "@/lib/auth";
import { addDays, dateTime, dayMonth, isoDay, startOfWeek, weekday } from "@/lib/format";
import { toastError } from "@/lib/form-errors";
import { useI18n } from "@/lib/i18n";
import type { MessageKey } from "@/lib/messages/de";

interface Session {
  id: number;
  starts_at: string;
  duration_minutes: number;
  capacity: number;
  attendees: number;
  topic: { id: number; kind: string; number: number; title_de: string; title_en: string; license_class: string | null };
  instructor: { id: number; name: string };
  branch: { id: number; name: string };
  attendance?: { student_id: number; name: string; number: string; status: string }[];
}

export default function TheoryPage() {
  const { t, locale } = useI18n();
  const meta = useMeta();
  const [monday, setMonday] = useState(() => startOfWeek(new Date()));
  const [branch, setBranch] = useState("");
  const [open, setOpen] = useState<number | null>(null);
  const [creating, setCreating] = useState(false);
  const from = isoDay(monday);
  const to = isoDay(addDays(monday, 13));
  const q = useQuery({
    queryKey: ["theory", from, branch],
    queryFn: async () => (await api<{ data: Session[] }>(`/theory-sessions?from=${from}&to=${to}${branch ? `&branch_id=${branch}` : ""}`)).data,
  });

  return (
    <>
      <PageHeader
        title={t("theory.title")}
        description={`${dayMonth(monday, locale)} – ${dayMonth(addDays(monday, 13), locale)}`}
        actions={
          <Button onClick={() => setCreating(true)}>
            <Plus aria-hidden /> {t("theory.new")}
          </Button>
        }
      />
      <div className="filters">
        <Stepper prev={t("calendar.prev")} next={t("calendar.next")} now={t("common.today")} at={from === isoDay(startOfWeek(new Date()))} onPrev={() => setMonday(addDays(monday, -14))} onNow={() => setMonday(startOfWeek(new Date()))} onNext={() => setMonday(addDays(monday, 14))} />
        <NativeSelect aria-label={t("common.branch")} className="w-48" value={branch} onChange={(e) => setBranch(e.target.value)}>
          <option value="">{t("common.branch")}: {t("common.all")}</option>
          {meta.data?.branches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </NativeSelect>
      </div>
      <QueryView query={q} isEmpty={(d) => d.length === 0} emptyText={t("theory.empty")}>
        {(sessions) => (
          <ul className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {sessions.map((s) => (
              <li key={s.id} className="panel flex flex-col p-5">
                <div className="flex flex-1 items-start gap-4">
                  <span className="topic-plate" aria-hidden>{s.topic.number}</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">
                      {weekday(s.starts_at, locale)} {dateTime(s.starts_at, locale)}, {s.duration_minutes} min
                    </p>
                    <h2 className="mt-0.5 text-xl leading-tight font-extrabold">{locale === "de" ? s.topic.title_de : s.topic.title_en}</h2>
                    <p className="mt-1 text-muted-foreground">
                      {s.topic.kind === "basic" ? t("theory.basic") : `${t("theory.class")} ${s.topic.license_class}`} {s.topic.number}, {s.instructor.name}, {s.branch.name}
                    </p>
                  </div>
                </div>
                <Seats taken={s.attendees} seats={s.capacity} className="mt-5" />
                <div className="mt-3 flex items-center justify-between">
                  <span className="font-semibold tabular-nums">{t("theory.seats", { n: s.attendees, cap: s.capacity })}</span>
                  <Button size="sm" variant="outline" onClick={() => setOpen(s.id)}>
                    <Users aria-hidden /> {t("theory.attendance")}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </QueryView>
      <AttendanceDialog id={open} onClose={() => setOpen(null)} />
      <CreateTheoryDialog open={creating} onClose={() => setCreating(false)} />
    </>
  );
}

function AttendanceDialog({ id, onClose }: { id: number | null; onClose: () => void }) {
  const { t, locale } = useI18n();
  const qc = useQueryClient();
  const [changes, setChanges] = useState<Record<number, string>>({});
  const q = useQuery({
    queryKey: ["theory-session", id],
    queryFn: async () => (await api<{ data: Session }>(`/theory-sessions/${id}`)).data,
    enabled: id !== null,
  });
  const save = useMutation({
    mutationFn: () =>
      api(`/theory-sessions/${id}/attendance`, {
        method: "POST",
        json: { entries: Object.entries(changes).map(([student_id, status]) => ({ student_id: Number(student_id), status })) },
      }),
    onSuccess: () => {
      toast.success(t("common.saved"));
      setChanges({});
      qc.invalidateQueries({ queryKey: ["theory-session", id] });
      qc.invalidateQueries({ queryKey: ["theory"] });
      onClose();
    },
    onError: (e) => toastError(e, t("common.error")),
  });
  return (
    <Dialog open={id !== null} onOpenChange={(o) => { if (!o) { setChanges({}); onClose(); } }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("theory.attendance")}</DialogTitle>
          {q.data ? (
            <DialogDescription>
              {locale === "de" ? q.data.topic.title_de : q.data.topic.title_en} · {dateTime(q.data.starts_at, locale)}
            </DialogDescription>
          ) : null}
        </DialogHeader>
        {q.isPending ? (
          <LoadingState rows={4} />
        ) : q.data?.attendance?.length ? (
          <ul className="divide-y">
            {q.data.attendance.map((a) => (
              <li key={a.student_id} className="flex items-center gap-3 py-2 text-sm">
                <span className="flex-1">
                  {a.name} <span className="text-xs text-muted-foreground">{a.number}</span>
                </span>
                <NativeSelect aria-label={a.name} className="w-36" value={changes[a.student_id] ?? a.status} onChange={(e) => setChanges({ ...changes, [a.student_id]: e.target.value })}>
                  {["registered", "attended", "absent"].map((s) => (
                    <option key={s} value={s}>
                      {t(`theory.att.${s}` as MessageKey)}
                    </option>
                  ))}
                </NativeSelect>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">{t("common.empty")}</p>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>{t("common.close")}</Button>
          <Button onClick={() => save.mutate()} disabled={!Object.keys(changes).length || save.isPending}>{t("common.save")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CreateTheoryDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t, locale } = useI18n();
  const meta = useMeta();
  const qc = useQueryClient();
  const [v, setV] = useState({ branch_id: "", theory_topic_id: "", instructor_id: "", day: isoDay(addDays(new Date(), 1)), at: "18:00", duration_minutes: "90", capacity: "20" });
  const m = useMutation({
    mutationFn: () =>
      api("/theory-sessions", {
        method: "POST",
        json: {
          branch_id: Number(v.branch_id),
          theory_topic_id: Number(v.theory_topic_id),
          instructor_id: Number(v.instructor_id),
          starts_at: `${v.day}T${v.at}:00`,
          duration_minutes: Number(v.duration_minutes),
          capacity: Number(v.capacity),
        },
      }),
    onSuccess: () => {
      toast.success(t("common.saved"));
      qc.invalidateQueries({ queryKey: ["theory"] });
      onClose();
    },
    onError: (e) => toastError(e, t("common.error")),
  });
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setV({ ...v, [k]: e.target.value });
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("theory.new")}</DialogTitle>
        </DialogHeader>
        <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); m.mutate(); }}>
          <Field label={t("theory.topic")} className="sm:col-span-2">
            {(p) => (
              <NativeSelect {...p} value={v.theory_topic_id} onChange={set("theory_topic_id")} required>
                <option value="">–</option>
                {meta.data?.theory_topics.map((tp) => (
                  <option key={tp.id} value={tp.id}>
                    {tp.kind === "basic" ? t("theory.basic") : `${t("theory.class")} ${tp.license_class}`} {tp.number}: {locale === "de" ? tp.title_de : tp.title_en}
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
          <Field label={t("common.branch")}>
            {(p) => (
              <NativeSelect {...p} value={v.branch_id} onChange={set("branch_id")} required>
                <option value="">–</option>
                {meta.data?.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </NativeSelect>
            )}
          </Field>
          <Field label={t("common.instructor")}>
            {(p) => (
              <NativeSelect {...p} value={v.instructor_id} onChange={set("instructor_id")} required>
                <option value="">–</option>
                {meta.data?.instructors.map((i) => <option key={i.id} value={i.id}>{i.first_name} {i.last_name}</option>)}
              </NativeSelect>
            )}
          </Field>
          <Field label={t("common.date")}>{(p) => <Input {...p} type="date" value={v.day} onChange={set("day")} required />}</Field>
          <Field label={t("common.time")}>{(p) => <Input {...p} type="time" value={v.at} onChange={set("at")} required />}</Field>
          <Field label={t("theory.duration")}>{(p) => <Input {...p} type="number" min={45} max={180} value={v.duration_minutes} onChange={set("duration_minutes")} />}</Field>
          <Field label={t("theory.capacity")}>{(p) => <Input {...p} type="number" min={1} max={60} value={v.capacity} onChange={set("capacity")} />}</Field>
          <DialogFooter className="sm:col-span-2">
            <Button type="button" variant="outline" onClick={onClose}>{t("common.cancel")}</Button>
            <Button type="submit" disabled={m.isPending}>{t("common.save")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

