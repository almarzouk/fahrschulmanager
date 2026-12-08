"use client";

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Field, NativeSelect } from "@/components/app/form";
import { api, newIdempotencyKey, type Paginated } from "@/lib/api";
import { useMeta } from "@/lib/auth";
import { isoDay, time } from "@/lib/format";
import { toastError } from "@/lib/form-errors";
import { useI18n } from "@/lib/i18n";
import type { Slot, Student } from "@/lib/types";

export function StudentPicker({ value, onChange }: { value: number | null; onChange: (id: number | null, s?: Student) => void }) {
  const { t } = useI18n();
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  useEffect(() => {
    const id = setTimeout(() => setDebounced(q), 250);
    return () => clearTimeout(id);
  }, [q]);
  const res = useQuery({
    queryKey: ["student-search", debounced],
    queryFn: () => api<Paginated<Student>>(`/students?per_page=15&status=active&q=${encodeURIComponent(debounced)}`),
  });
  return (
    <div className="grid gap-2">
      <Field label={t("common.student")}>
        {(p) => <Input {...p} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("students.search")} />}
      </Field>
      <NativeSelect
        aria-label={t("common.student")}
        size={5}
        className="h-auto py-1"
        value={value ?? ""}
        onChange={(e) => {
          const id = Number(e.target.value) || null;
          onChange(id, res.data?.data.find((s) => s.id === id));
        }}
      >
        {(res.data?.data ?? []).map((s) => (
          <option key={s.id} value={s.id}>
            {s.last_name}, {s.first_name} · {s.number} · {s.license_class}
          </option>
        ))}
      </NativeSelect>
    </div>
  );
}

export function BookLessonDialog({
  open,
  onClose,
  studentId,
  instructorId,
  day,
}: {
  open: boolean;
  onClose: () => void;
  studentId?: number;
  instructorId?: number;
  day?: string;
}) {
  const { t, locale } = useI18n();
  const meta = useMeta();
  const qc = useQueryClient();
  const [student, setStudent] = useState<number | null>(studentId ?? null);
  const [instructor, setInstructor] = useState<number | null>(instructorId ?? null);
  const [type, setType] = useState("practice");
  const [d, setD] = useState(day ?? isoDay(new Date()));
  const [start, setStart] = useState<string>("");
  const [manual, setManual] = useState("");
  const [vehicle, setVehicle] = useState("");
  const [key, setKey] = useState(newIdempotencyKey);

  useEffect(() => {
    if (open) {
      /* eslint-disable react-hooks/set-state-in-effect -- reset the form each time the dialog opens */
      setStudent(studentId ?? null);
      setInstructor(instructorId ?? null);
      setD(day ?? isoDay(new Date()));
      setStart("");
      setManual("");
      setVehicle("");
      setKey(newIdempotencyKey());
      /* eslint-enable react-hooks/set-state-in-effect */
    }
  }, [open, studentId, instructorId, day]);

  const slots = useQuery({
    queryKey: ["slots", instructor, d],
    queryFn: async () => (await api<{ data: Slot[] }>(`/instructors/${instructor}/slots?from=${d}&to=${d}`)).data,
    enabled: open && !!instructor && !!d,
  });

  const startsAt = useMemo(() => {
    if (start) return start;
    if (manual && d) return `${d}T${manual}:00`;
    return "";
  }, [start, manual, d]);

  const book = useMutation({
    mutationFn: () =>
      api("/lessons", {
        method: "POST",
        idempotencyKey: key,
        json: { student_id: student, instructor_id: instructor, lesson_type: type, starts_at: startsAt, vehicle_id: vehicle ? Number(vehicle) : null },
      }),
    onSuccess: () => {
      toast.success(t("lesson.booked"));
      qc.invalidateQueries({ queryKey: ["calendar"] });
      qc.invalidateQueries({ queryKey: ["student-lessons"] });
      qc.invalidateQueries({ queryKey: ["slots"] });
      onClose();
    },
    onError: (e) => {
      setKey(newIdempotencyKey());
      toastError(e, t("common.error"));
    },
  });

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t("calendar.new")}</DialogTitle>
          <DialogDescription>{t("calendar.slot_hint")}</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (student && instructor && startsAt) book.mutate();
          }}
        >
          {studentId ? null : <StudentPicker value={student} onChange={(id) => setStudent(id)} />}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("common.instructor")}>
              {(p) => (
                <NativeSelect {...p} value={instructor ?? ""} onChange={(e) => { setInstructor(Number(e.target.value) || null); setStart(""); }} required>
                  <option value="">–</option>
                  {meta.data?.instructors.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.first_name} {i.last_name}
                    </option>
                  ))}
                </NativeSelect>
              )}
            </Field>
            <Field label={t("lesson.type")}>
              {(p) => (
                <NativeSelect {...p} value={type} onChange={(e) => setType(e.target.value)}>
                  {meta.data?.lesson_types.map((lt) => (
                    <option key={lt.code} value={lt.code}>
                      {locale === "de" ? lt.name_de : lt.name_en} ({lt.default_minutes} min)
                    </option>
                  ))}
                </NativeSelect>
              )}
            </Field>
            <Field label={t("common.date")}>
              {(p) => <Input {...p} type="date" value={d} onChange={(e) => { setD(e.target.value); setStart(""); }} required />}
            </Field>
            <Field label={t("common.vehicle")}>
              {(p) => (
                <NativeSelect {...p} value={vehicle} onChange={(e) => setVehicle(e.target.value)}>
                  <option value="">{t("calendar.vehicle_auto")}</option>
                  {meta.data?.vehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.plate} · {v.make} {v.model} ({v.license_class})
                    </option>
                  ))}
                </NativeSelect>
              )}
            </Field>
          </div>
          {instructor ? (
            <fieldset>
              <legend className="mb-2 text-sm font-medium">{t("calendar.slot_hint")}</legend>
              {slots.isPending ? (
                <Loader2 className="size-5 animate-spin text-muted-foreground" aria-label={t("common.loading")} />
              ) : slots.data && slots.data.length ? (
                <div className="flex flex-wrap gap-2">
                  {slots.data.map((s) => (
                    <button
                      type="button"
                      key={s.starts_at}
                      aria-pressed={start === s.starts_at}
                      onClick={() => { setStart(s.starts_at); setManual(""); }}
                      className={cn(
                        "rounded-lg border px-3 py-1.5 text-sm tabular-nums transition-colors",
                        start === s.starts_at ? "border-primary bg-primary text-primary-foreground" : "hover:border-primary/50 hover:bg-accent",
                      )}
                    >
                      {time(s.starts_at, locale)}
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">{t("calendar.no_slots")}</p>
              )}
              <div className="mt-3 max-w-40">
                <Field label={`${t("calendar.start")} (${t("common.optional")})`}>
                  {(p) => <Input {...p} type="time" step={900} value={manual} onChange={(e) => { setManual(e.target.value); setStart(""); }} />}
                </Field>
              </div>
            </fieldset>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={!student || !instructor || !startsAt || book.isPending}>
              {book.isPending ? <Loader2 className="animate-spin" aria-hidden /> : null}
              {t("calendar.new")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
