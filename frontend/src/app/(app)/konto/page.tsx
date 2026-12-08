"use client";

import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LanguageSwitch } from "@/components/app/bits";
import { Field } from "@/components/app/form";
import { PageHeader } from "@/components/app/states";
import { api } from "@/lib/api";
import { useMe } from "@/lib/auth";
import { toastError } from "@/lib/form-errors";
import { useI18n } from "@/lib/i18n";

export default function ProfilePage() {
  const { t, locale } = useI18n();
  const me = useMe();
  const [v, setV] = useState({ current_password: "", password: "", password_confirmation: "" });
  const ical = useQuery({
    queryKey: ["ical"],
    queryFn: async () => (await api<{ data: { path: string } }>("/me/ical")).data,
    enabled: me.data?.role === "instructor" || me.data?.role === "student",
  });
  const pw = useMutation({
    mutationFn: () => api("/me/password", { method: "PATCH", json: v }),
    onSuccess: () => { toast.success(t("profile.password_changed")); setV({ current_password: "", password: "", password_confirmation: "" }); },
    onError: (e) => toastError(e, t("common.error")),
  });
  const saveLocale = useMutation({ mutationFn: (l: string) => api("/me/locale", { method: "PATCH", json: { locale: l } }) });
  const icalUrl = ical.data ? `${typeof window !== "undefined" ? window.location.origin : ""}${ical.data.path}` : "";

  return (
    <>
      <PageHeader title={t("profile.title")} description={me.data ? `${me.data.name} · ${me.data.email} · ${t(`role.${me.data.role}`)}` : ""} />
      <div className="grid max-w-4xl gap-4 lg:grid-cols-2">
        <section className="rounded-xl border bg-card p-4">
          <h2 className="mb-3 font-semibold">{t("profile.password")}</h2>
          <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); pw.mutate(); }}>
            <Field label={t("profile.current_password")}>{(p) => <Input {...p} type="password" autoComplete="current-password" value={v.current_password} onChange={(e) => setV({ ...v, current_password: e.target.value })} required />}</Field>
            <Field label={t("profile.new_password")} hint={t("profile.password_hint")}>{(p) => <Input {...p} type="password" autoComplete="new-password" minLength={10} value={v.password} onChange={(e) => setV({ ...v, password: e.target.value })} required />}</Field>
            <Field label={t("profile.confirm_password")}>{(p) => <Input {...p} type="password" autoComplete="new-password" value={v.password_confirmation} onChange={(e) => setV({ ...v, password_confirmation: e.target.value })} required />}</Field>
            <Button type="submit" disabled={pw.isPending}>{t("common.save")}</Button>
          </form>
        </section>
        <div className="grid content-start gap-4">
          <section className="rounded-xl border bg-card p-4">
            <h2 className="mb-3 font-semibold">{t("profile.language")}</h2>
            <div onClick={(e) => { const l = (e.target as HTMLElement).closest("button")?.textContent?.toLowerCase(); if (l === "de" || l === "en") saveLocale.mutate(l); }}>
              <LanguageSwitch />
            </div>
            <p className="mt-2 text-xs text-muted-foreground">{locale === "de" ? "Gilt auch für E-Mails und PDFs." : "Also used for e-mails and PDFs."}</p>
          </section>
          {ical.data ? (
            <section className="rounded-xl border bg-card p-4">
              <h2 className="mb-1 font-semibold">{t("profile.ical")}</h2>
              <p className="mb-3 text-sm text-muted-foreground">{t("profile.ical.text")}</p>
              <div className="flex gap-2">
                <Input readOnly value={icalUrl} aria-label={t("profile.ical")} className="font-mono text-xs" />
                <Button variant="outline" onClick={() => { navigator.clipboard.writeText(icalUrl); toast.success(t("profile.ical.copied")); }}>
                  <Copy aria-hidden /> {t("profile.ical.copy")}
                </Button>
              </div>
            </section>
          ) : null}
        </div>
      </div>
    </>
  );
}
