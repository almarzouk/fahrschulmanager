import { expect, test } from "@playwright/test";
import { apiCall, loginApi, USERS } from "./helpers";

test("ohne Anmeldung führt jeder geschützte Bereich zum Login", async ({ page }) => {
  for (const path of ["/buero", "/schueler", "/fahrlehrer", "/portal", "/einstellungen"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login\?next=/);
  }
  const res = await page.request.get("/api/v1/students", { headers: { accept: "application/json" } });
  expect(res.status()).toBe(401);
});

test("Fahrschüler kommen nicht ins Büro @mobile", async ({ page }) => {
  await loginApi(page, USERS.demoStudent);
  await page.goto("/schueler");
  await expect(page.getByText("Kein Zugriff").first()).toBeVisible();
  expect((await apiCall(page, "GET", "/students")).status()).toBe(403);
  expect((await apiCall(page, "GET", "/invoices")).status()).toBe(403);
  expect((await apiCall(page, "GET", "/settings/school")).status()).toBe(403);
});

test("Fahrschüler sehen nur die eigenen Daten", async ({ page }) => {
  await loginApi(page, USERS.demoOffice);
  const list = (await (await apiCall(page, "GET", "/students?per_page=5")).json()) as { data: { id: number }[] };
  await loginApi(page, USERS.demoStudent);
  const own = (await (await apiCall(page, "GET", "/portal/overview")).json()) as { data: { student: { id: number } } };
  const foreign = list.data.find((s) => s.id !== own.data.student.id)!;
  expect([403, 404]).toContain((await apiCall(page, "GET", `/students/${foreign.id}/progress`)).status());
  expect([403, 404]).toContain((await apiCall(page, "GET", `/students/${foreign.id}/account`)).status());
});

test("Fahrlehrer erreichen weder Finanzen noch Einstellungen", async ({ page }) => {
  await loginApi(page, USERS.demoInstructor);
  expect((await apiCall(page, "GET", "/payments")).status()).toBe(403);
  expect((await apiCall(page, "GET", "/audit-logs")).status()).toBe(403);
  await page.goto("/rechnungen");
  await expect(page.getByText("Kein Zugriff").first()).toBeVisible();
});

test("Büro erreicht keine Inhaber-Funktionen", async ({ page }) => {
  await loginApi(page, USERS.demoOffice);
  expect((await apiCall(page, "GET", "/reports/kpis")).status()).toBe(403);
  expect((await apiCall(page, "GET", "/settings/users")).status()).toBe(403);
});

test("Mandantentrennung: eine andere Fahrschule sieht keine fremden Schüler", async ({ page }) => {
  await loginApi(page, USERS.demoOffice);
  const list = (await (await apiCall(page, "GET", "/students?per_page=1")).json()) as { data: { id: number }[] };
  const id = list.data[0]!.id;
  await loginApi(page, "demo-inhaber@elbblick.example");
  expect((await apiCall(page, "GET", `/students/${id}`)).status()).toBe(404);
  const own = (await (await apiCall(page, "GET", "/students?per_page=100")).json()) as { data: { id: number }[] };
  expect(own.data.some((s) => s.id === id)).toBe(false);
});

test("Demo-Zugänge sind schreibgeschützt @mobile", async ({ page }) => {
  await loginApi(page, USERS.demoOffice);
  await page.goto("/buero");
  await expect(page.getByText("Demo-Umgebung, keine echten Daten")).toBeVisible();
  const res = await apiCall(page, "POST", "/payments", { student_id: 1, amount_cents: 100, method: "cash", paid_on: "2026-01-01" }, { "idempotency-key": crypto.randomUUID() });
  expect(res.status()).toBe(403);
  expect(((await res.json()) as { type: string }).type).toContain("demo_read_only");
});
