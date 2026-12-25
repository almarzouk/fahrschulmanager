"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { StudentStatus } from "@/components/app/bits";
import { PageHeader, QueryView } from "@/components/app/states";
import { ClassPlate } from "@/components/road/details";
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
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((s) => (
              <li key={s.id}>
                <Link href={`/fahrlehrer/schueler/${s.id}`} className="panel flex items-center gap-4 p-4 transition-colors hover:bg-sign [&:hover_.text-muted-foreground]:text-foreground">
                  <ClassPlate code={s.license_class ?? "–"} className="h-12 min-w-12 text-xl" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-lg leading-tight font-extrabold">{s.full_name}</span>
                    <span className="text-sm text-muted-foreground">{s.number}</span>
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
