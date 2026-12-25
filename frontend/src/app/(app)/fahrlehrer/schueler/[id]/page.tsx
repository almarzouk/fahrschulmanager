"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { PageHeader, QueryView } from "@/components/app/states";
import { StudentStatus } from "@/components/app/bits";
import { ClassPlate } from "@/components/road/details";
import { ProgressPanel } from "@/components/domain/progress";
import { LessonTable } from "@/components/domain/lessons";
import { StudentRoute } from "@/components/domain/student-route";
import { api, type Paginated } from "@/lib/api";
import { toastError } from "@/lib/form-errors";
import { useI18n } from "@/lib/i18n";
import type { Lesson, Progress, Student } from "@/lib/types";

export default function InstructorStudentPage() {
  const { id } = useParams<{ id: string }>();
  const { t } = useI18n();
  const qc = useQueryClient();
  const progress = useQuery({ queryKey: ["progress", id], queryFn: async () => (await api<{ data: Progress }>(`/students/${id}/progress`)).data });
  const lessons = useQuery({ queryKey: ["student-lessons", id, "instr"], queryFn: () => api<Paginated<Lesson>>(`/students/${id}/lessons?per_page=30`) });
  const mine = useQuery({ queryKey: ["my-students"], queryFn: async () => (await api<{ data: Student[] }>("/instructor/students")).data });
  const student = mine.data?.find((s) => String(s.id) === String(id));
  const confirm = useMutation({
    mutationFn: (confirmed: boolean) => api(`/students/${id}/confirm-readiness`, { method: "POST", json: { confirmed } }),
    onSuccess: () => { toast.success(t("common.saved")); qc.invalidateQueries({ queryKey: ["progress", id] }); },
    onError: (e) => toastError(e, t("common.error")),
  });
  const name = student?.full_name ?? lessons.data?.data[0]?.student?.name ?? "";
  const judgement = progress.data?.readiness.items.some((i) => i.mode === "instructor_judgement");
  return (
    <>
      <PageHeader
        title={name || t("student.tab.progress")}
        description={student ? <span className="flex flex-wrap items-center gap-2"><ClassPlate code={student.license_class ?? "–"} /> {student.number} <StudentStatus status={student.status} /></span> : undefined}
        actions={
          <>
            {judgement ? (
              <>
                <Button variant="outline" onClick={() => confirm.mutate(true)}>{t("student.readiness.confirm")}</Button>
                <Button variant="ghost" onClick={() => confirm.mutate(false)}>{t("student.readiness.revoke")}</Button>
              </>
            ) : (
              <Button variant="outline" onClick={() => confirm.mutate(true)}>{t("student.readiness.confirm")}</Button>
            )}
            <a className={buttonVariants({ variant: "outline" })} href={`/api/v1/students/${id}/training-record.pdf`} target="_blank" rel="noopener">
              {t("student.training_record")}
            </a>
            <Link href="/fahrlehrer/schueler" className={buttonVariants({ variant: "ghost" })}>{t("common.back")}</Link>
          </>
        }
      />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
        <QueryView query={progress}>{(p) => (
          <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
            <StudentRoute progress={p} passed={student?.status === "passed"} />
            <ProgressPanel progress={p} />
          </div>
        )}</QueryView>
        <QueryView query={lessons} isEmpty={(d) => d.data.length === 0} emptyText={t("lesson.empty")}>
          {(d) => <LessonTable lessons={d.data} show="instructor" />}
        </QueryView>
      </div>
    </>
  );
}
