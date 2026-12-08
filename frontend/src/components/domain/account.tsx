"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CreditCard, FileDown } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { InvoiceStatus, Pill } from "@/components/app/bits";
import { QueryView } from "@/components/app/states";
import { api, newIdempotencyKey } from "@/lib/api";
import { date, euro } from "@/lib/format";
import { toastError } from "@/lib/form-errors";
import { useI18n } from "@/lib/i18n";
import type { AccountSummary, Invoice } from "@/lib/types";

interface Account {
  summary: AccountSummary;
  entries: { id: number; type: string; description: string; amount_cents: number; booked_on: string; invoice_id: number | null }[];
  invoices: Invoice[];
}

export function AccountSummaryCards({ summary }: { summary: AccountSummary }) {
  const { t, locale } = useI18n();
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      <Card label={t("portal.balance")} value={euro(summary.balance, locale)} strong tone={summary.balance > 0 ? "text-destructive" : "text-success"} />
      <Card label="Σ +" value={euro(summary.charged, locale)} />
      <Card label="Σ −" value={euro(summary.credited, locale)} />
      <Card label={locale === "de" ? "Noch nicht berechnet" : "Not yet invoiced"} value={euro(summary.unbilled, locale)} />
    </div>
  );
}

function Card({ label, value, strong, tone }: { label: string; value: string; strong?: boolean; tone?: string }) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`mt-1 tabular-nums ${strong ? "text-2xl font-semibold" : "text-lg font-medium"} ${tone ?? ""}`}>{value}</p>
    </div>
  );
}

export function AccountPanel({ studentId, canPay = false, actions }: { studentId: number; canPay?: boolean; actions?: React.ReactNode }) {
  const { t, locale } = useI18n();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["account", studentId], queryFn: async () => (await api<{ data: Account }>(`/students/${studentId}/account`)).data });
  const pay = useMutation({
    mutationFn: (id: number) => api(`/portal/invoices/${id}/pay`, { method: "POST", idempotencyKey: newIdempotencyKey() }),
    onSuccess: () => {
      toast.success(t("invoices.paid_ok"));
      qc.invalidateQueries({ queryKey: ["account", studentId] });
      qc.invalidateQueries({ queryKey: ["portal-overview"] });
    },
    onError: (e) => toastError(e, t("common.error")),
  });

  return (
    <QueryView query={q}>
      {(a) => (
        <div className="grid gap-6">
          <AccountSummaryCards summary={a.summary} />
          {actions}
          <section className="rounded-xl border bg-card" aria-labelledby="inv-h">
            <h3 id="inv-h" className="border-b px-4 py-3 font-semibold">
              {t("invoices.title")}
            </h3>
            {a.invoices.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-muted-foreground">{t("invoices.empty")}</p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("invoices.number")}</TableHead>
                      <TableHead>{t("invoices.issued")}</TableHead>
                      <TableHead>{t("invoices.due")}</TableHead>
                      <TableHead className="text-right">{t("invoices.gross")}</TableHead>
                      <TableHead className="text-right">{t("invoices.open")}</TableHead>
                      <TableHead>{t("common.status")}</TableHead>
                      <TableHead>
                        <span className="sr-only">{t("common.actions")}</span>
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {a.invoices.map((inv) => (
                      <TableRow key={inv.id}>
                        <TableCell className="font-medium">
                          {inv.number}
                          {inv.kind === "cancellation" ? <Pill className="ml-2">{t("invoices.kind.cancellation")}</Pill> : null}
                        </TableCell>
                        <TableCell>{date(inv.issued_on, locale)}</TableCell>
                        <TableCell>{date(inv.due_on, locale)}</TableCell>
                        <TableCell className="text-right tabular-nums">{euro(inv.gross_cents, locale)}</TableCell>
                        <TableCell className="text-right tabular-nums">{euro(inv.open_cents, locale)}</TableCell>
                        <TableCell>
                          <InvoiceStatus status={inv.status} overdue={inv.overdue_days} />
                        </TableCell>
                        <TableCell className="text-right whitespace-nowrap">
                          <a href={`/api/v1/invoices/${inv.id}/pdf`} target="_blank" rel="noopener" className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
                            <FileDown className="size-4" aria-hidden /> {t("invoices.pdf")}
                            <span className="sr-only"> {inv.number}</span>
                          </a>
                          {canPay && inv.status === "open" && inv.kind === "invoice" ? (
                            <Button size="sm" className="ml-3" disabled={pay.isPending} onClick={() => pay.mutate(inv.id)}>
                              <CreditCard aria-hidden /> {t("invoices.pay_online")}
                            </Button>
                          ) : null}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </section>
          <section className="rounded-xl border bg-card" aria-labelledby="led-h">
            <h3 id="led-h" className="border-b px-4 py-3 font-semibold">
              {locale === "de" ? "Kontobewegungen" : "Account entries"}
            </h3>
            <div className="max-h-[28rem] overflow-y-auto" tabIndex={0} role="region" aria-labelledby="led-h">
              <Table>
                <TableBody>
                  {a.entries.map((e) => (
                    <TableRow key={e.id}>
                      <TableCell className="w-28 whitespace-nowrap">{date(e.booked_on, locale)}</TableCell>
                      <TableCell>{e.description}</TableCell>
                      <TableCell className={`text-right tabular-nums ${e.amount_cents < 0 ? "text-success" : ""}`}>{euro(e.amount_cents, locale)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </section>
        </div>
      )}
    </QueryView>
  );
}
