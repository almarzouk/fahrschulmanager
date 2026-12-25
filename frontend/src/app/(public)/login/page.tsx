"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DemoSigns, demoMode, useSignIn } from "@/components/app/demo-signs";
import { Field } from "@/components/app/form";
import { LearnerBike, LearnerCar } from "@/components/road/vehicles";
import { useI18n } from "@/lib/i18n";

const schema = z.object({ email: z.email(), password: z.string().min(1) });
type Values = z.infer<typeof schema>;

export default function LoginPage() {
  const { t } = useI18n();
  const auth = useSignIn();
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { email: "", password: "" } });

  return (
    <div className="login-page flex flex-1 flex-col overflow-x-clip">
      <div className="mx-auto grid w-full max-w-[76rem] flex-1 items-end gap-x-20 gap-y-14 px-4 pt-10 sm:px-6 lg:grid-cols-[minmax(0,26rem)_minmax(0,27rem)] lg:justify-between">
        <section className="self-center pb-4 lg:pb-14">
          <h1 className="landing-head">{t("login.title")}</h1>
          <p className="mt-3 text-lg">{t("login.subtitle")}</p>
          <form className="mt-8 grid gap-5" noValidate onSubmit={form.handleSubmit((v) => auth.signIn(v.email, v.password))}>
            <Field label={t("login.email")} error={form.formState.errors.email ? t("common.required") : undefined}>
              {(p) => <Input type="email" autoComplete="username" className="h-12 text-lg" {...p} {...form.register("email")} />}
            </Field>
            <Field label={t("login.password")} error={form.formState.errors.password ? t("common.required") : undefined}>
              {(p) => <Input type="password" autoComplete="current-password" className="h-12 text-lg" {...p} {...form.register("password")} />}
            </Field>
            {auth.error && !demoMode ? <p role="alert" className="font-semibold text-destructive">{auth.error}</p> : null}
            <Button type="submit" size="lg" className="text-lg" disabled={auth.busy !== null}>
              {auth.busy !== null && auth.busy === form.getValues("email") ? <Loader2 className="animate-spin" aria-hidden /> : null}
              {t("login.submit")}
            </Button>
          </form>
        </section>
        {demoMode ? <DemoSigns auth={auth} /> : null}
      </div>
      <div className="login-road" aria-hidden>
        <LearnerCar color="#b8121b" />
        <LearnerBike color="#1566c0" />
        <LearnerCar color="#0f766e" />
      </div>
    </div>
  );
}
