"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Pagination, Pill } from "@/components/app/bits";
import { Field, NativeSelect } from "@/components/app/form";
import { PageHeader, QueryView } from "@/components/app/states";
import { StudentPicker } from "@/components/domain/book-dialog";
import { api, pageMeta, type Paginated } from "@/lib/api";
import { useMeta } from "@/lib/auth";
import { addDays, dateTime, isoDay } from "@/lib/format";
import { toastError } from "@/lib/form-errors";
import { useI18n } from "@/lib/i18n";
import type { MessageKey } from "@/lib/messages/de";

interface Exam {
  id: number;
  type: "theory" | "practical";
  attempt: number;
  scheduled_at: string;
  organization: string;
  location: string | null;
  result: "passed" | "failed" | "absent" | null;
  note: string | null;
  student: { id: number; name: string; number: string; license_class: string };
  instructor: { id: number; name: string } | null;
}

export default function ExamsPage() {
  const { t, locale } = useI18n();
  const [scope, setScope] = useState("upcoming");
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const [resulting, setResulting] = useState<Exam | null>(null);
  const q = useQuery({ queryKey: ["exams", scope, page], queryFn: () => api<Paginated<Exam>>(`/exams?scope=${scope}&page=${page}`) });

  return (
    <>
      <PageHeader
        title={t("exams.title")}
        actions={
          <Button onClick={() => setCreating(true)}>
            <Plus aria-hidden /> {t("exams.new")}
          </Button>
        }
      />
      <Tabs value={scope} onValueChange={(v) => { setScope(String(v)); setPage(1); }} className="mb-4">
        <TabsList>
          <TabsTrigger value="upcoming">{t("exams.upcoming")}</TabsTrigger>
          <TabsTrigger value="recent">{t("exams.recent")}</TabsTrigger>
        </TabsList>
      </Tabs>
      <QueryView query={q} isEmpty={(d) => d.data.length === 0} emptyText={t("exams.empty")}>
        {(d) => {
          const m = pageMeta(d);
          return (
            <>
              <div className="overflow-x-auto rounded-xl border bg-card">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("common.date")}</TableHead>
                      <TableHead>{t("common.student")}</TableHead>
                      <TableHead>{t("lesson.type")}</TableHead>
                      <TableHead className="hidden md:table-cell">{t("exams.organization")}</TableHead>
                      <TableHead>{t("common.status")}</TableHead>
                      <TableHead><span className="sr-only">{t("common.actions")}</span></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {d.data.map((e) => (
                      <TableRow key={e.id}>
                        <TableCell className="whitespace-nowrap">{dateTime(e.scheduled_at, locale)}</TableCell>
                        <TableCell>
                          <Link href={`/schueler/${e.student.id}`} className="font-medium text-primary hover:underline">{e.student.name}</Link>
                          <span className="ml-1 text-xs text-muted-foreground">{e.student.license_class}</span>
                        </TableCell>
                        <TableCell>
                          {t(`exams.type.${e.type}` as MessageKey)} · {t("exams.attempt", { n: e.attempt })}
                        </TableCell>
                        <TableCell className="hidden md:table-cell">{e.organization}{e.location ? `, ${e.location}` : ""}</TableCell>
                        <TableCell>
                          {e.result ? (
                            <Pill tone={e.result === "passed" ? "green" : e.result === "failed" ? "red" : "gray"}>{t(`exams.result.${e.result}` as MessageKey)}</Pill>
                          ) : (
                            <Pill tone="blue">{t("exams.upcoming")}</Pill>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          {!e.result && new Date(e.scheduled_at) <= new Date() ? (
                            <Button size="sm" variant="outline" onClick={() => setResulting(e)}>{t("exams.result")}</Button>
                          ) : null}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <Pagination page={m.page} last={m.last} total={m.total} onPage={setPage} />
            </>
          );
        }}
      </QueryView>
      <RegisterExamDialog open={creating} onClose={() => setCreating(false)} />
      <ResultDialog exam={resulting} onClose={() => setResulting(null)} />
    </>
  );
}

function RegisterExamDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useI18n();
  const meta = useMeta();
  const qc = useQueryClient();
  const [student, setStudent] = useState<number | null>(null);
  const [v, setV] = useState({ type: "theory", day: isoDay(addDays(new Date(), 7)), at: "09:00", organization: "TÜV SÜD", location: "", instructor_id: "" });
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setV({ ...v, [k]: e.target.value });
  const m = useMutation({
    mutationFn: () =>
      api("/exams", {
        method: "POST",
        json: { student_id: student, type: v.type, scheduled_at: `${v.day}T${v.at}:00`, organization: v.organization, location: v.location || null, instructor_id: v.instructor_id ? Number(v.instructor_id) : null },
      }),
    onSuccess: () => { toast.success(t("common.saved")); qc.invalidateQueries({ queryKey: ["exams"] }); onClose(); },
    onError: (e) => toastError(e, t("common.error")),
  });
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("exams.new")}</DialogTitle>
          <DialogDescription>{t("progress.requirements")}</DialogDescription>
        </DialogHeader>
        <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); if (student) m.mutate(); }}>
          <StudentPicker value={student} onChange={(id) => setStudent(id)} />
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t("lesson.type")}>
              {(p) => (
                <NativeSelect {...p} value={v.type} onChange={set("type")}>
                  <option value="theory">{t("exams.type.theory")}</option>
                  <option value="practical">{t("exams.type.practical")}</option>
                </NativeSelect>
              )}
            </Field>
            <Field label={t("exams.organization")}>{(p) => <Input {...p} value={v.organization} onChange={set("organization")} required maxLength={40} />}</Field>
            <Field label={t("common.date")}>{(p) => <Input {...p} type="date" value={v.day} onChange={set("day")} required />}</Field>
            <Field label={t("common.time")}>{(p) => <Input {...p} type="time" value={v.at} onChange={set("at")} required />}</Field>
            <Field label={`${t("exams.location")} (${t("common.optional")})`}>{(p) => <Input {...p} value={v.location} onChange={set("location")} />}</Field>
            {v.type === "practical" ? (
              <Field label={t("common.instructor")}>
                {(p) => (
                  <NativeSelect {...p} value={v.instructor_id} onChange={set("instructor_id")}>
                    <option value="">–</option>
                    {meta.data?.instructors.map((i) => <option key={i.id} value={i.id}>{i.first_name} {i.last_name}</option>)}
                  </NativeSelect>
                )}
              </Field>
            ) : null}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>{t("common.cancel")}</Button>
            <Button type="submit" disabled={!student || m.isPending}>{t("common.save")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ResultDialog({ exam, onClose }: { exam: Exam | null; onClose: () => void }) {
  const { t } = useI18n();
  const qc = useQueryClient();
  const [result, setResult] = useState("passed");
  const [note, setNote] = useState("");
  const m = useMutation({
    mutationFn: () => api(`/exams/${exam!.id}/result`, { method: "POST", json: { result, note: note || null } }),
    onSuccess: () => { toast.success(t("common.saved")); qc.invalidateQueries({ queryKey: ["exams"] }); onClose(); },
    onError: (e) => toastError(e, t("common.error")),
  });
  return (
    <Dialog open={!!exam} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("exams.result")}</DialogTitle>
          <DialogDescription>{exam?.student.name}</DialogDescription>
        </DialogHeader>
        <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); m.mutate(); }}>
          <Field label={t("common.status")}>
            {(p) => (
              <NativeSelect {...p} value={result} onChange={(e) => setResult(e.target.value)}>
                {["passed", "failed", "absent"].map((r) => <option key={r} value={r}>{t(`exams.result.${r}` as MessageKey)}</option>)}
              </NativeSelect>
            )}
          </Field>
          <Field label={`${t("common.note")} (${t("common.optional")})`}>{(p) => <Input {...p} value={note} onChange={(e) => setNote(e.target.value)} maxLength={255} />}</Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>{t("common.cancel")}</Button>
            <Button type="submit" disabled={m.isPending}>{t("common.save")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
