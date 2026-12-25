"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, X } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Pagination, Pill } from "@/components/app/bits";
import { Field, NativeSelect } from "@/components/app/form";
import { PageHeader, QueryView } from "@/components/app/states";
import { ClassPlate } from "@/components/road/details";
import { api, pageMeta, type Paginated } from "@/lib/api";
import { useMeta } from "@/lib/auth";
import { date, dateTime } from "@/lib/format";
import { toastError } from "@/lib/form-errors";
import { useI18n } from "@/lib/i18n";
import type { MessageKey } from "@/lib/messages/de";

interface Enrollment {
  id: number;
  status: string;
  first_name: string;
  last_name: string;
  birth_date: string;
  email: string;
  phone: string | null;
  street: string;
  postal_code: string;
  city: string;
  guardian_name: string | null;
  message: string | null;
  created_at: string;
  decision_note: string | null;
  license_class: { id: number; code: string };
  license_class_id: number;
  branch: { id: number; name: string };
}

function age(b: string) {
  const d = new Date(b);
  const n = new Date();
  return n.getFullYear() - d.getFullYear() - (n < new Date(n.getFullYear(), d.getMonth(), d.getDate()) ? 1 : 0);
}

export default function EnrollmentsPage() {
  const { t, locale } = useI18n();
  const meta = useMeta();
  const qc = useQueryClient();
  const [status, setStatus] = useState("pending");
  const [page, setPage] = useState(1);
  const [accepting, setAccepting] = useState<Enrollment | null>(null);
  const [rejecting, setRejecting] = useState<Enrollment | null>(null);
  const [instructor, setInstructor] = useState("");
  const [result, setResult] = useState<{ student_id: number; student_number: string; initial_password: string } | null>(null);

  const q = useQuery({
    queryKey: ["enrollments", status, page],
    queryFn: () => api<Paginated<Enrollment>>(`/enrollments?status=${status}&page=${page}`),
  });
  const accept = useMutation({
    mutationFn: (e: Enrollment) =>
      api<{ data: { student_id: number; student_number: string; initial_password: string } }>(`/enrollments/${e.id}/accept`, {
        method: "POST",
        json: { instructor_id: instructor ? Number(instructor) : null },
      }),
    onSuccess: (r) => {
      toast.success(t("enrollments.accepted", { number: r.data.student_number }));
      setResult(r.data);
      setAccepting(null);
      qc.invalidateQueries({ queryKey: ["enrollments"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (e) => toastError(e, t("common.error")),
  });

  const fitting = meta.data?.instructors.filter((i) => !accepting || i.license_classes.includes(accepting.license_class.code)) ?? [];

  return (
    <>
      <PageHeader
        title={t("enrollments.title")}
        actions={
          <NativeSelect aria-label={t("common.status")} value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="w-44">
            {["pending", "accepted", "rejected", "all"].map((s) => (
              <option key={s} value={s}>
                {s === "all" ? t("common.all") : t(`enrollments.status.${s}` as MessageKey)}
              </option>
            ))}
          </NativeSelect>
        }
      />
      <QueryView query={q} isEmpty={(d) => d.data.length === 0} emptyText={t("enrollments.empty")}>
        {(d) => {
          const m = pageMeta(d);
          return (
            <>
              <ul className="grid gap-5 lg:grid-cols-2">
                {d.data.map((e) => {
                  const a = age(e.birth_date);
                  return (
                    <li key={e.id} className="panel flex flex-col p-5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-4">
                          <ClassPlate code={e.license_class.code} className="h-14 min-w-14 text-2xl" />
                          <div>
                            <h2 className="text-[1.375rem] leading-tight font-extrabold">
                              {e.first_name} {e.last_name}
                            </h2>
                            <p className="text-muted-foreground">
                              {t("common.class")} {e.license_class.code}, {e.branch.name}, {date(e.birth_date, locale)} ({a})
                            </p>
                          </div>
                        </div>
                        <div className="flex gap-1">
                          {a < 18 ? <Pill tone="amber">{t("student.minor")}</Pill> : null}
                          <Pill tone={e.status === "pending" ? "blue" : e.status === "accepted" ? "green" : "gray"}>{t(`enrollments.status.${e.status}` as MessageKey)}</Pill>
                        </div>
                      </div>
                      <dl className="facts mt-4">
                        <dt>{t("common.email")}</dt>
                        <dd className="break-all">{e.email}</dd>
                        <dt>{t("common.address")}</dt>
                        <dd>
                          {e.street}, {e.postal_code} {e.city}
                        </dd>
                        {e.guardian_name ? (
                          <>
                            <dt>{t("student.guardian")}</dt>
                            <dd>{e.guardian_name}</dd>
                          </>
                        ) : null}
                        <dt>{t("enrollments.received")}</dt>
                        <dd>{dateTime(e.created_at, locale)}</dd>
                      </dl>
                      {e.message ? <p className="mt-4 rounded-lg bg-muted px-4 py-3">{e.message}</p> : null}
                      {e.decision_note ? <p className="mt-2 text-sm text-muted-foreground">{e.decision_note}</p> : null}
                      {e.status === "pending" ? (
                        <div className="mt-auto flex gap-2 pt-5">
                          <Button size="sm" onClick={() => { setInstructor(""); setAccepting(e); }}>
                            <Check aria-hidden /> {t("enrollments.accept")}
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => setRejecting(e)}>
                            <X aria-hidden /> {t("enrollments.reject")}
                          </Button>
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
              <Pagination page={m.page} last={m.last} total={m.total} onPage={setPage} />
            </>
          );
        }}
      </QueryView>

      <Dialog open={!!accepting} onOpenChange={(o) => !o && setAccepting(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("enrollments.accept")}</DialogTitle>
            <DialogDescription>
              {accepting?.first_name} {accepting?.last_name}, {t("common.class")} {accepting?.license_class.code}
            </DialogDescription>
          </DialogHeader>
          <Field label={t("enrollments.assign_instructor")}>
            {(p) => (
              <NativeSelect {...p} value={instructor} onChange={(e) => setInstructor(e.target.value)}>
                <option value="">–</option>
                {fitting.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.first_name} {i.last_name}
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAccepting(null)}>
              {t("common.cancel")}
            </Button>
            <Button onClick={() => accepting && accept.mutate(accepting)} disabled={accept.isPending}>
              {t("enrollments.accept")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!result} onOpenChange={(o) => !o && setResult(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("enrollments.accepted", { number: result?.student_number ?? "" })}</DialogTitle>
            <DialogDescription>{t("students.initial_password", { pw: "" })}</DialogDescription>
          </DialogHeader>
          <p className="rounded-lg bg-muted px-3 py-2 font-mono text-lg select-all">{result?.initial_password}</p>
          <DialogFooter>
            <Link href={`/schueler/${result?.student_id}`} className={buttonVariants({})}>
              {t("common.open")}
            </Link>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <RejectDialog enrollment={rejecting} onClose={() => setRejecting(null)} />
    </>
  );
}

function RejectDialog({ enrollment, onClose }: { enrollment: Enrollment | null; onClose: () => void }) {
  const { t } = useI18n();
  const qc = useQueryClient();
  const [note, setNote] = useState("");
  const m = useMutation({
    mutationFn: () => api(`/enrollments/${enrollment!.id}/reject`, { method: "POST", json: { note } }),
    onSuccess: () => {
      toast.success(t("enrollments.rejected"));
      qc.invalidateQueries({ queryKey: ["enrollments"] });
      setNote("");
      onClose();
    },
    onError: (e) => toastError(e, t("common.error")),
  });
  return (
    <Dialog open={!!enrollment} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("enrollments.reject")}</DialogTitle>
        </DialogHeader>
        <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); if (note.trim()) m.mutate(); }}>
          <Field label={t("common.reason")}>
            {(p) => <textarea {...p} className="min-h-20 rounded-lg border px-2.5 py-2 text-sm" value={note} onChange={(e) => setNote(e.target.value)} maxLength={255} required />}
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>{t("common.cancel")}</Button>
            <Button type="submit" variant="destructive" disabled={!note.trim() || m.isPending}>{t("enrollments.reject")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
