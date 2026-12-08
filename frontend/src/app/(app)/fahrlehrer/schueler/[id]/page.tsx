"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PageHeader, QueryView } from "@/components/app/states";
import { ProgressPanel } from "@/components/domain/progress";
import { LessonTable } from "@/components/domain/lessons";
import { api, type Paginated } from "@/lib/api";
import { toastError } from "@/lib/form-errors";
import { useI18n } from "@/lib/i18n";
import type { Lesson, Progress } from "@/lib/types";

export default function InstructorStudentPage() {
  const { id } = useParams<{ id: string }>();
  const { t } = useI18n();
  const qc = useQueryClient();
  const progress = useQuery({ queryKey: ["progress", id], queryFn: async () => (await api<{ data: Progress }>(`/students/${id}/progress`)).data });
  const lessons = useQuery({ queryKey: ["student-lessons", id, "instr"], queryFn: () => api<Paginated<Lesson>>(`/students/${id}/lessons?per_page=30`) });
  const confirm = useMutation({
    mutationFn: (confirmed: boolean) => api(`/students/${id}/confirm-readiness`, { method: "POST", json: { confirmed } }),
    onSuccess: () => { toast.success(t("common.saved")); qc.invalidateQueries({ queryKey: ["progress", id] }); },
    onError: (e) => toastError(e, t("common.error")),
  });
  const name = lessons.data?.data[0]?.student?.name ?? "";
  const judgement = progress.data?.readiness.items.some((i) => i.mode === "instructor_judgement");
  return (
    <>
      <PageHeader
        title={name || t("student.tab.progress")}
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
            <a className="inline-flex h-8 items-center rounded-lg border px-2.5 text-sm font-medium hover:bg-muted" href={`/api/v1/students/${id}/training-record.pdf`} target="_blank" rel="noopener">
              {t("student.training_record")}
            </a>
            <Link href="/fahrlehrer/schueler" className="inline-flex h-8 items-center px-2 text-sm text-primary hover:underline">{t("common.back")}</Link>
          </>
        }
      />
      <div className="grid gap-6">
        <QueryView query={progress}>{(p) => <ProgressPanel progress={p} />}</QueryView>
        <QueryView query={lessons} isEmpty={(d) => d.data.length === 0} emptyText={t("lesson.empty")}>
          {(d) => <LessonTable lessons={d.data} show="instructor" />}
        </QueryView>
      </div>
    </>
  );
}
