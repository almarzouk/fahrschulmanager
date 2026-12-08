"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, NativeSelect } from "@/components/app/form";
import { PageHeader } from "@/components/app/states";
import { api } from "@/lib/api";
import { useMeta } from "@/lib/auth";
import { applyServerErrors } from "@/lib/form-errors";
import { useI18n } from "@/lib/i18n";

const schema = z.object({
  branch_id: z.string().min(1),
  license_class_id: z.string().min(1),
  instructor_id: z.string().optional(),
  first_name: z.string().trim().min(1),
  last_name: z.string().trim().min(1),
  birth_date: z.string().min(1),
  email: z.email(),
  phone: z.string().optional(),
  street: z.string().trim().min(1),
  postal_code: z.string().regex(/^\d{5}$/),
  city: z.string().trim().min(1),
  guardian_name: z.string().optional(),
  guardian_email: z.union([z.email(), z.literal("")]).optional(),
});
type Values = z.infer<typeof schema>;

export default function NewStudentPage() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const meta = useMeta();
  const [password, setPassword] = useState<{ id: number; pw: string } | null>(null);
  const form = useForm<Values>({ resolver: zodResolver(schema) });
  const e = form.formState.errors;
  const err = (k: keyof Values) => (e[k] ? (e[k]?.type === "server" ? String(e[k]?.message) : t("common.required")) : undefined);

  async function submit(v: Values) {
    try {
      const res = await api<{ data: { student_id: number; initial_password: string } }>("/students", {
        method: "POST",
        json: {
          ...v,
          branch_id: Number(v.branch_id),
          license_class_id: Number(v.license_class_id),
          instructor_id: v.instructor_id ? Number(v.instructor_id) : null,
          guardian_email: v.guardian_email || null,
        },
      });
      toast.success(t("students.created"));
      setPassword({ id: res.data.student_id, pw: res.data.initial_password });
    } catch (err) {
      applyServerErrors(err, form.setError, t("common.error"));
    }
  }

  if (password) {
    return (
      <div className="mx-auto max-w-lg rounded-xl border bg-card p-6" role="status">
        <h1 className="text-xl font-semibold">{t("students.created")}</h1>
        <p className="mt-3 text-sm">{t("students.initial_password", { pw: "" })}</p>
        <p className="mt-2 rounded-lg bg-muted px-3 py-2 font-mono text-lg select-all">{password.pw}</p>
        <Button className="mt-5" onClick={() => router.push(`/schueler/${password.id}`)}>
          {t("common.open")}
        </Button>
      </div>
    );
  }

  return (
    <>
      <PageHeader title={t("students.new")} actions={<Link href="/schueler" className="text-sm text-primary hover:underline">{t("common.back")}</Link>} />
      <form className="grid max-w-3xl gap-4 rounded-xl border bg-card p-6 sm:grid-cols-2" noValidate onSubmit={form.handleSubmit(submit)}>
        <Field label={t("common.class")} error={err("license_class_id")}>
          {(p) => (
            <NativeSelect {...p} {...form.register("license_class_id")}>
              <option value="">–</option>
              {meta.data?.license_classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} · {locale === "de" ? c.name_de : c.name_en}
                </option>
              ))}
            </NativeSelect>
          )}
        </Field>
        <Field label={t("common.branch")} error={err("branch_id")}>
          {(p) => (
            <NativeSelect {...p} {...form.register("branch_id")}>
              <option value="">–</option>
              {meta.data?.branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </NativeSelect>
          )}
        </Field>
        <Field label={`${t("common.instructor")} (${t("common.optional")})`} className="sm:col-span-2">
          {(p) => (
            <NativeSelect {...p} {...form.register("instructor_id")}>
              <option value="">–</option>
              {meta.data?.instructors.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.first_name} {i.last_name} ({i.license_classes.join(", ")})
                </option>
              ))}
            </NativeSelect>
          )}
        </Field>
        <Field label={t("common.first_name")} error={err("first_name")}>{(p) => <Input {...p} {...form.register("first_name")} />}</Field>
        <Field label={t("common.last_name")} error={err("last_name")}>{(p) => <Input {...p} {...form.register("last_name")} />}</Field>
        <Field label={t("common.birth_date")} error={err("birth_date")}>{(p) => <Input type="date" {...p} {...form.register("birth_date")} />}</Field>
        <Field label={t("common.email")} error={err("email")}>{(p) => <Input type="email" {...p} {...form.register("email")} />}</Field>
        <Field label={`${t("common.phone")} (${t("common.optional")})`}>{(p) => <Input type="tel" {...p} {...form.register("phone")} />}</Field>
        <Field label={t("common.street")} error={err("street")}>{(p) => <Input {...p} {...form.register("street")} />}</Field>
        <Field label={t("common.postal_code")} error={err("postal_code")}>{(p) => <Input inputMode="numeric" {...p} {...form.register("postal_code")} />}</Field>
        <Field label={t("common.city")} error={err("city")}>{(p) => <Input {...p} {...form.register("city")} />}</Field>
        <Field label={`${t("enroll.guardian_name")} (${t("common.optional")})`} error={err("guardian_name")}>{(p) => <Input {...p} {...form.register("guardian_name")} />}</Field>
        <Field label={`${t("enroll.guardian_email")} (${t("common.optional")})`} error={err("guardian_email")}>{(p) => <Input type="email" {...p} {...form.register("guardian_email")} />}</Field>
        <div className="sm:col-span-2">
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {t("common.save")}
          </Button>
        </div>
      </form>
    </>
  );
}
