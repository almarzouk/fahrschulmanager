"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarPlus, FileDown, FileText, Receipt, ShieldCheck, Trash2, Wallet } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Pill, StudentStatus } from "@/components/app/bits";
import { Field, NativeSelect } from "@/components/app/form";
import { ErrorState, LoadingState, PageHeader, QueryView } from "@/components/app/states";
import { AccountPanel } from "@/components/domain/account";
import { BookLessonDialog } from "@/components/domain/book-dialog";
import { LessonTable } from "@/components/domain/lessons";
import { MessageThread } from "@/components/domain/messages";
import { PaymentDialog } from "@/components/domain/payment-dialog";
import { ProgressPanel } from "@/components/domain/progress";
import { api, newIdempotencyKey, type Paginated } from "@/lib/api";
import { date, euro, isoDay } from "@/lib/format";
import { toastError } from "@/lib/form-errors";
import { useI18n } from "@/lib/i18n";
import type { MessageKey } from "@/lib/messages/de";
import type { Invoice, Lesson, Progress, StudentDetail } from "@/lib/types";

export default function StudentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { t, locale } = useI18n();
  const qc = useQueryClient();
  const router = useRouter();
  const [booking, setBooking] = useState(false);
  const [paying, setPaying] = useState(false);
  const [guardianOpen, setGuardianOpen] = useState(false);
  const [lessonPage, setLessonPage] = useState(1);

  const student = useQuery({ queryKey: ["student", id], queryFn: async () => (await api<{ data: StudentDetail }>(`/students/${id}`)).data });
  const progress = useQuery({ queryKey: ["progress", id], queryFn: async () => (await api<{ data: Progress }>(`/students/${id}/progress`)).data });
  const lessons = useQuery({
    queryKey: ["student-lessons", id, lessonPage],
    queryFn: () => api<Paginated<Lesson>>(`/students/${id}/lessons?per_page=25&page=${lessonPage}`),
  });

  const refresh = () => {
    ["student", "progress", "student-lessons", "account"].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
  };

  const activate = useMutation({
    mutationFn: () => api(`/students/${id}/contract/activate`, { method: "POST" }),
    onSuccess: () => { toast.success(t("common.saved")); refresh(); },
    onError: (e) => toastError(e, t("common.error")),
  });
  const invoice = useMutation({
    mutationFn: () => api<{ data: Invoice }>(`/students/${id}/invoices`, { method: "POST", idempotencyKey: newIdempotencyKey() }),
    onSuccess: (r) => { toast.success(t("student.invoice_created", { number: r.data.number })); refresh(); },
    onError: (e) => toastError(e, t("common.error")),
  });
  const confirm = useMutation({
    mutationFn: (confirmed: boolean) => api(`/students/${id}/confirm-readiness`, { method: "POST", json: { confirmed } }),
    onSuccess: () => { toast.success(t("common.saved")); refresh(); },
    onError: (e) => toastError(e, t("common.error")),
  });
  const anonymize = useMutation({
    mutationFn: () => api(`/students/${id}`, { method: "DELETE" }),
    onSuccess: () => { toast.success(t("student.anonymized")); router.push("/schueler"); },
    onError: (e) => toastError(e, t("common.error")),
  });
  const doc = useMutation({
    mutationFn: (v: { type: string; status: string }) => api(`/students/${id}/documents/${v.type}`, { method: "PATCH", json: { status: v.status } }),
    onSuccess: () => { toast.success(t("common.saved")); refresh(); },
    onError: (e) => toastError(e, t("common.error")),
  });
  const authority = useMutation({
    mutationFn: (status: string) =>
      api(`/students/${id}/authority-application`, {
        method: "PATCH",
        json: { status, ...(status === "submitted" ? { submitted_on: isoDay(new Date()) } : {}), ...(status === "approved" ? { approved_on: isoDay(new Date()) } : {}) },
      }),
    onSuccess: () => { toast.success(t("common.saved")); refresh(); },
    onError: (e) => toastError(e, t("common.error")),
  });

  if (student.isPending) return <LoadingState rows={8} />;
  if (student.isError) return <ErrorState error={student.error} onRetry={() => student.refetch()} />;
  const s = student.data;

  return (
    <>
      <PageHeader
        title={s.full_name}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-mono">{s.number}</span> · {t("common.class")} {s.license_class} · {s.branch?.name}
            <StudentStatus status={s.status} />
            {s.is_minor ? <Pill tone="amber">{t("student.minor")}</Pill> : null}
          </span>
        }
        actions={
          <>
            <Button onClick={() => setBooking(true)} disabled={s.anonymized}>
              <CalendarPlus aria-hidden /> {t("student.book_lesson")}
            </Button>
            <a className="inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-sm font-medium hover:bg-muted" href={`/api/v1/students/${s.id}/training-record.pdf`} target="_blank" rel="noopener">
              <FileText className="size-4" aria-hidden /> {t("student.training_record")}
            </a>
          </>
        }
      />
      <Tabs defaultValue="overview">
        <div className="overflow-x-auto">
          <TabsList>
            <TabsTrigger value="overview">{t("student.tab.overview")}</TabsTrigger>
            <TabsTrigger value="progress">{t("student.tab.progress")}</TabsTrigger>
            <TabsTrigger value="lessons">{t("student.tab.lessons")}</TabsTrigger>
            <TabsTrigger value="documents">{t("student.tab.documents")}</TabsTrigger>
            <TabsTrigger value="account">{t("student.tab.account")}</TabsTrigger>
            <TabsTrigger value="messages">{t("student.tab.messages")}</TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="overview" className="mt-4 grid gap-4 lg:grid-cols-2">
          <section className="rounded-xl border bg-card p-4">
            <h2 className="mb-3 font-semibold">{t("student.contact")}</h2>
            <dl className="grid grid-cols-[8rem_1fr] gap-y-1.5 text-sm">
              <dt className="text-muted-foreground">{t("common.birth_date")}</dt>
              <dd>{date(s.birth_date, locale)}</dd>
              <dt className="text-muted-foreground">{t("common.email")}</dt>
              <dd className="break-all">{s.email ?? "–"}</dd>
              <dt className="text-muted-foreground">{t("common.phone")}</dt>
              <dd>{s.phone ?? "–"}</dd>
              <dt className="text-muted-foreground">{t("common.address")}</dt>
              <dd>{s.street ? `${s.street}, ${s.postal_code} ${s.city}` : "–"}</dd>
            </dl>
          </section>
          <section className="rounded-xl border bg-card p-4">
            <h2 className="mb-3 font-semibold">{t("student.training")}</h2>
            <dl className="grid grid-cols-[8rem_1fr] gap-y-1.5 text-sm">
              <dt className="text-muted-foreground">{t("common.instructor")}</dt>
              <dd>{s.instructor?.name ?? "–"}</dd>
              <dt className="text-muted-foreground">{t("common.class")}</dt>
              <dd>
                {s.license_class} · {s.transmission === "automatic" ? t("vehicles.transmission.automatic") : t("vehicles.transmission.manual")}
              </dd>
              <dt className="text-muted-foreground">{t("student.contract")}</dt>
              <dd className="flex flex-wrap items-center gap-2">
                {s.contract ? (
                  <>
                    <span className="font-mono text-xs">{s.contract.number}</span>
                    <Pill tone={s.contract.status === "active" ? "green" : "amber"}>{t(`student.contract.status.${s.contract.status}` as MessageKey)}</Pill>
                    <a className="text-primary hover:underline" href={`/api/v1/students/${s.id}/contract.pdf`} target="_blank" rel="noopener">
                      PDF
                    </a>
                    {s.contract.status === "draft" ? (
                      <Button size="xs" onClick={() => activate.mutate()} disabled={activate.isPending}>
                        {t("student.contract.activate")}
                      </Button>
                    ) : null}
                  </>
                ) : (
                  "–"
                )}
              </dd>
              {s.account ? (
                <>
                  <dt className="text-muted-foreground">{t("portal.balance")}</dt>
                  <dd className={s.account.balance > 0 ? "font-medium text-destructive" : "font-medium"}>{euro(s.account.balance, locale)}</dd>
                </>
              ) : null}
            </dl>
          </section>
          {s.is_minor || s.guardian ? (
            <section className="rounded-xl border bg-card p-4">
              <h2 className="mb-3 font-semibold">{t("student.guardian")}</h2>
              {s.guardian ? (
                <div className="space-y-2 text-sm">
                  <p>
                    {s.guardian.name}
                    {s.guardian.email ? ` · ${s.guardian.email}` : ""}
                  </p>
                  <Pill tone={s.guardian.consent_given_at ? "green" : "red"}>
                    {s.guardian.consent_given_at ? `${t("student.guardian.consent")} (${date(s.guardian.consent_given_at, locale)})` : t("student.guardian.no_consent")}
                  </Pill>
                </div>
              ) : null}
              {!s.guardian?.consent_given_at ? (
                <Button size="sm" variant="outline" className="mt-3" onClick={() => setGuardianOpen(true)}>
                  <ShieldCheck aria-hidden /> {t("student.guardian.give")}
                </Button>
              ) : null}
            </section>
          ) : null}
          <section className="rounded-xl border bg-card p-4">
            <h2 className="mb-3 font-semibold">DSGVO</h2>
            <div className="flex flex-wrap gap-2">
              <a className="inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-sm font-medium hover:bg-muted" href={`/api/v1/students/${s.id}/export`} download>
                <FileDown className="size-4" aria-hidden /> {t("student.export")}
              </a>
              {!s.anonymized ? (
                <Button
                  variant="destructive"
                  onClick={() => {
                    if (window.confirm(t("student.anonymize.confirm"))) anonymize.mutate();
                  }}
                  disabled={anonymize.isPending}
                >
                  <Trash2 aria-hidden /> {t("student.anonymize")}
                </Button>
              ) : null}
            </div>
          </section>
        </TabsContent>

        <TabsContent value="progress" className="mt-4 grid gap-4">
          <div className="flex flex-wrap items-center gap-3">
            {s.readiness_confirmed_at ? (
              <>
                <Pill tone="green">{t("student.readiness.confirmed", { date: date(s.readiness_confirmed_at, locale) })}</Pill>
                <Button size="sm" variant="outline" onClick={() => confirm.mutate(false)}>
                  {t("student.readiness.revoke")}
                </Button>
              </>
            ) : (
              <Button size="sm" variant="outline" onClick={() => confirm.mutate(true)}>
                {t("student.readiness.confirm")}
              </Button>
            )}
          </div>
          <QueryView query={progress}>{(p) => <ProgressPanel progress={p} />}</QueryView>
        </TabsContent>

        <TabsContent value="lessons" className="mt-4">
          <QueryView query={lessons} isEmpty={(d) => d.data.length === 0} emptyText={t("lesson.empty")}>
            {(d) => (
              <>
                <LessonTable
                  lessons={d.data}
                  cancelPath={(l) => `/lessons/${l.id}/cancel`}
                  canWaive
                  invalidate={[["student-lessons"], ["account"], ["student"]]}
                />
                {(d.meta?.last_page ?? 1) > 1 ? (
                  <div className="mt-3 flex justify-end gap-2">
                    <Button size="sm" variant="outline" disabled={lessonPage <= 1} onClick={() => setLessonPage((p) => p - 1)}>
                      {t("common.prev")}
                    </Button>
                    <Button size="sm" variant="outline" disabled={lessonPage >= (d.meta?.last_page ?? 1)} onClick={() => setLessonPage((p) => p + 1)}>
                      {t("common.next")}
                    </Button>
                  </div>
                ) : null}
              </>
            )}
          </QueryView>
        </TabsContent>

        <TabsContent value="documents" className="mt-4 grid gap-4 lg:grid-cols-2">
          <section className="rounded-xl border bg-card p-4">
            <h2 className="mb-3 font-semibold">{t("student.tab.documents")}</h2>
            <ul className="divide-y">
              {s.documents.map((d) => (
                <li key={d.type} className="flex flex-wrap items-center gap-3 py-2.5 text-sm">
                  <span className="flex-1 font-medium">{t(`doc.${d.type}` as MessageKey)}</span>
                  {d.received_on ? <span className="text-xs text-muted-foreground">{date(d.received_on, locale)}</span> : null}
                  <NativeSelect
                    aria-label={t(`doc.${d.type}` as MessageKey)}
                    className="w-36"
                    value={d.status}
                    onChange={(e) => doc.mutate({ type: d.type, status: e.target.value })}
                  >
                    {["missing", "received", "verified"].map((st) => (
                      <option key={st} value={st}>
                        {t(`doc.status.${st}` as MessageKey)}
                      </option>
                    ))}
                  </NativeSelect>
                </li>
              ))}
            </ul>
          </section>
          <section className="rounded-xl border bg-card p-4">
            <h2 className="mb-3 font-semibold">{t("student.authority")}</h2>
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <NativeSelect
                aria-label={t("student.authority")}
                className="w-48"
                value={s.authority_application?.status ?? "not_submitted"}
                onChange={(e) => authority.mutate(e.target.value)}
              >
                {["not_submitted", "submitted", "approved", "rejected"].map((st) => (
                  <option key={st} value={st}>
                    {t(`student.authority.${st}` as MessageKey)}
                  </option>
                ))}
              </NativeSelect>
              {s.authority_application?.submitted_on ? <span className="text-muted-foreground">↗ {date(s.authority_application.submitted_on, locale)}</span> : null}
              {s.authority_application?.approved_on ? <span className="text-muted-foreground">✓ {date(s.authority_application.approved_on, locale)}</span> : null}
            </div>
          </section>
        </TabsContent>

        <TabsContent value="account" className="mt-4">
          <AccountPanel
            studentId={s.id}
            actions={
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => invoice.mutate()} disabled={invoice.isPending || (s.account?.unbilled ?? 0) <= 0}>
                  <Receipt aria-hidden /> {t("student.create_invoice")}
                </Button>
                <Button variant="outline" onClick={() => setPaying(true)}>
                  <Wallet aria-hidden /> {t("payments.new")}
                </Button>
              </div>
            }
          />
        </TabsContent>

        <TabsContent value="messages" className="mt-4">
          <MessageThread studentId={s.id} />
        </TabsContent>
      </Tabs>

      <BookLessonDialog open={booking} onClose={() => setBooking(false)} studentId={s.id} instructorId={s.instructor?.id} />
      <PaymentDialog open={paying} onClose={() => setPaying(false)} studentId={s.id} />
      <GuardianDialog open={guardianOpen} onClose={() => setGuardianOpen(false)} studentId={s.id} initialName={s.guardian?.name ?? ""} initialEmail={s.guardian?.email ?? ""} />
    </>
  );
}

function GuardianDialog({ open, onClose, studentId, initialName, initialEmail }: { open: boolean; onClose: () => void; studentId: number; initialName: string; initialEmail: string }) {
  const { t } = useI18n();
  const qc = useQueryClient();
  const [name, setName] = useState(initialName);
  const [email, setEmail] = useState(initialEmail);
  const m = useMutation({
    mutationFn: () => api(`/students/${studentId}/guardian`, { method: "PUT", json: { name, email: email || null, consent: true } }),
    onSuccess: () => { toast.success(t("common.saved")); qc.invalidateQueries({ queryKey: ["student"] }); onClose(); },
    onError: (e) => toastError(e, t("common.error")),
  });
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("student.guardian.give")}</DialogTitle>
          <DialogDescription>{t("enroll.guardian")}</DialogDescription>
        </DialogHeader>
        <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); m.mutate(); }}>
          <Field label={t("enroll.guardian_name")}>{(p) => <Input {...p} value={name} onChange={(e) => setName(e.target.value)} required />}</Field>
          <Field label={`${t("enroll.guardian_email")} (${t("common.optional")})`}>{(p) => <Input {...p} type="email" value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>{t("common.cancel")}</Button>
            <Button type="submit" disabled={!name || m.isPending}>{t("common.confirm")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
