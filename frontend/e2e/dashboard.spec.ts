import { expect, test } from "@playwright/test";
import { apiCall, loginApi, USERS } from "./helpers";

const de = new Intl.NumberFormat("de-DE", { useGrouping: "always" });
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(new Date());

type Calendar = { data: { lessons: { status: string; instructor: { name: string } }[] } };
type Trends = { data: { weeks: { types: Record<string, number> }[]; exams: { month: string; practical: { passed: number; failed: number } }[] } };

test("Büro: die Straße zeigt die Fahrstunden der API, Filter bleiben in der Adresse", async ({ page }) => {
  await loginApi(page, USERS.demoOffice);
  const calendar = (await (await apiCall(page, "GET", `/calendar?from=${today()}&to=${today()}`)).json()) as Calendar;
  const lessons = calendar.data.lessons.filter((l) => l.status !== "late_cancelled").length;
  await page.goto("/buero");
  await expect(page.locator("#road-title")).toHaveText(new RegExp(`^${lessons} Fahrstunden? auf 8 Spuren$`));

  // Click on the sign of a lane: only this instructor, also after a reload.
  const sign = page.locator("button.road-sign").first();
  await sign.click();
  await expect(page).toHaveURL(/lehrer=\d+/);
  await expect(page.locator(".road-lane")).toHaveCount(1);
  await page.reload();
  await expect(page.locator(".road-lane")).toHaveCount(1);
  await page.getByRole("button", { name: "Filter löschen" }).click();
  await expect(page.locator(".road-lane")).toHaveCount(8);
  await expect(page).toHaveURL(/\/buero$/);
});

test("Büro: Fahrstunde mit der Tastatur öffnen, Schülerakte im Blick", async ({ page }) => {
  await loginApi(page, USERS.demoOffice);
  // A Sunday has no lessons: use the Wednesday of last week, the seed always fills it.
  const day = new Date(`${today()}T12:00:00Z`);
  day.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 6) % 7) - 5);
  await page.goto(`/buero?tag=${day.toISOString().slice(0, 10)}`);
  const first = page.locator("button.road-lesson").first();
  await first.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("link", { name: "Schülerakte öffnen" })).toHaveAttribute("href", /\/schueler\/\d+/);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("Büro: Diagramme rechnen wie die API und führen zur Liste des Monats", async ({ page }) => {
  await loginApi(page, USERS.demoOffice);
  const trends = (await (await apiCall(page, "GET", "/dashboard/trends?weeks=12")).json()) as Trends;
  const sum = trends.data.weeks.reduce((s, w) => s + Object.values(w.types).reduce((a, n) => a + n, 0), 0);
  await page.goto("/buero");
  await expect(page.locator(".figure").first()).toHaveText(de.format(sum));
  await page.getByRole("button", { name: "Als Tabelle" }).first().click();
  await expect(page.locator(".vz-table tbody tr")).toHaveCount(12);

  const month = trends.data.exams[0]!;
  const chart = page.getByRole("slider", { name: "Prüfungsergebnisse" });
  await chart.focus();
  await page.keyboard.press("Home");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(`/pruefungen\\?.*monat=${month.month}`));
  const list = (await (await apiCall(page, "GET", `/exams?scope=recent&type=practical&month=${month.month}&per_page=100`)).json()) as { data: { result: string }[] };
  expect(list.data.filter((e) => e.result !== "absent")).toHaveLength(month.practical.passed + month.practical.failed);
});

test("Büro: ein Fehler bleibt in seinem Bereich, der Rest ist weiter bedienbar", async ({ page }) => {
  await loginApi(page, USERS.demoOffice);
  await page.route("**/api/v1/dashboard/trends*", (r) => r.fulfill({ status: 500, contentType: "application/json", body: "{}" }));
  await page.goto("/buero");
  await expect(page.getByRole("button", { name: "Erneut versuchen" })).toBeVisible();
  await expect(page.locator(".road-lane").first()).toBeVisible();
  await page.unroute("**/api/v1/dashboard/trends*");
  await page.getByRole("button", { name: "Erneut versuchen" }).click();
  await expect(page.getByRole("heading", { name: "Fahrstunden pro Woche" })).toBeVisible();
});

test("Fahrlehrer: Woche als Straße, der Tag steht in der Adresse @mobile", async ({ page }) => {
  await loginApi(page, USERS.demoInstructor);
  await page.goto("/fahrlehrer");
  await page.locator("button.road-sign").first().click();
  await expect(page.locator("h1")).toContainText("Montag");
  await page.reload();
  await expect(page.locator("h1")).toContainText("Montag");
});

test("Fahrschüler: Stationen bis zur Prüfung führen zum nächsten Schritt @mobile", async ({ page }) => {
  await loginApi(page, USERS.demoStudent);
  await page.goto("/portal");
  await page.getByRole("button", { name: /^Autobahn \d von 4$/ }).filter({ visible: true }).click();
  await expect(page.getByRole("heading", { name: /^Autobahn/, level: 3 })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});

test("Startseite: Beispiele bedienen und mit einem Klick in die Demo @mobile", async ({ page }) => {
  await page.goto("/");
  const slot = page.getByRole("slider", { name: "Beginn der neuen Fahrstunde" });
  await expect(page.getByText("Kein Auto frei")).toBeVisible();
  await page.getByRole("button", { name: "Nächste freie Zeit" }).click();
  await expect(page.getByText("Freie Fahrt")).toBeVisible();
  await expect(slot).toHaveAttribute("aria-valuetext", /^12:30, Freie Fahrt$/);
  const cancel = page.getByLabel("Absage vor Beginn");
  await cancel.focus();
  for (let i = 0; i < 8; i++) await page.keyboard.press("ArrowRight");
  await expect(page.getByText("Absage 24 Std. vorher: kostenlos.")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);

  await page.getByRole("button", { name: /^Fahrlehrer/ }).first().click();
  await expect(page).toHaveURL(/\/fahrlehrer$/);
});
