"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { CalendarCheck, ClipboardCheck, MapPin, Receipt, ShieldCheck } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { ErrorState, LoadingState } from "@/components/app/states";
import { api } from "@/lib/api";
import { date, euro } from "@/lib/format";
import { useI18n } from "@/lib/i18n";

interface PublicSchool {
  slug: string;
  name: string;
  street: string;
  postal_code: string;
  city: string;
  phone: string | null;
  email: string;
  branches: { id: number; name: string; street: string; postal_code: string; city: string; phone: string | null }[];
  price_lists: { license_class: string; name: string; valid_from: string; items: { key: string; label_de: string; label_en: string; amount_cents: number }[] }[];
}

export default function Home() {
  const { t, locale } = useI18n();
  const school = useQuery({
    queryKey: ["public-school", "gruenpfeil"],
    queryFn: async () => (await api<{ data: PublicSchool }>("/public/schools/gruenpfeil")).data,
  });

  const features = [
    { icon: CalendarCheck, text: t("public.feature.booking") },
    { icon: ClipboardCheck, text: t("public.feature.progress") },
    { icon: Receipt, text: t("public.feature.finance") },
    { icon: ShieldCheck, text: t("public.feature.privacy") },
  ];

  return (
    <>
      <section className="border-b bg-gradient-to-b from-primary/10 to-background">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.3fr_1fr] md:py-20">
          <div>
            <p className="mb-3 text-sm font-medium text-primary">{school.data?.name ?? "Fahrschule Grünpfeil"}</p>
            <h1 className="text-4xl font-semibold text-balance sm:text-5xl">{t("public.hero.title")}</h1>
            <p className="mt-4 max-w-xl text-lg text-muted-foreground">{t("public.hero.text")}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/anmelden" className={buttonVariants({ size: "lg", className: "h-11 px-5 text-base" })}>
                {t("public.cta.enroll")}
              </Link>
              <Link href="/login" className={buttonVariants({ size: "lg", variant: "outline", className: "h-11 px-5 text-base" })}>
                {t("public.cta.login")}
              </Link>
            </div>
          </div>
          <div className="rounded-2xl border bg-card p-6 shadow-sm">
            <h2 className="mb-4 font-semibold">{t("public.features.title")}</h2>
            <ul className="space-y-4">
              {features.map(({ icon: Icon, text }) => (
                <li key={text} className="flex gap-3 text-sm">
                  <Icon className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
                  <span>{text}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6" aria-labelledby="prices">
        <h2 id="prices" className="text-2xl font-semibold">
          {t("public.prices")}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("public.prices.note")}</p>
        <div className="mt-6">
          {school.isPending ? (
            <LoadingState rows={4} />
          ) : school.isError ? (
            <ErrorState error={school.error} onRetry={() => school.refetch()} />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {school.data.price_lists.map((list) => (
                <div key={list.license_class} className="rounded-xl border bg-card p-5">
                  <div className="mb-3 flex items-baseline justify-between gap-2">
                    <h3 className="text-lg font-semibold">
                      {locale === "de" ? "Klasse" : "Class"} {list.license_class}
                    </h3>
                    <span className="text-xs text-muted-foreground">{t("public.valid_from", { date: date(list.valid_from, locale) })}</span>
                  </div>
                  <dl className="space-y-1.5 text-sm">
                    {list.items.map((item) => (
                      <div key={item.key} className="flex justify-between gap-3">
                        <dt className="text-muted-foreground">{locale === "de" ? item.label_de : item.label_en}</dt>
                        <dd className="font-medium tabular-nums">{euro(item.amount_cents, locale)}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {school.data ? (
        <section className="border-t bg-muted/30" aria-labelledby="branches">
          <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
            <h2 id="branches" className="text-2xl font-semibold">
              {t("public.branches")}
            </h2>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {school.data.branches.map((b) => (
                <div key={b.id} className="flex gap-3 rounded-xl border bg-card p-5">
                  <MapPin className="mt-0.5 size-5 text-primary" aria-hidden />
                  <div>
                    <p className="font-medium">{b.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {b.street}, {b.postal_code} {b.city}
                    </p>
                    {b.phone ? <p className="text-sm text-muted-foreground">{b.phone}</p> : null}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : null}
    </>
  );
}
