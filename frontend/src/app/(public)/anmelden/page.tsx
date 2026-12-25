"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CheckCircle2, Loader2 } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, NativeSelect } from "@/components/app/form";
import { ErrorState, LoadingState } from "@/components/app/states";
import { LearnerCar } from "@/components/road/vehicles";
import { api } from "@/lib/api";
import { applyServerErrors } from "@/lib/form-errors";
import { euro } from "@/lib/format";
import { useI18n } from "@/lib/i18n";

interface SchoolInfo {
  name: string;
  branches: { id: number; name: string }[];
  license_classes: { id: number; code: string; name_de: string; name_en: string; min_age: number }[];
  price_lists: { license_class: string; items: { key: string; label_de: string; label_en: string; amount_cents: number }[] }[];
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
      <div className="login-page flex flex-1 flex-col overflow-x-clip" role="status">
        <div className="mx-auto w-full max-w-[60rem] flex-1 px-4 py-16 sm:px-6">
          <CheckCircle2 className="size-14 text-success" aria-hidden />
          <h1 className="landing-title mt-4">{t("enroll.done.title")}</h1>
          <p className="mt-4 text-lg">{t("enroll.done.text")}</p>
          <Link href="/" className={buttonVariants({ size: "lg", className: "mt-8" })}>
            {t("common.back")}
          </Link>
        </div>
        <div className="login-road" aria-hidden><LearnerCar color="#1566c0" /></div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[90rem] px-4 py-10 sm:px-6">
      <h1 className="landing-title">{t("enroll.title")}</h1>
      <p className="mt-3 text-lg">
        {school.data?.name}. {t("enroll.subtitle")}
      </p>
      <div className="mt-8">
        {school.isPending ? (
          <LoadingState rows={6} />
        ) : school.isError ? (
          <ErrorState error={school.error} onRetry={() => school.refetch()} />
        ) : (
          <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <form className="panel relative grid gap-5 p-5 sm:grid-cols-2 sm:p-8" noValidate onSubmit={form.handleSubmit(submit)}>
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
              <fieldset className="grid gap-4 rounded-lg bg-accent p-5 sm:col-span-2 sm:grid-cols-2">
                <legend className="float-left text-lg font-extrabold sm:col-span-2">{t("enroll.guardian")}</legend>
                <p className="text-sm sm:col-span-2">{t("enroll.minor_hint")}</p>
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
                  <Link href="/datenschutz" className="text-link underline" target="_blank">
                    {t("legal.privacy")}
                  </Link>
                </span>
              </label>
              {errors.privacy_accepted ? <p className="mt-1 text-xs text-destructive">{t("common.required")}</p> : null}
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" size="lg" className="text-lg max-sm:w-full" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting ? <Loader2 className="animate-spin" aria-hidden /> : null}
                {t("enroll.submit")}
              </Button>
            </div>
          </form>
          <Prices list={school.data.price_lists.find((l) => l.license_class === school.data.license_classes.find((c) => String(c.id) === form.watch("license_class_id"))?.code)} />
          </div>
        )}
      </div>
    </div>
  );
}

/** Price list of the chosen class, as the school has it in its settings. */
function Prices({ list }: { list?: SchoolInfo["price_lists"][number] }) {
  const { t, locale } = useI18n();
  return (
    <aside className="board lg:sticky lg:top-6" aria-live="polite">
      <h2>{list ? t("enroll.price.title", { c: list.license_class }) : t("enroll.price.head")}</h2>
      {list ? (
        <dl className="mt-3">
          {list.items.map((item) => (
            <div key={item.key} className="flex items-baseline justify-between gap-4 border-t-2 border-foreground/15 py-2 leading-tight first:border-0">
              <dt className="font-semibold">{locale === "de" ? item.label_de : item.label_en}</dt>
              <dd className="text-xl font-black whitespace-nowrap">{euro(item.amount_cents, locale)}</dd>
            </div>
          ))}
        </dl>
      ) : <p className="mt-2">{t("enroll.price.none")}</p>}
    </aside>
  );
}
