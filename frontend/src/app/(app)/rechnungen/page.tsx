"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { FileDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { InvoiceStatus, Pagination, Pill } from "@/components/app/bits";
import { NativeSelect } from "@/components/app/form";
import { LoadingState, PageHeader, QueryView } from "@/components/app/states";
import { ReasonDialog } from "@/components/domain/lessons";
import { useUrlState } from "@/components/viz";
import { api, newIdempotencyKey, pageMeta, type Paginated } from "@/lib/api";
import { date, euro } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { MessageKey } from "@/lib/messages/de";
import type { Invoice } from "@/lib/types";

export default function InvoicesPage() {
  const { t, locale } = useI18n();
  const [status, setStatus] = useUrlState<string>("status", "", ["", "open", "overdue", "paid", "cancelled"]);
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [show, setShow] = useState<number | null>(null);
  const [cancel, setCancel] = useState<Invoice | null>(null);
  const [cancelKey, setCancelKey] = useState(newIdempotencyKey);
  useEffect(() => {
    const id = setTimeout(() => { setSearch(q); setPage(1); }, 300);
    return () => clearTimeout(id);
  }, [q]);
  const params = new URLSearchParams({ page: String(page) });
  if (status) params.set("status", status);
  if (search) params.set("q", search);
  const list = useQuery({ queryKey: ["invoices", params.toString()], queryFn: () => api<Paginated<Invoice>>(`/invoices?${params}`), placeholderData: keepPreviousData });

  return (
    <>
      <PageHeader title={t("invoices.title")} />
      <div className="mb-4 grid gap-2 sm:grid-cols-2 lg:w-2/3">
        <Input type="search" aria-label={t("common.search")} placeholder={`${t("invoices.number")} / ${t("common.last_name")}`} value={q} onChange={(e) => setQ(e.target.value)} />
        <NativeSelect aria-label={t("common.status")} value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">{t("common.status")}: {t("common.all")}</option>
          {["open", "overdue", "paid", "cancelled"].map((s) => <option key={s} value={s}>{t(`invoices.status.${s}` as MessageKey)}</option>)}
        </NativeSelect>
      </div>
      <QueryView query={list} isEmpty={(d) => d.data.length === 0} emptyText={t("invoices.empty")}>
        {(d) => {
          const m = pageMeta(d);
          return (
            <>
              <div className="overflow-x-auto panel">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("invoices.number")}</TableHead>
                      <TableHead>{t("common.student")}</TableHead>
                      <TableHead>{t("invoices.issued")}</TableHead>
                      <TableHead className="hidden md:table-cell">{t("invoices.due")}</TableHead>
                      <TableHead className="text-right">{t("invoices.gross")}</TableHead>
                      <TableHead className="text-right">{t("invoices.open")}</TableHead>
                      <TableHead>{t("common.status")}</TableHead>
                      <TableHead><span className="sr-only">{t("common.actions")}</span></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {d.data.map((inv) => (
                      <TableRow key={inv.id}>
                        <TableCell>
                          <button type="button" className="font-medium text-link hover:underline" onClick={() => setShow(inv.id)}>{inv.number}</button>
                          {inv.kind === "cancellation" ? <Pill className="ml-2">{t("invoices.kind.cancellation")}</Pill> : null}
                        </TableCell>
                        <TableCell>{inv.student ? <Link className="hover:underline" href={`/schueler/${inv.student.id}`}>{inv.student.name}</Link> : "–"}</TableCell>
                        <TableCell className="whitespace-nowrap">{date(inv.issued_on, locale)}</TableCell>
                        <TableCell className="hidden whitespace-nowrap md:table-cell">{date(inv.due_on, locale)}</TableCell>
                        <TableCell className="text-right tabular-nums">{euro(inv.gross_cents, locale)}</TableCell>
                        <TableCell className="text-right tabular-nums">{euro(inv.open_cents, locale)}</TableCell>
                        <TableCell>
                          <InvoiceStatus status={inv.status} overdue={inv.overdue_days} />
                          {inv.dunning_level ? <span className="ml-1 text-xs text-muted-foreground">{t("invoices.dunning_level", { n: inv.dunning_level })}</span> : null}
                        </TableCell>
                        <TableCell className="text-right whitespace-nowrap">
                          <a href={`/api/v1/invoices/${inv.id}/pdf`} target="_blank" rel="noopener" className="mr-2 inline-flex items-center gap-1 text-sm text-link hover:underline">
                            <FileDown className="size-4" aria-hidden /> PDF<span className="sr-only"> {inv.number}</span>
                          </a>
                          {inv.kind === "invoice" && inv.status !== "cancelled" ? (
                            <Button size="sm" variant="outline" onClick={() => { setCancelKey(newIdempotencyKey()); setCancel(inv); }}>{t("invoices.cancel")}</Button>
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
      <InvoiceDialog id={show} onClose={() => setShow(null)} />
      <ReasonDialog
        open={!!cancel}
        title={`${t("invoices.cancel")} ${cancel?.number ?? ""}`}
        description={t("invoices.cancel.text")}
        confirmLabel={t("invoices.cancel")}
        path={cancel ? `/invoices/${cancel.id}/cancel` : ""}
        successText={t("common.saved")}
        onClose={() => setCancel(null)}
        invalidate={[["invoices"], ["account"]]}
        minLength={5}
        idempotencyKey={cancelKey}
      />
    </>
  );
}

function InvoiceDialog({ id, onClose }: { id: number | null; onClose: () => void }) {
  const { t, locale } = useI18n();
  const q = useQuery({ queryKey: ["invoice", id], queryFn: async () => (await api<{ data: Invoice }>(`/invoices/${id}`)).data, enabled: id !== null });
  return (
    <Dialog open={id !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        {q.isPending ? <LoadingState rows={4} /> : q.data ? (
          <>
            <DialogHeader>
              <DialogTitle>{q.data.kind === "cancellation" ? t("invoices.kind.cancellation") : (locale === "de" ? "Rechnung" : "Invoice")} {q.data.number}</DialogTitle>
              <DialogDescription>
                {q.data.recipient.name} · {date(q.data.issued_on, locale)} · {t("invoices.due")} {date(q.data.due_on, locale)}
              </DialogDescription>
            </DialogHeader>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("invoices.lines")}</TableHead>
                  <TableHead className="text-right">{t("invoices.vat")}</TableHead>
                  <TableHead className="text-right">{t("invoices.gross")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {q.data.lines?.map((l, i) => (
                  <TableRow key={i}>
                    <TableCell>
                      {l.description}
                      {l.service_date ? <span className="block text-xs text-muted-foreground">{date(l.service_date, locale)}</span> : null}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{l.vat_rate_bp / 100} %</TableCell>
                    <TableCell className="text-right tabular-nums">{euro(l.gross_cents, locale)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
              <TableFooter>
                <TableRow><TableCell colSpan={2}>{t("invoices.net")}</TableCell><TableCell className="text-right tabular-nums">{euro(q.data.net_cents, locale)}</TableCell></TableRow>
                <TableRow><TableCell colSpan={2}>{t("invoices.vat")}</TableCell><TableCell className="text-right tabular-nums">{euro(q.data.vat_cents, locale)}</TableCell></TableRow>
                <TableRow><TableCell colSpan={2} className="font-semibold">{t("invoices.gross")}</TableCell><TableCell className="text-right font-semibold tabular-nums">{euro(q.data.gross_cents, locale)}</TableCell></TableRow>
              </TableFooter>
            </Table>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
