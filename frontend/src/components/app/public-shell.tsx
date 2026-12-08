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
      <a href="#main" className="skip-link rounded-md bg-primary px-3 py-2 text-primary-foreground">
        {t("skip")}
      </a>
      <DemoBanner />
      <header className="border-b bg-background">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:px-6">
          <Link href="/" aria-label="FahrschulManager – Start">
            <Logo />
          </Link>
          <div className="ml-auto flex items-center gap-2">
            <LanguageSwitch />
            {me.data ? (
              <Link href={homeFor(me.data.role)} className={buttonVariants({ variant: "default" })}>
                {me.data.name}
              </Link>
            ) : (
              <Link href="/login" className={buttonVariants({ variant: "outline" })}>
                {t("public.cta.login")}
              </Link>
            )}
          </div>
        </div>
      </header>
      <main id="main" className="flex-1">
        {children}
      </main>
      <footer className="border-t bg-muted/30">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>© {new Date().getFullYear()} FahrschulManager · {t("app.tagline")}</p>
          <nav className="flex gap-4" aria-label="Rechtliches">
            <Link href="/impressum" className="hover:text-foreground hover:underline">
              {t("public.footer.imprint")}
            </Link>
            <Link href="/datenschutz" className="hover:text-foreground hover:underline">
              {t("public.footer.privacy")}
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}

export function Prose({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <article className="mx-auto max-w-3xl px-4 py-10 sm:px-6 [&_h2]:mt-8 [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-semibold [&_li]:ml-5 [&_li]:list-disc [&_p]:mb-3 [&_p]:leading-relaxed [&_ul]:mb-3">
      <h1 className="mb-6 text-3xl font-semibold">{title}</h1>
      {children}
    </article>
  );
}

export function FictionNote() {
  const { locale } = useI18n();
  return (
    <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
      {locale === "de"
        ? "Dies ist ein Portfolio-Projekt. Die genannten Fahrschulen, Personen und Firmen sind frei erfunden; alle Daten sind synthetisch."
        : "This is a portfolio project. The driving schools, people and companies named here are fictitious; all data is synthetic."}
    </p>
  );
}
