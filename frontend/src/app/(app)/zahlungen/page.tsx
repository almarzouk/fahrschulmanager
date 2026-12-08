"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Pagination } from "@/components/app/bits";
import { PageHeader, QueryView } from "@/components/app/states";
import { StudentPicker } from "@/components/domain/book-dialog";
import { PaymentDialog } from "@/components/domain/payment-dialog";
import { api, pageMeta, type Paginated } from "@/lib/api";
import { date, euro } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { MessageKey } from "@/lib/messages/de";

interface Payment {
  id: number;
  amount_cents: number;
  method: string;
  paid_on: string;
  reference: string | null;
  student: { id: number; first_name: string; last_name: string; number: string };
  invoice: { id: number; number: string } | null;
}

export default function PaymentsPage() {
  const { t, locale } = useI18n();
  const [page, setPage] = useState(1);
  const [pick, setPick] = useState(false);
  const [student, setStudent] = useState<number | null>(null);
  const q = useQuery({ queryKey: ["payments", page], queryFn: () => api<Paginated<Payment>>(`/payments?page=${page}`), placeholderData: keepPreviousData });
  return (
    <>
      <PageHeader title={t("payments.title")} actions={<Button onClick={() => setPick(true)}><Plus aria-hidden /> {t("payments.new")}</Button>} />
      <QueryView query={q} isEmpty={(d) => d.data.length === 0} emptyText={t("payments.empty")}>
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
                      <TableHead>{t("payments.invoice")}</TableHead>
                      <TableHead>{t("payments.method")}</TableHead>
                      <TableHead className="hidden md:table-cell">{t("payments.reference")}</TableHead>
                      <TableHead className="text-right">{t("common.amount")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {d.data.map((p) => (
                      <TableRow key={p.id}>
                        <TableCell className="whitespace-nowrap">{date(p.paid_on, locale)}</TableCell>
                        <TableCell><Link href={`/schueler/${p.student.id}`} className="hover:underline">{p.student.first_name} {p.student.last_name}</Link></TableCell>
                        <TableCell>{p.invoice?.number ?? "–"}</TableCell>
                        <TableCell>{t(`payments.method.${p.method}` as MessageKey)}</TableCell>
                        <TableCell className="hidden md:table-cell">{p.reference ?? "–"}</TableCell>
                        <TableCell className="text-right tabular-nums">{euro(p.amount_cents, locale)}</TableCell>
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
      <Dialog open={pick} onOpenChange={(o) => !o && setPick(false)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{t("payments.new")}</DialogTitle></DialogHeader>
          <StudentPicker value={null} onChange={(id) => { if (id) { setStudent(id); setPick(false); } }} />
        </DialogContent>
      </Dialog>
      {student ? <PaymentDialog open onClose={() => setStudent(null)} studentId={student} /> : null}
    </>
  );
}
