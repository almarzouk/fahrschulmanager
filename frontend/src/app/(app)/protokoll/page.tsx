"use client";

import { useState } from "react";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Pagination } from "@/components/app/bits";
import { PageHeader, QueryView } from "@/components/app/states";
import { api, pageMeta, type Paginated } from "@/lib/api";
import { dateTime } from "@/lib/format";
import { useI18n } from "@/lib/i18n";

interface Entry {
  id: number;
  action: string;
  subject_type: string | null;
  subject_id: number | null;
  meta: Record<string, unknown> | null;
  created_at: string;
  user: { id: number; name: string; role: string } | null;
}

export default function AuditPage() {
  const { t, locale } = useI18n();
  const [page, setPage] = useState(1);
  const [action, setAction] = useState("");
  const q = useQuery({
    queryKey: ["audit", page, action],
    queryFn: () => api<Paginated<Entry>>(`/audit-logs?page=${page}${action ? `&action=${encodeURIComponent(action)}` : ""}`),
    placeholderData: keepPreviousData,
  });
  return (
    <>
      <PageHeader title={t("audit.title")} />
      <Input className="mb-4 max-w-sm" type="search" placeholder="student., invoice., auth." aria-label={t("audit.action")} value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }} />
      <QueryView query={q} isEmpty={(d) => d.data.length === 0} emptyText={t("audit.empty")}>
        {(d) => {
          const m = pageMeta(d);
          return (
            <>
              <div className="overflow-x-auto rounded-xl border bg-card">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("common.date")}</TableHead>
                      <TableHead>{t("audit.user")}</TableHead>
                      <TableHead>{t("audit.action")}</TableHead>
                      <TableHead>{t("audit.subject")}</TableHead>
                      <TableHead className="hidden lg:table-cell">Details</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {d.data.map((e) => (
                      <TableRow key={e.id}>
                        <TableCell className="whitespace-nowrap">{dateTime(e.created_at, locale)}</TableCell>
                        <TableCell>{e.user?.name ?? "System"}</TableCell>
                        <TableCell className="font-mono text-xs">{e.action}</TableCell>
                        <TableCell className="text-xs">{e.subject_type ? `${e.subject_type.split("\\").pop()} #${e.subject_id}` : "–"}</TableCell>
                        <TableCell className="hidden max-w-sm truncate font-mono text-xs text-muted-foreground lg:table-cell">{e.meta ? JSON.stringify(e.meta) : ""}</TableCell>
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
    </>
  );
}
