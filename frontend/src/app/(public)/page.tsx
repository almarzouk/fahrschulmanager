"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { DemoSigns, demoMode, useSignIn } from "@/components/app/demo-signs";
import { ErrorState, LoadingState } from "@/components/app/states";
import { ExampleDay } from "@/components/landing/day";
import { ExampleBooking, ExampleCancel } from "@/components/landing/rules";
import { ExampleWay } from "@/components/landing/way";
import { buttonVariants } from "@/components/ui/button";
import { Choice } from "@/components/viz";
import { api } from "@/lib/api";
import { date, euro } from "@/lib/format";
import { useI18n } from "@/lib/i18n";

interface PublicSchool {
  name: string;
  branches: { id: number; name: string; street: string; postal_code: string; city: string; phone: string | null }[];
  price_lists: { license_class: string; valid_from: string; items: { key: string; label_de: string; label_en: string; amount_cents: number }[] }[];
}

export default function Home() {
  const { t } = useI18n();
  const auth = useSignIn();
  return (
    <>
      <section className="mx-auto grid w-full max-w-[90rem] items-end gap-x-12 gap-y-8 px-4 pt-8 sm:px-6 lg:grid-cols-[minmax(0,1fr)_27rem] lg:pt-7">
        <div className="self-center pb-6">
          <h1 className="landing-head">{t("landing.title")}</h1>
          <p className="mt-6 max-w-[46ch] text-xl leading-snug">{t("landing.text")}</p>
          {!demoMode && (
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/login" className={buttonVariants({ size: "lg" })}>{t("public.cta.login")}</Link>
              <Link href="/anmelden" className={buttonVariants({ size: "lg", variant: "outline" })}>{t("public.cta.enroll")}</Link>
            </div>
          )}
        </div>
        {demoMode && <DemoSigns auth={auth} />}
      </section>
      <ExampleDay />
      <ExampleWay />
      <div className="bg-sign">
        <div className="mx-auto grid max-w-[90rem] grid-cols-[minmax(0,1fr)] gap-x-8 gap-y-12 px-4 py-16 sm:px-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
          <ExampleBooking />
          <ExampleCancel />
        </div>
      </div>
      <School />
    </>
  );
}

/** What future students of the example school see: prices, branches and the way to enrol. */
function School() {
  const { t, locale } = useI18n();
  const [cls, setCls] = useState("B");
  const school = useQuery({ queryKey: ["public-school", "gruenpfeil"], queryFn: async () => (await api<{ data: PublicSchool }>("/public/schools/gruenpfeil")).data });
  return (
    <section className="mx-auto w-full max-w-[90rem] px-4 py-16 sm:px-6" aria-labelledby="prices">
      <h2 id="prices" className="landing-title">{t("landing.school.title")}</h2>
      <p className="mt-3 max-w-[64ch] text-lg">{t("landing.school.text")}</p>
      <div className="mt-8">
        {school.isPending ? (
          <LoadingState rows={5} />
        ) : school.isError ? (
          <ErrorState error={school.error} onRetry={() => school.refetch()} />
        ) : (
          <div className="grid grid-cols-[minmax(0,1fr)] gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
            <div className="panel p-5 sm:p-7">
              <Choice label={t("common.class")} value={cls} onChange={setCls} options={school.data.price_lists.map((l) => ({ value: l.license_class, label: l.license_class }))} />
              {school.data.price_lists.filter((l) => l.license_class === cls).map((list) => (
                <div key={list.license_class}>
                  <h3 className="mt-6 mb-2 flex flex-wrap items-baseline justify-between gap-2 text-2xl font-black">
                    {t("landing.school.class", { c: list.license_class })}
                    <span className="text-sm font-semibold text-muted-foreground">{t("public.valid_from", { date: date(list.valid_from, locale) })}</span>
                  </h3>
                  <dl className="divide-y">
                    {list.items.map((item) => (
                      <div key={item.key} className="flex items-baseline justify-between gap-4 py-2.5">
                        <dt>{locale === "de" ? item.label_de : item.label_en}</dt>
                        <dd className="text-lg font-extrabold whitespace-nowrap">{euro(item.amount_cents, locale)}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              ))}
              <p className="mt-4 text-sm text-muted-foreground">{t("public.prices.note")}</p>
            </div>
            <div className="flex flex-col items-start gap-6">
              <h3 className="landing-sub">{t("public.branches")}</h3>
              <ul className="grid w-full gap-6 sm:grid-cols-2">
                {school.data.branches.map((b) => (
                  <li key={b.id}>
                    <p className="town-sign"><b>{b.name}</b> {b.city}</p>
                    <p className="mt-3">{b.street}<br />{b.postal_code} {b.city}</p>
                    {b.phone && <p>{b.phone}</p>}
                  </li>
                ))}
              </ul>
              <Link href="/anmelden" className={buttonVariants({ size: "lg" })}>{t("public.cta.enroll")}</Link>
              <div className="mt-2 w-full border-t border-kerb pt-6">
                <h3 className="text-xl font-extrabold">{t("landing.more")}</h3>
                <ul className="mt-3 grid list-disc gap-2 pl-5 marker:text-kerb">
                  {(["public.feature.progress", "public.feature.finance", "public.feature.privacy"] as const).map((k) => <li key={k}>{t(k)}</li>)}
                </ul>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
