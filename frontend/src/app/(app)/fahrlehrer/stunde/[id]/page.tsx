"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { LessonStatus } from "@/components/app/bits";
import { Field, NativeSelect } from "@/components/app/form";
import { ErrorState, LoadingState, PageHeader } from "@/components/app/states";
import { SignatureImage, typeName } from "@/components/domain/lessons";
import { RatingDots } from "@/components/domain/progress";
import { SignaturePad } from "@/components/domain/signature-pad";
import { NumberPlate } from "@/components/road/details";
import { TypeSign } from "@/components/road/signs";
import { api } from "@/lib/api";
import { useMeta } from "@/lib/auth";
import { date, dateTime, time } from "@/lib/format";
import { toastError } from "@/lib/form-errors";
import { useI18n } from "@/lib/i18n";
import type { MessageKey } from "@/lib/messages/de";
import type { Lesson } from "@/lib/types";

export default function LessonDocumentPage() {
  const { id } = useParams<{ id: string }>();
  const { t, locale } = useI18n();
  const meta = useMeta();
  const router = useRouter();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["lesson", id], queryFn: async () => (await api<{ data: Lesson }>(`/lessons/${id}`)).data });

  const [notes, setNotes] = useState("");
  const [startKm, setStartKm] = useState("");
  const [endKm, setEndKm] = useState("");
  const [ratings, setRatings] = useState<Record<number, number>>({});
  const [signer, setSigner] = useState("");
  const [svg, setSvg] = useState<string | null>(null);
  const onSig = useCallback((s: string | null) => setSvg(s), []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- prefill the signer with the student's name once loaded
  useEffect(() => { if (q.data?.student && !signer) setSigner(q.data.student.name); }, [q.data, signer]);

  const complete = useMutation({
    mutationFn: () =>
      api(`/lessons/${id}/complete`, {
        method: "POST",
        json: {
          notes: notes || null,
          start_km: startKm ? Number(startKm) : null,
          end_km: endKm ? Number(endKm) : null,
          ratings: Object.entries(ratings).map(([skill_id, rating]) => ({ skill_id: Number(skill_id), rating })),
          signer_name: signer,
          signature_svg: svg,
        },
      }),
    onSuccess: () => {
      toast.success(t("complete.done"));
      qc.invalidateQueries({ queryKey: ["my-day"] });
      qc.invalidateQueries({ queryKey: ["lesson", id] });
      router.push("/fahrlehrer");
    },
    onError: (e) => toastError(e, t("common.error")),
  });

  if (q.isPending) return <LoadingState rows={6} />;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  const l = q.data;
  const categories = Array.from(new Set(meta.data?.skills.map((s) => s.category) ?? []));

  return (
    <>
      <PageHeader
        title={l.status === "booked" ? t("complete.title") : `${typeName(l, locale)}, ${date(l.starts_at, locale)}`}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <TypeSign code={l.type?.code ?? "practice"} className="size-7" />
            <b className="text-lg text-foreground">{l.student?.name}</b> {typeName(l, locale)}, {date(l.starts_at, locale)}, {time(l.starts_at, locale)}–{time(l.ends_at, locale)}
            {l.vehicle ? <NumberPlate plate={l.vehicle.plate} className="text-sm" /> : null} <LessonStatus status={l.status} />
          </span>
        }
        actions={<Link href="/fahrlehrer" className={buttonVariants({ variant: "outline" })}>{t("common.back")}</Link>}
      />

      {l.status === "booked" ? (
        <form
          className="grid grid-cols-[minmax(0,1fr)] gap-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (!svg) {
              toast.error(t("complete.need_signature"));
              return;
            }
            complete.mutate();
          }}
        >
          <section className="grid gap-3 panel p-5 sm:grid-cols-2">
            <Field label={t("lesson.notes")} className="sm:col-span-2">
              {(p) => <Textarea {...p} rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={2000} />}
            </Field>
            <Field label={t("complete.start_km")}>{(p) => <Input {...p} type="number" inputMode="numeric" min={0} value={startKm} onChange={(e) => setStartKm(e.target.value)} />}</Field>
            <Field label={t("complete.end_km")}>{(p) => <Input {...p} type="number" inputMode="numeric" min={startKm || 0} value={endKm} onChange={(e) => setEndKm(e.target.value)} />}</Field>
          </section>

          <section className="panel p-5" aria-labelledby="rate-h">
            <h2 id="rate-h" className="card-title">{t("complete.ratings")}</h2>
            <p className="mb-3 text-sm text-muted-foreground">{t("complete.ratings_hint")}</p>
            <div className="gap-x-12 md:columns-2 [&>div]:mb-6 [&>div]:break-inside-avoid">
              {categories.map((cat) => (
                <div key={cat}>
                  <h3 className="mb-1 text-lg font-extrabold">{t(`skill.cat.${cat}` as MessageKey)}</h3>
                  <ul className="[&>li]:border-t [&>li]:py-1.5 max-sm:[&>li]:py-3">
                    {meta.data!.skills.filter((s) => s.category === cat).map((s) => (
                      <li key={s.id}>
                        <fieldset className="flex flex-wrap items-center gap-1.5">
                          <legend className="float-left min-w-0 flex-1 basis-40 font-semibold max-sm:basis-full">{locale === "de" ? s.name_de : s.name_en}</legend>
                          {[1, 2, 3, 4, 5].map((n) => (
                            <label key={n} className={cn("grid size-10 cursor-pointer place-items-center rounded-md border-2 font-extrabold transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring", ratings[s.id] === n ? "border-foreground bg-sign" : ratings[s.id] > n ? "border-transparent bg-[#ffe999]" : "border-input bg-card hover:bg-accent")} title={t(`rating.${n}` as MessageKey)}>
                              <input type="radio" className="sr-only" name={`skill-${s.id}`} value={n} checked={ratings[s.id] === n} onChange={() => setRatings({ ...ratings, [s.id]: n })} />
                              {n}
                              <span className="sr-only">{t(`rating.${n}` as MessageKey)}</span>
                            </label>
                          ))}
                          {ratings[s.id] ? (
                            <button type="button" className="text-xs text-muted-foreground underline" onClick={() => { const r = { ...ratings }; delete r[s.id]; setRatings(r); }}>
                              {t("complete.clear")}
                            </button>
                          ) : null}
                        </fieldset>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>

          <section className="grid gap-3 panel p-5">
            <h2 className="card-title">{t("complete.signature")}</h2>
            <Field label={t("complete.signer")}>{(p) => <Input {...p} value={signer} onChange={(e) => setSigner(e.target.value)} required maxLength={120} className="max-w-sm" />}</Field>
            <SignaturePad onChange={onSig} typedName={signer} />
          </section>

          <div className="sticky bottom-0 -mx-4 border-t bg-background/95 px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0">
            <Button type="submit" className="h-11 w-full px-6 text-base sm:w-auto" disabled={complete.isPending || !signer}>
              {complete.isPending ? <Loader2 className="animate-spin" aria-hidden /> : <CheckCircle2 aria-hidden />}
              {t("complete.submit")}
            </Button>
          </div>
        </form>
      ) : (
        <CompletedView lesson={l} />
      )}
    </>
  );
}

function CompletedView({ lesson: l }: { lesson: Lesson }) {
  const { t, locale } = useI18n();
  const meta = useMeta();
  const qc = useQueryClient();
  const [field, setField] = useState("instructor_notes");
  const [value, setValue] = useState("");
  const [reason, setReason] = useState("");
  const correct = useMutation({
    mutationFn: () => api(`/lessons/${l.id}/corrections`, { method: "POST", json: { field, new_value: value || null, reason } }),
    onSuccess: () => {
      toast.success(t("complete.correction.saved"));
      setValue("");
      setReason("");
      qc.invalidateQueries({ queryKey: ["lesson", String(l.id)] });
    },
    onError: (e) => toastError(e, t("common.error")),
  });
  const skillName = (id: number) => {
    const s = meta.data?.skills.find((x) => x.id === id);
    return s ? (locale === "de" ? s.name_de : s.name_en) : `#${id}`;
  };
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="grid gap-3 panel p-5 text-sm">
        {l.instructor_notes ? <div><p className="text-muted-foreground">{t("lesson.notes")}</p><p className="whitespace-pre-wrap">{l.instructor_notes}</p></div> : null}
        {l.start_km != null ? <p><span className="text-muted-foreground">{t("lesson.km")}:</span> {t("lesson.km.range", { a: l.start_km, b: l.end_km ?? "–" })}</p> : null}
        {l.ratings?.length ? (
          <ul className="space-y-1">
            {l.ratings.map((r) => <li key={r.skill_id} className="flex items-center justify-between gap-2"><span>{skillName(r.skill_id)}</span><RatingDots value={r.rating} /></li>)}
          </ul>
        ) : null}
        {l.signature ? (
          <div className="rounded-lg border bg-white p-2">
            <SignatureImage svg={l.signature.svg} className="h-24 w-full object-contain" />
            <p className="mt-1 text-xs text-muted-foreground">{t("lesson.signed", { name: l.signature.signer_name })} · {dateTime(l.signature.signed_at, locale)}</p>
          </div>
        ) : null}
        {l.cancel_reason ? <p><span className="text-muted-foreground">{t("common.reason")}:</span> {l.cancel_reason}</p> : null}
      </section>
      {l.status === "completed" ? (
        <section className="grid content-start gap-3 panel p-5">
          <h2 className="card-title">{t("complete.corrections")}</h2>
          {l.corrections?.length ? (
            <ul className="divide-y text-sm">
              {l.corrections.map((c, i) => (
                <li key={i} className="py-2">
                  <p className="font-mono text-xs">{c.field}</p>
                  <p>{t("correction.old")}: <span className="text-muted-foreground line-through">{c.old_value ?? "–"}</span> {t("correction.new")}: <b>{c.new_value ?? "–"}</b></p>
                  <p className="text-xs text-muted-foreground">{c.reason} · {dateTime(c.created_at, locale)}</p>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted-foreground">{t("common.none")}</p>}
          <form className="grid gap-3 border-t pt-3" onSubmit={(e) => { e.preventDefault(); if (reason.length >= 5) correct.mutate(); }}>
            <h3 className="card-title">{t("complete.correction")}</h3>
            <Field label={t("complete.correction.field")}>
              {(p) => (
                <NativeSelect {...p} value={field} onChange={(e) => setField(e.target.value)}>
                  <option value="instructor_notes">{t("lesson.notes")}</option>
                  <option value="start_km">{t("complete.start_km")}</option>
                  <option value="end_km">{t("complete.end_km")}</option>
                </NativeSelect>
              )}
            </Field>
            <Field label={t("complete.correction.value")}>{(p) => <Input {...p} value={value} onChange={(e) => setValue(e.target.value)} />}</Field>
            <Field label={t("common.reason")}>{(p) => <Input {...p} value={reason} onChange={(e) => setReason(e.target.value)} minLength={5} required />}</Field>
            <Button type="submit" variant="outline" disabled={reason.length < 5 || correct.isPending}>{t("common.save")}</Button>
          </form>
        </section>
      ) : null}
    </div>
  );
}
