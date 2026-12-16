import { expect, test } from "@playwright/test";
import { SEED, expectAccessible, signIn } from "./support";

test.describe("On a phone", () => {
  test("landing page reads well and offers sign in", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    // No horizontal scrolling.
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    await expect(page.getByRole("banner").getByRole("link", { name: "Sign in" })).toBeVisible();
  });

  test("the menu opens, navigates and closes", async ({ page }) => {
    await signIn(page, SEED.resident);
    await page.goto("/app");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Maya.");

    await page.getByTestId("mobile-menu").click();
    const menu = page.getByRole("dialog", { name: "Menu" });
    await expect(menu).toBeVisible();
    await menu.getByRole("link", { name: "Requests" }).click();
    await expect(page).toHaveURL(/\/app\/tickets$/);
    await expect(menu).toBeHidden();
    await expect(page.getByTestId("ticket-row").first()).toBeVisible();

    await page.getByTestId("mobile-menu").click();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog", { name: "Menu" })).toBeHidden();
  });

  test("reporting works from the header shortcut", async ({ page }) => {
    await signIn(page, SEED.resident);
    await page.goto("/app");
    await page.getByRole("banner").getByRole("link", { name: "New request" }).click();
    await expect(page.getByRole("heading", { name: "What needs fixing?" })).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test("app screens are accessible on small screens", async ({ page }) => {
    await signIn(page, SEED.tech);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/app");
    await expect(page.getByTestId("kpi").first()).toBeVisible();
    await expectAccessible(page, "mobile dashboard");
  });
});
