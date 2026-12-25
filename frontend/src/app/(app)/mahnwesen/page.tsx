"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Play } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Pill } from "@/components/app/bits";
import { PageHeader, QueryView } from "@/components/app/states";
import { Beacon } from "@/components/road/details";
import { api } from "@/lib/api";
import { date, euro } from "@/lib/format";
import { toastError } from "@/lib/form-errors";
import { useI18n } from "@/lib/i18n";
import type { Invoice } from "@/lib/types";

export default function DunningPage() {
  const { t, locale } = useI18n();
  const qc = useQueryClient();
  const [level, setLevel] = useState(0);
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
          <>
          <div role="group" aria-label={t("dunning.title")} className="mb-5 grid gap-3 sm:grid-cols-3">
            {[1, 2, 3].map((n) => {
              const own = rows.filter((r) => r.dunning_level === n);
              return (
                <button key={n} type="button" aria-pressed={level === n} onClick={() => setLevel(level === n ? 0 : n)} className="panel flex items-center gap-5 px-5 py-4 text-left transition-colors hover:bg-accent aria-pressed:bg-sign">
                  <Beacon level={n} className="h-[74px] w-auto shrink-0" />
                  <span>
                    <span className="block font-bold">{t("dunning.level", { n })}</span>
                    <span className="block text-3xl leading-tight font-black tracking-tight">{euro(own.reduce((sum, r) => sum + r.open_cents, 0), locale)}</span>
                    <span className="block text-sm">{t("dunning.level.count", { n: own.length })}</span>
                  </span>
                </button>
              );
            })}
          </div>
          <div className="overflow-x-auto panel">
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
                {rows.filter((r) => !level || r.dunning_level === level).map((inv) => (
                  <TableRow key={inv.id}>
                    <TableCell className="font-bold">{inv.number}</TableCell>
                    <TableCell>{inv.student ? <Link className="link" href={`/schueler/${inv.student.id}`}>{inv.student.name}</Link> : "–"}</TableCell>
                    <TableCell>{date(inv.due_on, locale)}</TableCell>
                    <TableCell><Pill tone={inv.overdue_days > 35 ? "red" : "amber"}>{t("invoices.overdue_days", { n: inv.overdue_days })}</Pill></TableCell>
                    <TableCell>
                      {inv.dunning_level ? <span className="flex items-center gap-2.5"><Beacon level={inv.dunning_level} className="h-7 w-auto" /> {t("dunning.level", { n: inv.dunning_level })}</span> : "–"}
                    </TableCell>
                    <TableCell className="text-right font-bold tabular-nums">{euro(inv.open_cents, locale)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          </>
        )}
      </QueryView>
    </>
  );
}
