import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { loginApi, USERS } from "./helpers";

const pages: { user?: string; paths: string[] }[] = [
  { paths: ["/", "/login", "/anmelden", "/impressum", "/datenschutz"] },
  { user: USERS.demoOwner, paths: ["/buero", "/kennzahlen", "/einstellungen", "/protokoll", "/personal", "/fahrzeuge"] },
  { user: USERS.demoOffice, paths: ["/anmeldungen", "/schueler", "/kalender", "/theorie", "/pruefungen", "/rechnungen", "/zahlungen", "/mahnwesen", "/nachrichten"] },
  { user: USERS.demoInstructor, paths: ["/fahrlehrer", "/fahrlehrer/schueler", "/fahrlehrer/arbeitszeiten"] },
  { user: USERS.demoStudent, paths: ["/portal", "/portal/buchen", "/portal/termine", "/portal/theorie", "/portal/konto", "/portal/unterlagen", "/portal/nachrichten"] },
];

for (const group of pages) {
  for (const path of group.paths) {
    test(`Barrierefreiheit ${path} @mobile`, async ({ page }) => {
      if (group.user) await loginApi(page, group.user);
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      await expect(page.locator("main").first()).toBeVisible();
      await expect(page.locator("[aria-busy=true]")).toHaveCount(0);
      const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).exclude("nextjs-portal").analyze();
      const serious = result.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(", ")}`)).toEqual([]);
    });
  }
}
