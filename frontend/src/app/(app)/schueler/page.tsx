"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Pagination, StudentStatus } from "@/components/app/bits";
import { NativeSelect } from "@/components/app/form";
import { PageHeader, QueryView } from "@/components/app/states";
import { useUrlState } from "@/components/viz";
import { ClassPlate } from "@/components/road/details";
import { api, pageMeta, type Paginated } from "@/lib/api";
import { useMeta } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import type { MessageKey } from "@/lib/messages/de";
import type { Student } from "@/lib/types";

export default function StudentsPage() {
  const { t } = useI18n();
  const meta = useMeta();
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useUrlState<string>("status", "", ["", "active", "exam_ready", "passed", "paused", "cancelled"]);
  const [instructor, setInstructor] = useUrlState<string>("lehrer", "");
  const [cls, setCls] = useUrlState<string>("klasse", "");
  const [page, setPage] = useState(1);
  useEffect(() => {
    const id = setTimeout(() => {
      setSearch(q);
      setPage(1);
    }, 300);
    return () => clearTimeout(id);
  }, [q]);

  const params = new URLSearchParams({ page: String(page), per_page: "25" });
  if (search) params.set("q", search);
  if (status) params.set("status", status);
  if (instructor) params.set("instructor_id", instructor);
  if (cls) params.set("license_class_id", cls);
  const query = useQuery({
    queryKey: ["students", params.toString()],
    queryFn: () => api<Paginated<Student>>(`/students?${params}`),
    placeholderData: keepPreviousData,
  });

  return (
    <>
      <PageHeader
        title={t("students.title")}
        actions={
          <Link href="/schueler/neu" className={buttonVariants()}>
            <Plus aria-hidden /> {t("students.new")}
          </Link>
        }
      />
      <div className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("students.search")} aria-label={t("common.search")} />
        <NativeSelect aria-label={t("common.status")} value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">{t("common.status")}: {t("common.all")}</option>
          {["active", "exam_ready", "passed", "paused", "cancelled"].map((s) => (
            <option key={s} value={s}>
              {t(`status.${s}` as MessageKey)}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect aria-label={t("common.instructor")} value={instructor} onChange={(e) => { setInstructor(e.target.value); setPage(1); }}>
          <option value="">{t("common.instructor")}: {t("common.all")}</option>
          {meta.data?.instructors.map((i) => (
            <option key={i.id} value={i.id}>
              {i.first_name} {i.last_name}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect aria-label={t("common.class")} value={cls} onChange={(e) => { setCls(e.target.value); setPage(1); }}>
          <option value="">{t("common.class")}: {t("common.all")}</option>
          {meta.data?.license_classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.code}
            </option>
          ))}
        </NativeSelect>
      </div>
      <QueryView query={query} isEmpty={(d) => d.data.length === 0} emptyText={t("students.empty")}>
        {(d) => {
          const m = pageMeta(d);
          return (
            <>
              <div className="overflow-x-auto panel">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("students.number")}</TableHead>
                      <TableHead>{t("common.name")}</TableHead>
                      <TableHead>{t("common.class")}</TableHead>
                      <TableHead className="hidden md:table-cell">{t("common.instructor")}</TableHead>
                      <TableHead className="hidden lg:table-cell">{t("common.branch")}</TableHead>
                      <TableHead>{t("common.status")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {d.data.map((s) => (
                      <TableRow key={s.id} className="cursor-pointer">
                        <TableCell className="text-muted-foreground tabular-nums">{s.number}</TableCell>
                        <TableCell>
                          <Link href={`/schueler/${s.id}`} className="text-base font-bold hover:underline">
                            {s.last_name}, {s.first_name}
                          </Link>
                          {s.is_minor ? <span className="ml-2 text-xs text-muted-foreground">({t("student.minor")})</span> : null}
                        </TableCell>
                        <TableCell><ClassPlate code={s.license_class ?? "–"} className="text-sm" /></TableCell>
                        <TableCell className="hidden md:table-cell">{s.instructor?.name ?? "–"}</TableCell>
                        <TableCell className="hidden lg:table-cell">{s.branch?.name}</TableCell>
                        <TableCell>
                          <StudentStatus status={s.status} />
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
    </>
  );
}
