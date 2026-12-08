"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Pill } from "@/components/app/bits";
import { Field, NativeSelect } from "@/components/app/form";
import { PageHeader, QueryView } from "@/components/app/states";
import { api } from "@/lib/api";
import { useMe } from "@/lib/auth";
import { addDays, date, dateTime, euro, isoDay } from "@/lib/format";
import { toastError } from "@/lib/form-errors";
import { useI18n } from "@/lib/i18n";
import type { MessageKey } from "@/lib/messages/de";

type School = Record<"name" | "legal_name" | "street" | "postal_code" | "city" | "phone" | "email" | "tax_number" | "vat_id" | "iban" | "bic", string | null>;
type Rules = Record<"cancel_deadline_hours" | "late_cancel_fee_percent" | "max_open_bookings" | "booking_horizon_days" | "min_lead_hours" | "slot_minutes", number>;
interface PriceList {
  id: number;
  name: string;
  valid_from: string;
  license_class_id: number;
  license_class: { id: number; code: string };
  items: { key: string; label_de: string; label_en: string; amount_cents: number; vat_rate_bp: number }[];
}
interface StaffUser { id: number; name: string; email: string; role: string; is_demo: boolean; is_active: boolean; last_login_at: string | null }

export default function SettingsPage() {
  const { t } = useI18n();
  return (
    <>
      <PageHeader title={t("settings.title")} />
      <Tabs defaultValue="school">
        <div className="overflow-x-auto">
          <TabsList>
            <TabsTrigger value="school">{t("settings.school")}</TabsTrigger>
            <TabsTrigger value="rules">{t("settings.rules")}</TabsTrigger>
            <TabsTrigger value="prices">{t("settings.prices")}</TabsTrigger>
            <TabsTrigger value="users">{t("settings.users")}</TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="school" className="mt-4"><SchoolForm /></TabsContent>
        <TabsContent value="rules" className="mt-4"><RulesForm /></TabsContent>
        <TabsContent value="prices" className="mt-4"><Prices /></TabsContent>
        <TabsContent value="users" className="mt-4"><Users /></TabsContent>
      </Tabs>
    </>
  );
}

function SchoolForm() {
  const { t } = useI18n();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["settings-school"], queryFn: async () => (await api<{ data: School }>("/settings/school")).data });
  const [v, setV] = useState<School | null>(null);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- copy server data into the editable form once loaded
  useEffect(() => { if (q.data) setV(q.data); }, [q.data]);
  const m = useMutation({
    mutationFn: () => {
      const body: Partial<School> = {};
      (Object.keys(v!) as (keyof School)[]).forEach((k) => { if (k in (q.data ?? {}) && v![k] !== q.data![k]) body[k] = v![k] || null; });
      return api("/settings/school", { method: "PATCH", json: body });
    },
    onSuccess: () => { toast.success(t("common.saved")); qc.invalidateQueries({ queryKey: ["settings-school"] }); },
    onError: (e) => toastError(e, t("common.error")),
  });
  const fields: [keyof School, string][] = [
    ["name", t("common.name")], ["legal_name", t("settings.legal_name")], ["street", t("common.street")], ["postal_code", t("common.postal_code")],
    ["city", t("common.city")], ["phone", t("common.phone")], ["email", t("common.email")], ["tax_number", t("settings.tax_number")],
    ["vat_id", t("settings.vat_id")], ["iban", t("settings.iban")], ["bic", t("settings.bic")],
  ];
  return (
    <QueryView query={q}>
      {() => v ? (
        <form className="grid max-w-3xl gap-3 rounded-xl border bg-card p-5 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); m.mutate(); }}>
          {fields.map(([k, label]) => (
            <Field key={k} label={label}>{(p) => <Input {...p} value={v[k] ?? ""} onChange={(e) => setV({ ...v, [k]: e.target.value })} />}</Field>
          ))}
          <div className="sm:col-span-2"><Button type="submit" disabled={m.isPending}>{t("common.save")}</Button></div>
        </form>
      ) : null}
    </QueryView>
  );
}

function RulesForm() {
  const { t } = useI18n();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["settings-rules"], queryFn: async () => (await api<{ data: Rules }>("/settings/booking-rules")).data });
  const [v, setV] = useState<Rules | null>(null);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- copy server data into the editable form once loaded
  useEffect(() => { if (q.data) setV(q.data); }, [q.data]);
  const keys: (keyof Rules)[] = ["cancel_deadline_hours", "late_cancel_fee_percent", "max_open_bookings", "booking_horizon_days", "min_lead_hours", "slot_minutes"];
  const m = useMutation({
    mutationFn: () => api("/settings/booking-rules", { method: "PATCH", json: Object.fromEntries(keys.map((k) => [k, Number(v![k])])) }),
    onSuccess: () => { toast.success(t("common.saved")); qc.invalidateQueries({ queryKey: ["settings-rules"] }); },
    onError: (e) => toastError(e, t("common.error")),
  });
  return (
    <QueryView query={q}>
      {() => v ? (
        <form className="grid max-w-3xl gap-3 rounded-xl border bg-card p-5 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); m.mutate(); }}>
          {keys.map((k) =>
            k === "slot_minutes" ? (
              <Field key={k} label={t(`settings.rule.${k}` as MessageKey)}>
                {(p) => (
                  <NativeSelect {...p} value={v[k]} onChange={(e) => setV({ ...v, [k]: Number(e.target.value) })}>
                    <option value={45}>45</option>
                    <option value={90}>90</option>
                  </NativeSelect>
                )}
              </Field>
            ) : (
              <Field key={k} label={t(`settings.rule.${k}` as MessageKey)}>
                {(p) => <Input {...p} type="number" min={0} value={v[k]} onChange={(e) => setV({ ...v, [k]: Number(e.target.value) })} />}
              </Field>
            ),
          )}
          <div className="sm:col-span-2"><Button type="submit" disabled={m.isPending}>{t("common.save")}</Button></div>
        </form>
      ) : null}
    </QueryView>
  );
}

function Prices() {
  const { t, locale } = useI18n();
  const q = useQuery({ queryKey: ["settings-prices"], queryFn: async () => (await api<{ data: PriceList[] }>("/settings/price-lists")).data });
  const [copy, setCopy] = useState<PriceList | null>(null);
  return (
    <QueryView query={q} isEmpty={(d) => d.length === 0}>
      {(lists) => (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            {lists.map((l) => (
              <section key={l.id} className="rounded-xl border bg-card p-4">
                <div className="mb-2 flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold">{l.name}</h3>
                    <p className="text-xs text-muted-foreground">{t("common.class")} {l.license_class.code} · {t("public.valid_from", { date: date(l.valid_from, locale) })}</p>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => setCopy(l)}><Copy aria-hidden /> {locale === "de" ? "Neue Version" : "New version"}</Button>
                </div>
                <Table>
                  <TableBody>
                    {l.items.map((i) => (
                      <TableRow key={i.key}>
                        <TableCell>{locale === "de" ? i.label_de : i.label_en}</TableCell>
                        <TableCell className="text-right text-xs text-muted-foreground">{i.vat_rate_bp / 100} %</TableCell>
                        <TableCell className="text-right tabular-nums">{euro(i.amount_cents, locale)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </section>
            ))}
          </div>
          <PriceListDialog base={copy} onClose={() => setCopy(null)} />
        </>
      )}
    </QueryView>
  );
}

function PriceListDialog({ base, onClose }: { base: PriceList | null; onClose: () => void }) {
  const { t, locale } = useI18n();
  const qc = useQueryClient();
  const [validFrom, setValidFrom] = useState(isoDay(addDays(new Date(), 1)));
  const [name, setName] = useState("");
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  useEffect(() => {
    if (base) {
      /* eslint-disable react-hooks/set-state-in-effect -- prefill from the list being copied */
      setName(`${base.name} (${new Date().getFullYear()})`);
      setAmounts(Object.fromEntries(base.items.map((i) => [i.key, (i.amount_cents / 100).toFixed(2).replace(".", ",")])));
      /* eslint-enable react-hooks/set-state-in-effect */
    }
  }, [base]);
  const m = useMutation({
    mutationFn: () =>
      api("/settings/price-lists", {
        method: "POST",
        json: {
          license_class_id: base!.license_class_id,
          name,
          valid_from: validFrom,
          items: base!.items.map((i) => ({ ...i, amount_cents: Math.round(Number((amounts[i.key] ?? "0").replace(/\./g, "").replace(",", ".")) * 100) })),
        },
      }),
    onSuccess: () => { toast.success(t("common.saved")); qc.invalidateQueries({ queryKey: ["settings-prices"] }); onClose(); },
    onError: (e) => toastError(e, t("common.error")),
  });
  return (
    <Dialog open={!!base} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader><DialogTitle>{t("settings.prices")} · {base?.license_class.code}</DialogTitle></DialogHeader>
        <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); m.mutate(); }}>
          <Field label={t("common.name")}>{(p) => <Input {...p} value={name} onChange={(e) => setName(e.target.value)} required />}</Field>
          <Field label={t("public.valid_from", { date: "" }).trim()}>{(p) => <Input {...p} type="date" min={isoDay(new Date())} value={validFrom} onChange={(e) => setValidFrom(e.target.value)} required />}</Field>
          {base?.items.map((i) => (
            <Field key={i.key} label={`${locale === "de" ? i.label_de : i.label_en} (€)`}>
              {(p) => <Input {...p} inputMode="decimal" value={amounts[i.key] ?? ""} onChange={(e) => setAmounts({ ...amounts, [i.key]: e.target.value })} required />}
            </Field>
          ))}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>{t("common.cancel")}</Button>
            <Button type="submit" disabled={m.isPending}>{t("common.save")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Users() {
  const { t, locale } = useI18n();
  const me = useMe();
  const qc = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [created, setCreated] = useState<string | null>(null);
  const [nu, setNu] = useState({ name: "", email: "", role: "office" });
  const q = useQuery({ queryKey: ["settings-users"], queryFn: async () => (await api<{ data: StaffUser[] }>("/settings/users")).data });
  const toggle = useMutation({
    mutationFn: (u: StaffUser) => api(`/settings/users/${u.id}`, { method: "PATCH", json: { is_active: !u.is_active } }),
    onSuccess: () => { toast.success(t("common.saved")); qc.invalidateQueries({ queryKey: ["settings-users"] }); },
    onError: (e) => toastError(e, t("common.error")),
  });
  const add = useMutation({
    mutationFn: () => api<{ initial_password: string }>("/settings/users", { method: "POST", json: nu }),
    onSuccess: (r) => { setCreated(r.initial_password); setNu({ name: "", email: "", role: "office" }); qc.invalidateQueries({ queryKey: ["settings-users"] }); },
    onError: (e) => toastError(e, t("common.error")),
  });
  return (
    <QueryView query={q}>
      {(users) => (
        <>
          <div className="mb-3"><Button onClick={() => { setCreated(null); setAdding(true); }}><Plus aria-hidden /> {t("settings.users")}</Button></div>
          <div className="overflow-x-auto rounded-xl border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("common.name")}</TableHead>
                  <TableHead>{t("common.email")}</TableHead>
                  <TableHead>Rolle</TableHead>
                  <TableHead className="hidden md:table-cell">{t("settings.last_login")}</TableHead>
                  <TableHead>{t("settings.active")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell className="font-medium">{u.name} {u.is_demo ? <Pill tone="amber">{t("settings.demo")}</Pill> : null}</TableCell>
                    <TableCell>{u.email}</TableCell>
                    <TableCell>{t(`role.${u.role}` as MessageKey)}</TableCell>
                    <TableCell className="hidden md:table-cell">{u.last_login_at ? dateTime(u.last_login_at, locale) : "–"}</TableCell>
                    <TableCell>
                      <Switch checked={u.is_active} disabled={u.id === me.data?.id || toggle.isPending} onCheckedChange={() => toggle.mutate(u)} aria-label={`${t("settings.active")}: ${u.name}`} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <Dialog open={adding} onOpenChange={(o) => !o && setAdding(false)}>
            <DialogContent>
              <DialogHeader><DialogTitle>{t("settings.users")}</DialogTitle></DialogHeader>
              {created ? (
                <div className="grid gap-2">
                  <p className="text-sm">{t("students.initial_password", { pw: "" })}</p>
                  <p className="rounded-lg bg-muted px-3 py-2 font-mono text-lg select-all">{created}</p>
                </div>
              ) : (
                <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); add.mutate(); }}>
                  <Field label={t("common.name")}>{(p) => <Input {...p} value={nu.name} onChange={(e) => setNu({ ...nu, name: e.target.value })} required />}</Field>
                  <Field label={t("common.email")}>{(p) => <Input {...p} type="email" value={nu.email} onChange={(e) => setNu({ ...nu, email: e.target.value })} required />}</Field>
                  <Field label="Rolle">
                    {(p) => (
                      <NativeSelect {...p} value={nu.role} onChange={(e) => setNu({ ...nu, role: e.target.value })}>
                        <option value="office">{t("role.office")}</option>
                        <option value="owner">{t("role.owner")}</option>
                      </NativeSelect>
                    )}
                  </Field>
                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setAdding(false)}>{t("common.cancel")}</Button>
                    <Button type="submit" disabled={add.isPending}>{t("common.save")}</Button>
                  </DialogFooter>
                </form>
              )}
            </DialogContent>
          </Dialog>
        </>
      )}
    </QueryView>
  );
}
