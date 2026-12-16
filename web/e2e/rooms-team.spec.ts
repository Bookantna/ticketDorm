import { expect, test } from "@playwright/test";
import { PASSWORD, SEED, expectAccessible, signIn, unique } from "./support";

test.describe("Rooms", () => {
  test("residents see their room and its shareable code", async ({ page }) => {
    await signIn(page, SEED.resident);
    await page.goto("/app/rooms");
    await expect(page.getByRole("heading", { name: "Your room" })).toBeVisible();
    const card = page.getByTestId("room-card");
    await expect(card).toContainText("204");
    await expect(card.getByTestId("invite-code")).toHaveText("DEMO-0204");
    await expect(card).toContainText("2 residents");
  });

  test("a wrong room code is rejected inline", async ({ page }) => {
    await signIn(page, SEED.resident);
    await page.goto("/app/rooms");
    await page.getByLabel("Room code").fill("QQQQ2222");
    await page.getByRole("button", { name: "Join room" }).click();
    await expect(page.getByLabel("Room code")).toHaveAttribute("aria-invalid", "true");
  });

  test("the office adds a room, a resident joins it, and rotating the code locks out the old one", async ({ page, browser }) => {
    await signIn(page, SEED.staff);
    await page.goto("/app/rooms");
    const number = String(500 + Math.floor(Math.random() * 400)) + unique("").slice(-2).toUpperCase();

    await page.getByRole("button", { name: "Add room" }).click();
    const add = page.getByRole("dialog", { name: "Add a room" });
    await add.getByLabel("Room number").fill(number);
    await add.getByLabel("Floor (optional)").fill("Fifth floor");
    await add.getByRole("button", { name: "Add room" }).click();

    const roomDialog = page.getByRole("dialog", { name: `Room ${number}` });
    await expect(roomDialog).toBeVisible();
    await expect(roomDialog).toContainText("Nobody has joined yet.");
    const code = (await roomDialog.getByTestId("invite-code").innerText()).trim();
    expect(code).toMatch(/^[A-Z0-9]{4}-[A-Z0-9]{4}$/);

    // A brand-new resident signs up with that code.
    const visitor = await (await browser.newContext()).newPage();
    const username = unique("grace");
    await visitor.goto(`/join?code=${code}`);
    await visitor.getByLabel("Your name").fill("Grace Hopper");
    await visitor.getByLabel("Username").fill(username);
    await visitor.getByLabel("Email").fill(`${username}@example.com`);
    await visitor.getByLabel("Password", { exact: true }).fill(PASSWORD + "-cobol");
    await visitor.getByRole("button", { name: "Create account" }).click();
    await expect(visitor.getByText(`Here's what's happening in Room ${number}.`)).toBeVisible();

    // Back in the office: the resident shows up, then the code is rotated.
    await roomDialog.getByRole("button", { name: "Close" }).click();
    await page.getByTestId("room-tile").filter({ hasText: number }).click();
    await expect(page.getByTestId("room-members")).toContainText("Grace Hopper");
    await page.getByRole("button", { name: "New code" }).click();
    await expect(page.getByText("New code issued")).toBeVisible();
    await expect(page.getByRole("dialog").getByTestId("invite-code")).not.toHaveText(code);

    // The old code no longer works for anyone else.
    const late = await (await browser.newContext()).newPage();
    await late.goto(`/join?code=${code}`);
    await late.getByLabel("Your name").fill("Too Late");
    await late.getByLabel("Username").fill(unique("late"));
    await late.getByLabel("Email").fill(`${unique("late")}@example.com`);
    await late.getByLabel("Password", { exact: true }).fill("longenough1");
    await late.getByRole("button", { name: "Create account" }).click();
    await expect(late.getByLabel("Room code")).toHaveAttribute("aria-invalid", "true");
  });

  test("rooms page is accessible for crew", async ({ page }) => {
    await signIn(page, SEED.staff);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/app/rooms");
    await expect(page.getByTestId("room-tile").first()).toBeVisible();
    await expectAccessible(page, "rooms");
  });
});

test.describe("Team", () => {
  test("the office adds a technician who can then sign in", async ({ page, browser }) => {
    await signIn(page, SEED.staff);
    await page.goto("/app/team");
    await expect(page.getByRole("heading", { name: /Technicians/ })).toBeVisible();

    const username = unique("tech");
    const name = `Rosa ${username}`;
    await page.getByRole("button", { name: "Add teammate" }).click();
    const dialog = page.getByRole("dialog", { name: "Add a teammate" });
    await dialog.getByLabel("Full name").fill(name);
    await dialog.getByLabel("Username").fill(username);
    await dialog.getByLabel("Email").fill(`${username}@example.com`);
    await dialog.getByLabel("Starting password").fill("toolbox-2026");
    await dialog.getByRole("button", { name: "Add teammate" }).click();
    await expect(page.getByText(`${name} added as technician`)).toBeVisible();
    await expect(page.getByTestId("person").filter({ hasText: name })).toBeVisible();

    const rosa = await (await browser.newContext()).newPage();
    await rosa.goto("/login");
    await rosa.getByLabel("Username").fill(username);
    await rosa.getByLabel("Password", { exact: true }).fill("toolbox-2026");
    await rosa.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(rosa.getByRole("heading", { name: "Up for grabs" })).toBeVisible();
  });

  test("technicians can see the team but not add to it", async ({ page }) => {
    await signIn(page, SEED.tech);
    await page.goto("/app/team");
    await expect(page.getByTestId("person").filter({ hasText: "Kai Ramos" })).toContainText("You");
    await expect(page.getByRole("button", { name: "Add teammate" })).toHaveCount(0);
  });
});

test.describe("Settings", () => {
  test("a new user updates their name and changes their password", async ({ page, browser }) => {
    // Use a fresh account so other tests keep their seeded names and passwords.
    const username = unique("sam");
    await page.goto(`/join?code=${SEED.freeInviteCode}`);
    await page.getByLabel("Your name").fill("Sam Example");
    await page.getByLabel("Username").fill(username);
    await page.getByLabel("Email").fill(`${username}@example.com`);
    await page.getByLabel("Password", { exact: true }).fill("first-password");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(/\/app$/);

    await page.getByRole("link", { name: "Settings" }).click();
    await page.getByLabel("Display name").fill("Samira Example");
    await page.getByRole("button", { name: "Save profile" }).click();
    await expect(page.getByText("Profile saved")).toBeVisible();
    await expect(page.getByTestId("current-user")).toHaveText("Samira Example");

    await page.getByLabel("Current password").fill("wrong-password");
    await page.getByLabel("New password").fill("second-password");
    await page.getByRole("button", { name: "Change password" }).click();
    await expect(page.getByLabel("Current password")).toHaveAttribute("aria-invalid", "true");

    await page.getByLabel("Current password").fill("first-password");
    await page.getByRole("button", { name: "Change password" }).click();
    await expect(page.getByText("Password changed")).toBeVisible();

    const again = await (await browser.newContext()).newPage();
    await again.goto("/login");
    await again.getByLabel("Username").fill(username);
    await again.getByLabel("Password", { exact: true }).fill("second-password");
    await again.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(again.getByTestId("current-user")).toHaveText("Samira Example");
  });

  test("the theme picker applies immediately", async ({ page }) => {
    await signIn(page, SEED.resident);
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/app/settings");
    await page.getByRole("radio", { name: "Dark" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.getByRole("radio", { name: "System" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  });
});
