"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { StudentStatus } from "@/components/app/bits";
import { PageHeader, QueryView } from "@/components/app/states";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import type { Student } from "@/lib/types";

export default function MyStudentsPage() {
  const { t } = useI18n();
  const q = useQuery({ queryKey: ["my-students"], queryFn: async () => (await api<{ data: Student[] }>("/instructor/students")).data });
  return (
    <>
      <PageHeader title={t("nav.mystudents")} />
      <QueryView query={q} isEmpty={(d) => d.length === 0} emptyText={t("students.empty")}>
        {(list) => (
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((s) => (
              <li key={s.id}>
                <Link href={`/fahrlehrer/schueler/${s.id}`} className="flex items-center justify-between gap-2 rounded-xl border bg-card p-3 hover:border-primary/40">
                  <span>
                    <span className="block font-medium">{s.full_name}</span>
                    <span className="text-xs text-muted-foreground">{s.number} · {t("common.class")} {s.license_class}</span>
                  </span>
                  <StudentStatus status={s.status} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </QueryView>
    </>
  );
}
