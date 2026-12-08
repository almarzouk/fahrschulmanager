"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Field, NativeSelect } from "@/components/app/form";
import { api, newIdempotencyKey } from "@/lib/api";
import { euro, isoDay } from "@/lib/format";
import { toastError } from "@/lib/form-errors";
import { useI18n } from "@/lib/i18n";
import type { MessageKey } from "@/lib/messages/de";
import type { Invoice } from "@/lib/types";

export function PaymentDialog({ open, onClose, studentId }: { open: boolean; onClose: () => void; studentId: number }) {
  const { t, locale } = useI18n();
  const qc = useQueryClient();
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("transfer");
  const [paidOn, setPaidOn] = useState(isoDay(new Date()));
  const [invoiceId, setInvoiceId] = useState("");
  const [reference, setReference] = useState("");
  const [key] = useState(newIdempotencyKey);
  const open_ = useQuery({
    queryKey: ["account", studentId],
    queryFn: async () => (await api<{ data: { invoices: Invoice[] } }>(`/students/${studentId}/account`)).data,
    enabled: open,
  });
  const m = useMutation({
    mutationFn: () => {
      const cents = Math.round(Number(amount.replace(/\./g, "").replace(",", ".")) * 100);
      return api("/payments", {
        method: "POST",
        idempotencyKey: key,
        json: { student_id: studentId, amount_cents: cents, method, paid_on: paidOn, invoice_id: invoiceId ? Number(invoiceId) : null, reference: reference || null },
      });
    },
    onSuccess: () => {
      toast.success(t("payments.recorded"));
      qc.invalidateQueries({ queryKey: ["account"] });
      qc.invalidateQueries({ queryKey: ["student"] });
      qc.invalidateQueries({ queryKey: ["payments"] });
      setAmount("");
      onClose();
    },
    onError: (e) => toastError(e, t("common.error")),
  });
  const openInvoices = (open_.data?.invoices ?? []).filter((i) => i.status === "open" && i.kind === "invoice");
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("payments.new")}</DialogTitle>
        </DialogHeader>
        <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); m.mutate(); }}>
          <Field label={t("payments.invoice")}>
            {(p) => (
              <NativeSelect
                {...p}
                value={invoiceId}
                onChange={(e) => {
                  setInvoiceId(e.target.value);
                  const inv = openInvoices.find((i) => String(i.id) === e.target.value);
                  if (inv) setAmount((inv.open_cents / 100).toFixed(2).replace(".", ","));
                }}
              >
                <option value="">–</option>
                {openInvoices.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.number} · {euro(i.open_cents, locale)}
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
          <Field label={`${t("common.amount")} (€)`}>
            {(p) => <Input {...p} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} required pattern="^\d+([.,]\d{1,2})?$" />}
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("payments.method")}>
              {(p) => (
                <NativeSelect {...p} value={method} onChange={(e) => setMethod(e.target.value)}>
                  {["transfer", "cash", "card"].map((x) => (
                    <option key={x} value={x}>
                      {t(`payments.method.${x}` as MessageKey)}
                    </option>
                  ))}
                </NativeSelect>
              )}
            </Field>
            <Field label={t("common.date")}>{(p) => <Input {...p} type="date" value={paidOn} max={isoDay(new Date())} onChange={(e) => setPaidOn(e.target.value)} required />}</Field>
          </div>
          <Field label={`${t("payments.reference")} (${t("common.optional")})`}>{(p) => <Input {...p} value={reference} onChange={(e) => setReference(e.target.value)} maxLength={120} />}</Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>{t("common.cancel")}</Button>
            <Button type="submit" disabled={!amount || m.isPending}>{t("common.save")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

