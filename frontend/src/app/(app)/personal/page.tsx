"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Pill } from "@/components/app/bits";
import { PageHeader, QueryView } from "@/components/app/states";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import type { Instructor } from "@/lib/types";

export default function InstructorsPage() {
  const { t } = useI18n();
  const q = useQuery({ queryKey: ["instructors"], queryFn: async () => (await api<{ data: Instructor[] }>("/instructors")).data });
  return (
    <>
      <PageHeader title={t("instructors.title")} />
      <QueryView query={q} isEmpty={(d) => d.length === 0}>
        {(list) => (
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {list.map((i) => (
              <li key={i.id}>
                <Link href={`/personal/${i.id}`} className="flex gap-3 rounded-xl border bg-card p-4 transition-colors hover:border-primary/40">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full text-sm font-semibold text-white" style={{ background: i.color }} aria-hidden>
                    {i.first_name[0]}
                    {i.last_name[0]}
                  </span>
                  <span className="min-w-0">
                    <span className="block font-semibold">{i.name}</span>
                    <span className="block text-sm text-muted-foreground">{i.branch?.name} · {i.email}</span>
                    <span className="mt-2 flex flex-wrap gap-1">
                      {i.license_classes.map((c) => <Pill key={c}>{c}</Pill>)}
                      <Pill tone="blue">{t("instructors.students")}: {i.students_count ?? 0}</Pill>
                      {!i.is_active ? <Pill tone="red">inaktiv</Pill> : null}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </QueryView>
    </>
  );
}
