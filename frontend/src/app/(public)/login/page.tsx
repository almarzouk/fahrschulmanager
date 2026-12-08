"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Briefcase, GraduationCap, LogIn, Loader2, Car, Crown } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/app/form";
import { ApiError } from "@/lib/api";
import { homeFor, login } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

const schema = z.object({ email: z.email(), password: z.string().min(1) });
type Values = z.infer<typeof schema>;

const DEMO_PASSWORD = "Demo-Fahrschule-2026";
const DEMO = [
  { email: "demo-inhaber@gruenpfeil.example", label: "login.demo.owner", icon: Crown },
  { email: "demo-buero@gruenpfeil.example", label: "login.demo.office", icon: Briefcase },
  { email: "demo-fahrlehrer@gruenpfeil.example", label: "login.demo.instructor", icon: Car },
  { email: "demo-schueler@gruenpfeil.example", label: "login.demo.student", icon: GraduationCap },
] as const;

export default function LoginPage() {
  const { t } = useI18n();
  const router = useRouter();
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { email: "", password: "" } });

  async function signIn(email: string, password: string, key: string) {
    setError(null);
    setBusy(key);
    try {
      const me = await login(email, password);
      qc.setQueryData(["me"], me);
      const next = new URLSearchParams(window.location.search).get("next");
      router.replace(next && next.startsWith("/") && !next.startsWith("//") ? next : homeFor(me.role));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t("common.error"));
      if (!(e instanceof ApiError)) toast.error(t("common.error"));
    } finally {
      setBusy(null);
    }
  }

  const demoMode = process.env.NEXT_PUBLIC_DEMO_MODE === "true";

  return (
    <div className="mx-auto grid max-w-5xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-2">
      <section className="rounded-2xl border bg-card p-6 shadow-sm sm:p-8">
        <h1 className="text-2xl font-semibold">{t("login.title")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("login.subtitle")}</p>
        <form className="mt-6 grid gap-4" noValidate onSubmit={form.handleSubmit((v) => signIn(v.email, v.password, "form"))}>
          <Field label={t("login.email")} error={form.formState.errors.email ? t("common.required") : undefined}>
            {(p) => <Input type="email" autoComplete="username" className="h-10" {...p} {...form.register("email")} />}
          </Field>
          <Field label={t("login.password")} error={form.formState.errors.password ? t("common.required") : undefined}>
            {(p) => <Input type="password" autoComplete="current-password" className="h-10" {...p} {...form.register("password")} />}
          </Field>
          {error ? (
            <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </p>
          ) : null}
          <Button type="submit" className="h-10" disabled={busy !== null}>
            {busy === "form" ? <Loader2 className="animate-spin" aria-hidden /> : <LogIn aria-hidden />}
            {t("login.submit")}
          </Button>
        </form>
      </section>
      {demoMode ? (
        <section className="rounded-2xl border border-primary/30 bg-primary/5 p-6 sm:p-8" aria-labelledby="demo-title">
          <h2 id="demo-title" className="text-xl font-semibold">
            {t("login.demo.title")}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">{t("login.demo.text")}</p>
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {DEMO.map(({ email, label, icon: Icon }) => (
              <Button
                key={email}
                variant="outline"
                className="h-auto flex-col items-start gap-1 bg-background p-4 text-left"
                disabled={busy !== null}
                onClick={() => signIn(email, DEMO_PASSWORD, email)}
              >
                <span className="flex items-center gap-2 font-semibold">
                  {busy === email ? <Loader2 className="animate-spin" aria-hidden /> : <Icon aria-hidden />}
                  {t(label)}
                </span>
                <span className="text-xs font-normal text-muted-foreground">{email}</span>
              </Button>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
