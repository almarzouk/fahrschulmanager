"use client";

import { useQuery } from "@tanstack/react-query";
import { FileDown, FileText } from "lucide-react";
import { Pill } from "@/components/app/bits";
import { PageHeader, QueryView } from "@/components/app/states";
import { api } from "@/lib/api";
import { useMe } from "@/lib/auth";
import { date } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { MessageKey } from "@/lib/messages/de";
import type { StudentDocument } from "@/lib/types";

interface Docs {
  documents: StudentDocument[];
  authority_application: { status: string; submitted_on: string | null; approved_on: string | null; authority: string | null } | null;
  contract: { number: string; status: string; signed_at: string | null; activated_at: string | null } | null;
  guardian: { name: string; consent_given_at: string | null } | null;
}

export default function PortalDocumentsPage() {
  const { t, locale } = useI18n();
  const me = useMe();
  const q = useQuery({ queryKey: ["portal-docs"], queryFn: async () => (await api<{ data: Docs }>("/portal/documents")).data });
  const sid = me.data?.student_id;
  const link = "inline-flex items-center gap-2 rounded-lg border bg-card px-3 py-2 text-sm font-medium hover:bg-muted";
  return (
    <>
      <PageHeader title={t("nav.documents")} />
      <QueryView query={q}>
        {(d) => (
          <div className="grid gap-4 lg:grid-cols-2">
            <section className="rounded-xl border bg-card p-4">
              <h2 className="mb-3 font-semibold">{t("student.tab.documents")}</h2>
              <ul className="divide-y text-sm">
                {d.documents.map((doc) => (
                  <li key={doc.type} className="flex items-center justify-between gap-2 py-2">
                    <span>{t(`doc.${doc.type}` as MessageKey)}</span>
                    <Pill tone={doc.status === "verified" ? "green" : doc.status === "received" ? "blue" : "red"}>{t(`doc.status.${doc.status}` as MessageKey)}</Pill>
                  </li>
                ))}
              </ul>
            </section>
            <section className="grid content-start gap-3 rounded-xl border bg-card p-4 text-sm">
              <h2 className="font-semibold">{t("student.authority")}</h2>
              <p>
                {t(`student.authority.${d.authority_application?.status ?? "not_submitted"}` as MessageKey)}
                {d.authority_application?.approved_on ? ` · ${date(d.authority_application.approved_on, locale)}` : ""}
              </p>
              <h2 className="mt-2 font-semibold">{t("student.contract")}</h2>
              <p>{d.contract ? `${d.contract.number} · ${t(`student.contract.status.${d.contract.status}` as MessageKey)}` : "–"}</p>
              {d.guardian ? <p>{t("student.guardian")}: {d.guardian.name} · {d.guardian.consent_given_at ? t("student.guardian.consent") : t("student.guardian.no_consent")}</p> : null}
            </section>
            {sid ? (
              <section className="flex flex-wrap gap-2 lg:col-span-2">
                <a className={link} href={`/api/v1/students/${sid}/training-record.pdf`} target="_blank" rel="noopener"><FileText className="size-4" aria-hidden /> {t("student.training_record")}</a>
                {d.contract ? <a className={link} href={`/api/v1/students/${sid}/contract.pdf`} target="_blank" rel="noopener"><FileText className="size-4" aria-hidden /> {t("student.contract.pdf")}</a> : null}
                <a className={link} href={`/api/v1/students/${sid}/export`} download><FileDown className="size-4" aria-hidden /> {t("portal.export")}</a>
              </section>
            ) : null}
          </div>
        )}
      </QueryView>
    </>
  );
}
