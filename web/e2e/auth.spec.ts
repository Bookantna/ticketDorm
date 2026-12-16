import { expect, test } from "@playwright/test";
import { PASSWORD, SEED, expectAccessible, unique } from "./support";

test.describe("Signing in", () => {
  test("wrong password shows a clear error and keeps you on the form", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Username").fill(SEED.resident);
    await page.getByLabel("Password", { exact: true }).fill("not-the-password");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page.getByRole("alert")).toHaveText("That username and password don't match.");
    await expect(page).toHaveURL(/\/login$/);
  });

  test("password visibility can be toggled", async ({ page }) => {
    await page.goto("/login");
    const field = page.getByLabel("Password", { exact: true });
    await field.fill("secret");
    await expect(field).toHaveAttribute("type", "password");
    await page.getByRole("button", { name: "Show password" }).click();
    await expect(field).toHaveAttribute("type", "text");
  });

  test("a resident signs in with the form and lands on their dashboard", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Username").fill(SEED.resident);
    await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page).toHaveURL(/\/app$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Maya.");
    await expect(page.getByText("Here's what's happening in Room 204.")).toBeVisible();
    await expect(page.getByTestId("current-user")).toHaveText("Maya Chen");
  });

  test("demo accounts sign in with one click", async ({ page }) => {
    await page.goto("/login");
    await page.getByTestId("demo-kai").click();
    await expect(page).toHaveURL(/\/app$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Kai.");
    await expect(page.getByRole("heading", { name: "Your queue" })).toBeVisible();
  });

  test("protected pages bounce to sign in and come back afterwards", async ({ page }) => {
    await page.goto(`/app/tickets/${SEED.ticketInMayasRoom}`);
    await expect(page).toHaveURL(/\/login\?next=/);
    await page.getByLabel("Username").fill(SEED.resident);
    await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/app/tickets/${SEED.ticketInMayasRoom}$`));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Shower drains painfully slowly");
  });

  test("signing out ends the session", async ({ page }) => {
    await page.goto("/login");
    await page.getByTestId("demo-maya").click();
    await expect(page).toHaveURL(/\/app$/);
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login$/);
    await page.goto("/app");
    await expect(page).toHaveURL(/\/login\?next=%2Fapp$/);
  });

  test("sign-in page is accessible", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/login");
    await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
    await expectAccessible(page, "login");
  });
});

test.describe("Joining with a room code", () => {
  test("an invalid code is flagged on the code field", async ({ page }) => {
    await page.goto("/join");
    await page.getByLabel("Room code").fill("ZZZZ9999");
    await page.getByLabel("Your name").fill("Nobody");
    await page.getByLabel("Username").fill(unique("nobody"));
    await page.getByLabel("Email").fill(`${unique("n")}@example.com`);
    await page.getByLabel("Password", { exact: true }).fill("longenough1");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByLabel("Room code")).toHaveAttribute("aria-invalid", "true");
    await expect(page).toHaveURL(/\/join$/);
  });

  test("short passwords are rejected with a field message", async ({ page }) => {
    await page.goto("/join");
    await page.getByLabel("Room code").fill(SEED.freeInviteCode);
    await page.getByLabel("Your name").fill("Short Pass");
    await page.getByLabel("Username").fill(unique("short"));
    await page.getByLabel("Email").fill(`${unique("s")}@example.com`);
    await page.getByLabel("Password", { exact: true }).fill("abc");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByText("Passwords need at least 8 characters")).toBeVisible();
  });

  test("a new resident joins, lands in their room and can report straight away", async ({ page }) => {
    const username = unique("ada");
    await page.goto("/join");
    // The code formats itself as you type.
    await page.getByLabel("Room code").pressSequentially("demo0101");
    await expect(page.getByLabel("Room code")).toHaveValue("DEMO-0101");
    await page.getByLabel("Your name").fill("Ada Lovelace");
    await page.getByLabel("Username").fill(username);
    await page.getByLabel("Email").fill(`${username}@example.com`);
    await page.getByLabel("Password", { exact: true }).fill("analytical-engine");
    await page.getByRole("button", { name: "Create account" }).click();

    await expect(page).toHaveURL(/\/app$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Ada.");
    await expect(page.getByText("Here's what's happening in Room 101.")).toBeVisible();
    await expect(page.getByTestId("current-user")).toHaveText("Ada Lovelace");
  });

  test("the code can be prefilled from a shared link", async ({ page }) => {
    await page.goto("/join?code=demo0303");
    await expect(page.getByLabel("Room code")).toHaveValue("DEMO-0303");
  });
});
