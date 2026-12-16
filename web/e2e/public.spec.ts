import { expect, test } from "@playwright/test";
import { expectAccessible, trackErrors } from "./support";

test.describe("Landing page", () => {
  test("pitches the product and routes both calls to action", async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto("/");
    await expect(page).toHaveTitle(/TicketDorm/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Broken stuff, fixed before it's a whole thing.");
    await expect(page.getByRole("img", { name: /example request/i })).toContainText("Shower runs cold after 30 seconds");
    await expect(page.getByRole("region", { name: "Things you can report" })).toContainText("Wi-Fi & network");

    await page.getByRole("main").getByRole("link", { name: "Join your room" }).first().click();
    await expect(page).toHaveURL(/\/join$/);
    await expect(page.getByRole("heading", { name: "Join your room" })).toBeVisible();

    await page.goto("/");
    await page.getByRole("main").getByRole("link", { name: "Sign in" }).first().click();
    await expect(page).toHaveURL(/\/login$/);
    expect(errors).toEqual([]);
  });

  test("in-page navigation jumps to sections", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "For maintenance crews" }).click();
    await expect(page).toHaveURL(/#crew$/);
    await expect(page.getByRole("heading", { name: "Built for the people holding the wrench." })).toBeInViewport();
  });

  test("theme toggle switches and persists across reloads", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    const html = page.locator("html");
    await expect(html).toHaveAttribute("data-theme", "light");
    await page.getByTestId("theme-toggle").click();
    await expect(html).toHaveAttribute("data-theme", "dark");
    await page.reload();
    await expect(html).toHaveAttribute("data-theme", "dark");
    await page.getByTestId("theme-toggle").click();
    await expect(html).toHaveAttribute("data-theme", "light");
  });

  test("follows the system color scheme by default", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  });

  for (const scheme of ["light", "dark"] as const) {
    test(`has no serious accessibility issues (${scheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
      await page.goto("/");
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expectAccessible(page, `landing ${scheme}`);
    });
  }
});

test.describe("Not found", () => {
  test("unknown pages show a friendly 404 with a way back", async ({ page }) => {
    await page.goto("/definitely/not/here");
    await expect(page.getByRole("heading", { name: "This room doesn't exist." })).toBeVisible();
    await page.getByRole("link", { name: "Back home" }).click();
    await expect(page).toHaveURL(/\/$/);
  });
});
