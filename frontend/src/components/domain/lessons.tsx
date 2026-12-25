"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { LessonStatus } from "@/components/app/bits";
import { Field } from "@/components/app/form";
import { NumberPlate } from "@/components/road/details";
import { TypeSign } from "@/components/road/signs";
import { api } from "@/lib/api";
import { date, dateTime, time, weekday } from "@/lib/format";
import { toastError } from "@/lib/form-errors";
import { useI18n } from "@/lib/i18n";
import { useNow } from "@/lib/use-now";
import type { Lesson } from "@/lib/types";
import { RatingDots } from "./progress";

export function typeName(l: Lesson, locale: string) {
  return l.type ? (locale === "de" ? l.type.name_de : l.type.name_en) : "";
}

/** Signature as an image: an SVG inside <img> cannot run scripts. */
export function SignatureImage({ svg, className }: { svg: string; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`} alt="Unterschrift" className={className} />
  );
}

export function LessonTable({
  lessons,
  show = "instructor",
  cancelPath,
  canWaive = false,
  invalidate = [],
}: {
  lessons: Lesson[];
  show?: "instructor" | "student";
  cancelPath?: (l: Lesson) => string;
  canWaive?: boolean;
  invalidate?: unknown[][];
}) {
  const { t, locale } = useI18n();
  const [detail, setDetail] = useState<Lesson | null>(null);
  const [cancel, setCancel] = useState<Lesson | null>(null);
  const [waive, setWaive] = useState<Lesson | null>(null);
  const now = useNow();
  return (
    <>
      <div className="overflow-x-auto panel">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("common.date")}</TableHead>
              <TableHead>{t("lesson.type")}</TableHead>
              <TableHead>{show === "instructor" ? t("common.instructor") : t("common.student")}</TableHead>
              <TableHead className="hidden md:table-cell">{t("common.vehicle")}</TableHead>
              <TableHead>{t("common.status")}</TableHead>
              <TableHead className="text-right">
                <span className="sr-only">{t("common.actions")}</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {lessons.map((l) => (
              <TableRow key={l.id}>
                <TableCell className="whitespace-nowrap">
                  <span className="text-muted-foreground">{weekday(l.starts_at, locale)}</span> {date(l.starts_at, locale)}{" "}
                  <span className="font-bold tabular-nums">
                    {time(l.starts_at, locale)}–{time(l.ends_at, locale)}
                  </span>
                </TableCell>
                <TableCell>
                  <span className="flex items-center gap-2.5 font-semibold"><TypeSign code={l.type?.code ?? "practice"} className="size-6 shrink-0" /> {typeName(l, locale)}</span>
                </TableCell>
                <TableCell>{show === "instructor" ? l.instructor?.name : l.student?.name}</TableCell>
                <TableCell className="hidden md:table-cell">{l.vehicle ? <NumberPlate plate={l.vehicle.plate} className="text-sm" /> : "–"}</TableCell>
                <TableCell>
                  <LessonStatus status={l.status} />
                  {l.fee_waived ? <span className="ml-1 text-xs text-muted-foreground">({t("lesson.waived")})</span> : null}
                </TableCell>
                <TableCell className="space-x-1 text-right whitespace-nowrap">
                  <Button variant="ghost" size="sm" onClick={() => setDetail(l)}>
                    {t("common.details")}
                  </Button>
                  {cancelPath && l.status === "booked" && new Date(l.starts_at).getTime() > now ? (
                    <Button variant="outline" size="sm" onClick={() => setCancel(l)}>
                      {t("lesson.cancel")}
                    </Button>
                  ) : null}
                  {canWaive && l.status === "late_cancelled" && !l.fee_waived ? (
                    <Button variant="outline" size="sm" onClick={() => setWaive(l)}>
                      {t("lesson.waive")}
                    </Button>
                  ) : null}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <LessonDetailDialog lesson={detail} onClose={() => setDetail(null)} />
      {cancelPath ? (
        <ReasonDialog
          open={!!cancel}
          title={t("lesson.cancel.title")}
          confirmLabel={t("lesson.cancel")}
          path={cancel ? cancelPath(cancel) : ""}
          successText={t("lesson.cancelled")}
          onClose={() => setCancel(null)}
          invalidate={invalidate}
        />
      ) : null}
      <ReasonDialog
        open={!!waive}
        title={t("lesson.waive")}
        confirmLabel={t("lesson.waive")}
        path={waive ? `/lessons/${waive.id}/waive-fee` : ""}
        successText={t("lesson.waived")}
        onClose={() => setWaive(null)}
        invalidate={invalidate}
        minLength={5}
      />
    </>
  );
}

export function ReasonDialog({
  open,
  title,
  description,
  confirmLabel,
  path,
  successText,
  onClose,
  invalidate,
  minLength = 1,
  destructive = true,
  idempotencyKey,
  onDone,
}: {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel: string;
  path: string;
  successText: string;
  onClose: () => void;
  invalidate: unknown[][];
  minLength?: number;
  destructive?: boolean;
  idempotencyKey?: string;
  onDone?: (data: unknown) => void;
}) {
  const { t } = useI18n();
  const qc = useQueryClient();
  const [reason, setReason] = useState("");
  const m = useMutation({
    mutationFn: () => api<{ data: unknown }>(path, { method: "POST", json: { reason }, idempotencyKey }),
    onSuccess: (res) => {
      toast.success(successText);
      invalidate.forEach((k) => qc.invalidateQueries({ queryKey: k }));
      setReason("");
      onDone?.(res?.data);
      onClose();
    },
    onError: (e) => toastError(e, t("common.error")),
  });
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description ? <DialogDescription>{description}</DialogDescription> : null}
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (reason.trim().length >= minLength) m.mutate();
          }}
          className="grid gap-4"
        >
          <Field label={t("common.reason")}>
            {(p) => <Input {...p} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={255} autoFocus required minLength={minLength} />}
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" variant={destructive ? "destructive" : "default"} disabled={m.isPending || reason.trim().length < minLength}>
              {confirmLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function LessonDetailDialog({ lesson, onClose, actions }: { lesson: Lesson | null; onClose: () => void; actions?: (l: Lesson) => React.ReactNode }) {
  const { t, locale } = useI18n();
  return (
    <Dialog open={!!lesson} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        {lesson ? (
          <>
            <DialogHeader>
              <DialogTitle>
                {typeName(lesson, locale)} · {date(lesson.starts_at, locale)} {time(lesson.starts_at, locale)}
              </DialogTitle>
              <DialogDescription>
                {lesson.student?.name ? `${lesson.student.name} · ` : ""}
                {lesson.instructor?.name}
                {lesson.vehicle ? ` · ${lesson.vehicle.plate}` : ""} · {t("common.minutes", { n: lesson.minutes })}
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-3 text-sm">
              <div className="flex items-center gap-2">
                <LessonStatus status={lesson.status} />
                {lesson.locked ? <span className="text-xs text-muted-foreground">{t("lesson.locked")}</span> : null}
              </div>
              {lesson.cancel_reason ? (
                <p>
                  <span className="text-muted-foreground">{t("common.reason")}:</span> {lesson.cancel_reason}
                </p>
              ) : null}
              {lesson.instructor_notes ? (
                <div>
                  <p className="text-muted-foreground">{t("lesson.notes")}</p>
                  <p className="whitespace-pre-wrap">{lesson.instructor_notes}</p>
                </div>
              ) : null}
              {lesson.start_km != null && lesson.end_km != null ? (
                <p>
                  <span className="text-muted-foreground">{t("lesson.km")}:</span> {t("lesson.km.range", { a: lesson.start_km, b: lesson.end_km })} ({lesson.end_km - lesson.start_km} km)
                </p>
              ) : null}
              {lesson.ratings && lesson.ratings.length ? (
                <p className="flex flex-wrap items-center gap-2">
                  <span className="text-muted-foreground">{t("progress.skills")}:</span>
                  {lesson.ratings.length}
                  <RatingDots value={Math.round(lesson.ratings.reduce((s, r) => s + r.rating, 0) / lesson.ratings.length)} />
                </p>
              ) : null}
              {lesson.signature ? (
                <div className="rounded-lg border bg-white p-2">
                  <SignatureImage svg={lesson.signature.svg} className="h-24 w-full object-contain" />
                  <p className="mt-1 text-xs text-muted-foreground">
                    {t("lesson.signed", { name: lesson.signature.signer_name })} · {dateTime(lesson.signature.signed_at, locale)}
                  </p>
                  <p className="font-mono text-xs break-all text-muted-foreground">SHA-256 {lesson.signature.hash}</p>
                </div>
              ) : null}
            </div>
            {actions ? <DialogFooter>{actions(lesson)}</DialogFooter> : null}
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
