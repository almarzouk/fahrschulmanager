"use client";

import Link from "next/link";
import { useI18n } from "@/lib/i18n";
import { useMe, homeFor } from "@/lib/auth";
import { buttonVariants } from "@/components/ui/button";
import { DemoBanner, LanguageSwitch, Logo } from "./bits";

export function PublicShell({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  const me = useMe();
  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="skip-link signpost">
        {t("skip")}
      </a>
      <DemoBanner />
      <header className="bg-sign text-ink">
        <div className="mx-auto flex h-16 max-w-[90rem] items-center gap-3 px-4 sm:px-6">
          <Link href="/" className="flex">
            <Logo />
          </Link>
          <div className="ml-auto flex items-center gap-2">
            <LanguageSwitch className="max-sm:hidden" />
            {me.data ? (
              <Link href={homeFor(me.data.role)} className={buttonVariants({ variant: "ink" })}>
                {me.data.name}
              </Link>
            ) : (
              <Link href="/login" className={buttonVariants({ variant: "outline" })}>
                {t("public.cta.login")}
              </Link>
            )}
          </div>
        </div>
        <div className="mx-1.5 h-[2.5px] rounded-full bg-foreground lg:-mt-1.5" aria-hidden />
        <div className="h-1.5" aria-hidden />
      </header>
      <main id="main" className="flex flex-1 flex-col">
        {children}
      </main>
      <footer className="bg-card">
        <div className="mx-auto flex max-w-[90rem] flex-col gap-2 px-4 py-6 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>© {new Date().getFullYear()} FahrschulManager · {t("app.tagline")}</p>
          <nav className="flex items-center gap-4" aria-label="Rechtliches">
            <Link href="/impressum" className="font-semibold hover:underline">
              {t("public.footer.imprint")}
            </Link>
            <Link href="/datenschutz" className="font-semibold hover:underline">
              {t("public.footer.privacy")}
            </Link>
            <LanguageSwitch className="ml-auto sm:hidden" />
          </nav>
        </div>
      </footer>
    </div>
  );
}

export function Prose({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <article className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6 [&_h2]:mt-8 [&_h2]:mb-2 [&_h2]:text-2xl [&_h2]:font-extrabold [&_li]:ml-5 [&_li]:list-disc [&_p]:mb-3 [&_p]:leading-relaxed [&_ul]:mb-3">
      <h1 className="mb-6 text-5xl leading-none font-black tracking-tight">{title}</h1>
      {children}
    </article>
  );
}

export function FictionNote() {
  const { locale } = useI18n();
  return (
    <p className="rounded-lg bg-accent p-4 text-sm font-semibold">
      {locale === "de"
        ? "Dies ist ein Portfolio-Projekt. Die genannten Fahrschulen, Personen und Firmen sind frei erfunden; alle Daten sind synthetisch."
        : "This is a portfolio project. The driving schools, people and companies named here are fictitious; all data is synthetic."}
    </p>
  );
}
