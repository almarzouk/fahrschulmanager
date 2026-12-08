import { expect, test } from "@playwright/test";
import { apiCall, loginApi, loginUi, USERS } from "./helpers";

test("Anmeldung online, Annahme im Büro, erster Login im Schülerportal", async ({ page }) => {
  test.skip(!process.env.E2E_PASSWORD, "E2E_PASSWORD not set");
  const tag = Date.now().toString(36);
  const first = `Testa${tag}`;
  const email = `e2e-${tag}@mail.example`;

  // 1. Public online application.
  await page.goto("/anmelden");
  await page.getByLabel("Führerscheinklasse").selectOption({ index: 1 });
  await page.getByLabel("Filiale").selectOption({ index: 1 });
  await page.getByLabel("Vorname").fill(first);
  await page.getByLabel("Nachname").fill("Beispiel");
  await page.getByLabel("Geburtsdatum").fill("2001-04-12");
  await page.getByLabel("E-Mail", { exact: true }).fill(email);
  await page.getByLabel("Straße und Hausnummer").fill("Musterweg 1");
  await page.getByLabel("PLZ").fill("12345");
  await page.getByLabel("Ort", { exact: true }).fill("Beispielstadt");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Anmeldung absenden" }).click();
  await expect(page.getByRole("heading", { name: "Danke für deine Anmeldung!" })).toBeVisible();

  // 2. Office accepts it; the new student gets a login.
  await loginUi(page, USERS.office);
  await expect(page).toHaveURL(/\/buero/);
  await page.goto("/anmeldungen");
  const card = page.getByRole("listitem").filter({ hasText: first });
  await card.getByRole("button", { name: "Annehmen" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Annehmen" }).click();
  const pw = (await page.locator("p.font-mono").textContent())?.trim() ?? "";
  expect(pw.length).toBeGreaterThanOrEqual(10);
  await page.getByRole("link", { name: "Öffnen" }).click();
  await expect(page.getByRole("heading", { name: new RegExp(first) })).toBeVisible();

  // 3. The student signs in for the first time and lands in the portal.
  await loginUi(page, email, pw);
  await expect(page).toHaveURL(/\/portal/);
  await expect(page.getByRole("main")).toContainText(first);
});

test("Büro bucht eine Fahrstunde, Fahrlehrer sieht sie im Tagesplan", async ({ page }) => {
  test.skip(!process.env.E2E_PASSWORD, "E2E_PASSWORD not set");
  await loginApi(page, USERS.instructor);
  const me = (await (await apiCall(page, "GET", "/instructor/me")).json()) as { data: { id: number } };

  await loginApi(page, USERS.office);
  const students = (await (await apiCall(page, "GET", `/students?status=active&per_page=100&instructor_id=${me.data.id}`)).json()) as {
    data: { id: number }[];
  };
  expect(students.data.length).toBeGreaterThan(0);

  const from = new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10);
  const to = new Date(Date.now() + 12 * 86_400_000).toISOString().slice(0, 10);
  const slots = (await (await apiCall(page, "GET", `/instructors/${me.data.id}/slots?from=${from}&to=${to}`)).json()) as { data: { starts_at: string }[] };
  expect(slots.data.length).toBeGreaterThan(0);

  // Booking rules (contract, documents, weekly limit) may reject some students; take the first that fits.
  let booked: { id: number } | null = null;
  outer: for (const slot of slots.data.slice(0, 6)) {
    for (const s of students.data.slice(0, 15)) {
      const res = await apiCall(page, "POST", "/lessons", { student_id: s.id, instructor_id: me.data.id, lesson_type: "practice", starts_at: slot.starts_at }, { "idempotency-key": crypto.randomUUID() });
      if (res.status() === 201) {
        booked = ((await res.json()) as { data: { id: number } }).data;
        break outer;
      }
      expect([409, 422]).toContain(res.status());
    }
  }
  expect(booked, "a lesson could be booked").not.toBeNull();

  await loginUi(page, USERS.instructor);
  await expect(page).toHaveURL(/\/fahrlehrer/);
  await page.goto(`/fahrlehrer/stunde/${booked!.id}`);
  await expect(page.getByRole("main")).toBeVisible();
  await expect(page.getByText(/Kein Zugriff|nicht gefunden/i)).toHaveCount(0);
});
