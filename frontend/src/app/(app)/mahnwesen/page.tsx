"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Play } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Pill } from "@/components/app/bits";
import { PageHeader, QueryView } from "@/components/app/states";
import { api } from "@/lib/api";
import { date, euro } from "@/lib/format";
import { toastError } from "@/lib/form-errors";
import { useI18n } from "@/lib/i18n";
import type { Invoice } from "@/lib/types";

export default function DunningPage() {
  const { t, locale } = useI18n();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["dunning"], queryFn: async () => (await api<{ data: Invoice[] }>("/dunning")).data });
  const run = useMutation({
    mutationFn: () => api<{ data: { sent: number } }>("/dunning/run", { method: "POST" }),
    onSuccess: (r) => { toast.success(t("dunning.done", { n: r.data.sent })); qc.invalidateQueries({ queryKey: ["dunning"] }); },
    onError: (e) => toastError(e, t("common.error")),
  });
  return (
    <>
      <PageHeader
        title={t("dunning.title")}
        description={t("dunning.text")}
        actions={<Button onClick={() => run.mutate()} disabled={run.isPending}><Play aria-hidden /> {t("dunning.run")}</Button>}
      />
      <QueryView query={q} isEmpty={(d) => d.length === 0} emptyText={t("dunning.empty")}>
        {(rows) => (
          <div className="overflow-x-auto rounded-xl border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("invoices.number")}</TableHead>
                  <TableHead>{t("common.student")}</TableHead>
                  <TableHead>{t("invoices.due")}</TableHead>
                  <TableHead>{t("invoices.status.overdue")}</TableHead>
                  <TableHead>{t("dunning.title")}</TableHead>
                  <TableHead className="text-right">{t("invoices.open")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((inv) => (
                  <TableRow key={inv.id}>
                    <TableCell className="font-medium">{inv.number}</TableCell>
                    <TableCell>{inv.student ? <Link className="hover:underline" href={`/schueler/${inv.student.id}`}>{inv.student.name}</Link> : "–"}</TableCell>
                    <TableCell>{date(inv.due_on, locale)}</TableCell>
                    <TableCell><Pill tone={inv.overdue_days > 35 ? "red" : "amber"}>{t("invoices.overdue_days", { n: inv.overdue_days })}</Pill></TableCell>
                    <TableCell>{inv.dunning_level ? t("invoices.dunning_level", { n: inv.dunning_level }) : "–"}</TableCell>
                    <TableCell className="text-right tabular-nums">{euro(inv.open_cents, locale)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </QueryView>
    </>
  );
}
