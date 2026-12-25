"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Pill } from "@/components/app/bits";
import { PageHeader, QueryView } from "@/components/app/states";
import { CarLane, ClassPlate } from "@/components/road/details";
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
          <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {list.map((i) => (
              <li key={i.id}>
                <Link href={`/personal/${i.id}`} className="drives panel flex h-full flex-col overflow-hidden">
                  <span className="flex flex-1 items-start justify-between gap-4 p-5 pb-3">
                    <span className="min-w-0">
                      <span className="block text-[1.375rem] leading-tight font-extrabold">{i.name}</span>
                      <span className="mt-0.5 block">{i.branch?.name}</span>
                      <span className="mt-3 flex flex-wrap gap-1.5">
                        {i.license_classes.map((c) => <ClassPlate key={c} code={c} className="text-sm" />)}
                        {!i.is_active ? <Pill tone="red">{t("instructors.inactive")}</Pill> : null}
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block text-4xl leading-none font-black tracking-tight">{i.students_count ?? 0}</span>
                      <span className="text-sm font-semibold text-muted-foreground">{t("instructors.students")}</span>
                    </span>
                  </span>
                  <CarLane color={i.color} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </QueryView>
    </>
  );
}
