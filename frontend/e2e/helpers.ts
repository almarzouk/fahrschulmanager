import { expect, type Page } from "@playwright/test";

export const DEMO_PASSWORD = "Demo-Fahrschule-2026";
export const PASSWORD = process.env.E2E_PASSWORD ?? "";

export const USERS = {
  owner: "inhaber@gruenpfeil.example",
  office: "buero@gruenpfeil.example",
  instructor: "fahrlehrer@gruenpfeil.example",
  student: "schueler@gruenpfeil.example",
  otherOwner: "inhaber@elbblick.example",
  demoOwner: "demo-inhaber@gruenpfeil.example",
  demoOffice: "demo-buero@gruenpfeil.example",
  demoInstructor: "demo-fahrlehrer@gruenpfeil.example",
  demoStudent: "demo-schueler@gruenpfeil.example",
} as const;

export const passwordFor = (email: string) => (email.startsWith("demo-") ? DEMO_PASSWORD : PASSWORD);

export function origin() {
  return new URL(process.env.BASE_URL ?? "http://localhost:3850").origin;
}

/** Login through the form. */
export async function loginUi(page: Page, email: string, password = passwordFor(email)) {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByLabel("E-Mail", { exact: true }).fill(email);
  await page.getByLabel("Passwort", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Anmelden", exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

/** Calls the API the way the SPA does: Sanctum CSRF cookie plus X-XSRF-TOKEN header. */
export async function apiCall(page: Page, method: "GET" | "POST" | "PATCH" | "DELETE", path: string, data?: unknown, headers: Record<string, string> = {}) {
  await page.request.get("/sanctum/csrf-cookie", { headers: { origin: origin(), referer: origin() + "/" } });
  const token = (await page.context().cookies()).find((c) => c.name === "XSRF-TOKEN")?.value ?? "";
  return page.request.fetch(`/api/v1${path}`, {
    method,
    data,
    headers: { accept: "application/json", origin: origin(), referer: origin() + "/", "x-xsrf-token": decodeURIComponent(token), ...headers },
  });
}

/** Fast login over the API (session cookie lands in the browser context). */
export async function loginApi(page: Page, email: string) {
  await page.context().clearCookies();
  const res = await apiCall(page, "POST", "/auth/login", { email, password: passwordFor(email) });
  expect(res.status(), `login ${email}`).toBe(200);
}
