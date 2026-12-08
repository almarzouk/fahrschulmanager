"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, NativeSelect } from "@/components/app/form";
import { ErrorState, LoadingState } from "@/components/app/states";
import { api } from "@/lib/api";
import { applyServerErrors } from "@/lib/form-errors";
import { useI18n } from "@/lib/i18n";

interface SchoolInfo {
  name: string;
  branches: { id: number; name: string }[];
  license_classes: { id: number; code: string; name_de: string; name_en: string; min_age: number }[];
}

function ageOf(birth: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birth)) return 99;
  const b = new Date(birth + "T00:00:00");
  const n = new Date();
  let a = n.getFullYear() - b.getFullYear();
  if (n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate())) a--;
  return a;
}

const schema = z
  .object({
    license_class_id: z.string().min(1),
    branch_id: z.string().min(1),
    first_name: z.string().trim().min(1).max(80),
    last_name: z.string().trim().min(1).max(80),
    birth_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    email: z.email(),
    phone: z.string().max(40).optional(),
    street: z.string().trim().min(1).max(120),
    postal_code: z.string().regex(/^\d{5}$/),
    city: z.string().trim().min(1).max(80),
    guardian_name: z.string().max(120).optional(),
    guardian_email: z.union([z.email(), z.literal("")]).optional(),
    message: z.string().max(1000).optional(),
    privacy_accepted: z.literal(true),
    website: z.string().optional(),
  })
  .refine((v) => ageOf(v.birth_date) >= 18 || (v.guardian_name ?? "").trim().length > 0, { path: ["guardian_name"] });

type Values = z.infer<typeof schema>;

export default function EnrollPage() {
  const { t, locale } = useI18n();
  const [done, setDone] = useState(false);
  const school = useQuery({
    queryKey: ["public-school", "gruenpfeil"],
    queryFn: async () => (await api<{ data: SchoolInfo }>("/public/schools/gruenpfeil")).data,
  });
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { license_class_id: "", branch_id: "", first_name: "", last_name: "", birth_date: "", email: "", street: "", postal_code: "", city: "", website: "" },
  });
  const errors = form.formState.errors;
  const err = (k: keyof Values) => (errors[k] ? (errors[k]?.type === "server" ? String(errors[k]?.message) : t("common.required")) : undefined);
  const minor = ageOf(form.watch("birth_date") ?? "") < 18;

  async function submit(v: Values) {
    try {
      await api("/public/schools/gruenpfeil/enrollments", {
        method: "POST",
        json: { ...v, license_class_id: Number(v.license_class_id), branch_id: Number(v.branch_id), website: v.website || undefined },
      });
      setDone(true);
      window.scrollTo({ top: 0 });
    } catch (e) {
      applyServerErrors(e, form.setError, t("common.error"));
    }
  }

  if (done) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center" role="status">
        <CheckCircle2 className="mx-auto size-12 text-success" aria-hidden />
        <h1 className="mt-4 text-2xl font-semibold">{t("enroll.done.title")}</h1>
        <p className="mt-2 text-muted-foreground">{t("enroll.done.text")}</p>
        <Link href="/" className="mt-6 inline-block text-primary underline">
          {t("common.back")}
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-semibold">{t("enroll.title")}</h1>
      <p className="mt-1 text-muted-foreground">
        {school.data?.name} · {t("enroll.subtitle")}
      </p>
      <div className="mt-8">
        {school.isPending ? (
          <LoadingState rows={6} />
        ) : school.isError ? (
          <ErrorState error={school.error} onRetry={() => school.refetch()} />
        ) : (
          <form className="grid gap-5 rounded-2xl border bg-card p-6 sm:grid-cols-2" noValidate onSubmit={form.handleSubmit(submit)}>
            <Field label={t("enroll.class")} error={err("license_class_id")}>
              {(p) => (
                <NativeSelect className="h-10" {...p} {...form.register("license_class_id")}>
                  <option value="">–</option>
                  {school.data.license_classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} · {locale === "de" ? c.name_de : c.name_en}
                    </option>
                  ))}
                </NativeSelect>
              )}
            </Field>
            <Field label={t("enroll.branch")} error={err("branch_id")}>
              {(p) => (
                <NativeSelect className="h-10" {...p} {...form.register("branch_id")}>
                  <option value="">–</option>
                  {school.data.branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </NativeSelect>
              )}
            </Field>
            <Field label={t("common.first_name")} error={err("first_name")}>
              {(p) => <Input className="h-10" autoComplete="given-name" {...p} {...form.register("first_name")} />}
            </Field>
            <Field label={t("common.last_name")} error={err("last_name")}>
              {(p) => <Input className="h-10" autoComplete="family-name" {...p} {...form.register("last_name")} />}
            </Field>
            <Field label={t("common.birth_date")} error={err("birth_date")}>
              {(p) => <Input type="date" className="h-10" autoComplete="bday" {...p} {...form.register("birth_date")} />}
            </Field>
            <Field label={t("common.email")} error={err("email")}>
              {(p) => <Input type="email" className="h-10" autoComplete="email" {...p} {...form.register("email")} />}
            </Field>
            <Field label={`${t("common.phone")} (${t("common.optional")})`} error={err("phone")}>
              {(p) => <Input type="tel" className="h-10" autoComplete="tel" {...p} {...form.register("phone")} />}
            </Field>
            <Field label={t("common.street")} error={err("street")}>
              {(p) => <Input className="h-10" autoComplete="street-address" {...p} {...form.register("street")} />}
            </Field>
            <Field label={t("common.postal_code")} error={err("postal_code")}>
              {(p) => <Input className="h-10" inputMode="numeric" autoComplete="postal-code" {...p} {...form.register("postal_code")} />}
            </Field>
            <Field label={t("common.city")} error={err("city")}>
              {(p) => <Input className="h-10" autoComplete="address-level2" {...p} {...form.register("city")} />}
            </Field>
            {minor ? (
              <fieldset className="grid gap-4 rounded-xl border border-amber-300 bg-amber-50/60 p-4 sm:col-span-2 sm:grid-cols-2">
                <legend className="px-1 text-sm font-medium">{t("enroll.guardian")}</legend>
                <p className="text-sm text-amber-950 sm:col-span-2">{t("enroll.minor_hint")}</p>
                <Field label={t("enroll.guardian_name")} error={err("guardian_name")}>
                  {(p) => <Input className="h-10" {...p} {...form.register("guardian_name")} />}
                </Field>
                <Field label={`${t("enroll.guardian_email")} (${t("common.optional")})`} error={err("guardian_email")}>
                  {(p) => <Input type="email" className="h-10" {...p} {...form.register("guardian_email")} />}
                </Field>
              </fieldset>
            ) : null}
            <Field label={`${t("enroll.message")} (${t("common.optional")})`} className="sm:col-span-2" error={err("message")}>
              {(p) => <Textarea rows={3} {...p} {...form.register("message")} />}
            </Field>
            {/* Honeypot for bots: hidden from people and assistive technology. */}
            <div aria-hidden className="absolute -left-[9999px]">
              <label>
                Website
                <input tabIndex={-1} autoComplete="off" {...form.register("website")} />
              </label>
            </div>
            <div className="sm:col-span-2">
              <label className="flex items-start gap-3 text-sm">
                <input type="checkbox" className="mt-1 size-4 accent-primary" aria-invalid={errors.privacy_accepted ? true : undefined} {...form.register("privacy_accepted")} />
                <span>
                  {t("enroll.privacy")}{" "}
                  <Link href="/datenschutz" className="text-primary underline" target="_blank">
                    {t("legal.privacy")}
                  </Link>
                </span>
              </label>
              {errors.privacy_accepted ? <p className="mt-1 text-xs text-destructive">{t("common.required")}</p> : null}
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" className="h-11 px-6 text-base" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting ? <Loader2 className="animate-spin" aria-hidden /> : null}
                {t("enroll.submit")}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
