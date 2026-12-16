import { expect, test } from "@playwright/test";
import { SEED, expectAccessible, signIn } from "./support";

test.describe("Finding requests", () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page, SEED.staff);
  });

  test("status tabs narrow the list and stay in the URL", async ({ page }) => {
    await page.goto("/app/tickets");
    await page.getByRole("tab", { name: "Resolved" }).click();
    await expect(page).toHaveURL(/tab=RESOLVED/);
    await expect(page.getByRole("tab", { name: "Resolved" })).toHaveAttribute("aria-selected", "true");
    const rows = page.getByTestId("ticket-row");
    await expect(rows.first()).toBeVisible();
    for (const text of await rows.allInnerTexts()) expect(text).toContain("Resolved");

    await page.reload();
    await expect(page.getByRole("tab", { name: "Resolved" })).toHaveAttribute("aria-selected", "true");
  });

  test("search finds a request by its number", async ({ page }) => {
    await page.goto("/app/tickets");
    await page.getByLabel("Search requests").fill(`#${SEED.urgentTicket}`);
    await expect(page.getByTestId("ticket-row")).toHaveCount(1);
    await expect(page.getByTestId("ticket-row")).toContainText("Window won't lock");
    await expect(page).toHaveURL(/q=%23/);
  });

  test("pressing / jumps to search", async ({ page }) => {
    await page.goto("/app/tickets");
    await expect(page.getByTestId("ticket-row").first()).toBeVisible();
    await page.keyboard.press("/");
    await expect(page.getByLabel("Search requests")).toBeFocused();
  });

  test("filters combine and can be cleared", async ({ page }) => {
    await page.goto("/app/tickets");
    await page.getByRole("button", { name: "Filters" }).click();
    await page.getByLabel("Category").selectOption("ELECTRICAL");
    await expect(page).toHaveURL(/category=ELECTRICAL/);
    const rows = page.getByTestId("ticket-row");
    await expect(rows.first()).toBeVisible();
    const titles = await rows.allInnerTexts();
    expect(titles.join("\n")).toContain("Bathroom fan is silent");
    expect(titles.join("\n")).not.toContain("Window won't lock");

    await page.getByRole("button", { name: "Clear filters" }).click();
    await expect(page).not.toHaveURL(/category=/);
    await expect(page.getByTestId("ticket-list")).toContainText("Window won't lock");
  });

  test("a search with no results says so", async ({ page }) => {
    await page.goto("/app/tickets?q=zzzz-nothing-like-this");
    await expect(page.getByRole("heading", { name: "Nothing matches" })).toBeVisible();
  });

  test("board view groups requests by status", async ({ page }) => {
    await page.goto("/app/tickets");
    await page.getByRole("radio", { name: "Board view" }).click();
    await expect(page.getByTestId("column-OPEN")).toBeVisible();
    await expect(page.getByTestId("column-IN_PROGRESS")).toContainText("Window won't lock");
    await expect(page.getByTestId("column-RESOLVED")).toContainText("Shower drains painfully slowly");
    // The choice is remembered.
    await page.reload();
    await expect(page.getByTestId("column-OPEN")).toBeVisible();
    await page.getByRole("radio", { name: "List view" }).click();
    await expect(page.getByTestId("ticket-list")).toBeVisible();
  });

  test("dashboard numbers link into the filtered list", async ({ page }) => {
    await page.goto("/app");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Noor.");
    await expect(page.getByTestId("kpi")).toHaveCount(4);
    await page.getByTestId("kpi").filter({ hasText: "Urgent" }).click();
    await expect(page).toHaveURL(/priority=URGENT/);
    await expect(page.getByTestId("ticket-list")).toContainText("Window won't lock");
  });

  for (const scheme of ["light", "dark"] as const) {
    test(`dashboard and list are accessible (${scheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
      await page.goto("/app");
      await expect(page.getByTestId("kpi").first()).toBeVisible();
      await expectAccessible(page, `dashboard ${scheme}`);
      await page.goto("/app/tickets");
      await expect(page.getByTestId("ticket-row").first()).toBeVisible();
      await expectAccessible(page, `tickets ${scheme}`);
    });
  }
});
