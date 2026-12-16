import { expect, test, type Page } from "@playwright/test";
import { SEED, createTicket, expectAccessible, signIn, unique } from "./support";

async function openAs(browser: import("@playwright/test").Browser, username: string): Promise<Page> {
  const context = await browser.newContext();
  const page = await context.newPage();
  await signIn(page, username);
  return page;
}

test.describe("Reporting a problem", () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page, SEED.resident);
  });

  test("the form explains what's missing before anything is sent", async ({ page }) => {
    await page.goto("/app/tickets/new");
    await page.getByRole("button", { name: "Send request" }).click();
    await expect(page.getByText("Pick what kind of problem this is")).toBeVisible();
    await expect(page.getByText("Give it a short title, at least 3 characters")).toBeVisible();
    await expect(page.getByText("Describe what's going on")).toBeVisible();
    await expect(page).toHaveURL(/\/app\/tickets\/new$/);
  });

  test("a resident reports a problem and sees it tracked", async ({ page }) => {
    const title = unique("Mirror fell off the wall ");
    await page.goto("/app");
    await page.getByRole("link", { name: "New request" }).first().click();
    await expect(page).toHaveURL(/\/app\/tickets\/new$/);

    await page.getByRole("radio", { name: "Furniture" }).click();
    await expect(page.getByRole("radio", { name: "Furniture" })).toHaveAttribute("aria-checked", "true");
    await page.getByLabel("Title").fill(title);
    await page.getByLabel("What's going on?").fill("The screws pulled out of the plaster. Glass is fine, it's on the floor.");
    await page.getByRole("radio", { name: /^High/ }).click();
    await expect(page.getByLabel("Room")).toHaveValue(/\d+/);
    await page.getByRole("button", { name: "Send request" }).click();

    await expect(page).toHaveURL(/\/app\/tickets\/\d+$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
    await expect(page.getByTestId("ticket-status")).toHaveText("Open");
    await expect(page.getByTestId("ticket-description")).toContainText("screws pulled out");
    await expect(page.getByText(/Request #\d{4} sent/)).toBeVisible();

    await page.getByRole("link", { name: "Requests", exact: true }).first().click();
    await expect(page.getByTestId("ticket-list")).toContainText(title);
  });

  test("residents can edit their own open request", async ({ page }) => {
    const { ticket } = await createTicket(page);
    await page.goto(`/app/tickets/${ticket.id}`);
    await page.getByRole("button", { name: "Edit" }).click();
    const dialog = page.getByRole("dialog", { name: "Edit request" });
    await dialog.getByLabel("Title").fill("Radiator is stone cold");
    await dialog.getByLabel("Priority").selectOption("URGENT");
    await dialog.getByRole("button", { name: "Save changes" }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Radiator is stone cold");
    await expect(page.getByTestId("timeline")).toContainText("changed priority from normal to urgent");
  });

  test("residents can cancel their own request with a reason", async ({ page }) => {
    const { ticket } = await createTicket(page);
    await page.goto(`/app/tickets/${ticket.id}`);
    await page.getByRole("button", { name: "Cancel request" }).click();
    const dialog = page.getByRole("dialog", { name: "Cancel this request?" });
    await dialog.getByLabel("Reason (optional)").fill("It started working again.");
    await dialog.getByRole("button", { name: "Cancel request" }).click();
    await expect(page.getByTestId("ticket-status")).toHaveText("Cancelled");
    await expect(page.getByTestId("timeline")).toContainText("cancelled the request");
    await expect(page.getByTestId("timeline")).toContainText("It started working again.");
  });

  test("comments post with Ctrl+Enter and appear in the timeline", async ({ page }) => {
    const { ticket } = await createTicket(page);
    await page.goto(`/app/tickets/${ticket.id}`);
    const box = page.getByRole("textbox", { name: "Comment" });
    await box.fill("Best time to come by is after 4pm.");
    await box.press("Control+Enter");
    await expect(page.getByTestId("timeline-comment").last()).toContainText("Best time to come by is after 4pm.");
    await expect(box).toHaveValue("");
  });

  test("ticket page is accessible", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(`/app/tickets/${SEED.ticketInMayasRoom}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expectAccessible(page, "ticket detail");
  });
});

test.describe("Fixing it: resident, technician and office together", () => {
  test("a request goes from reported to resolved and can be reopened", async ({ browser }) => {
    const maya = await openAs(browser, SEED.resident);
    const title = unique("Heater rattles ");
    const { ticket } = await createTicket(maya, { title, priority: "HIGH" });

    // The technician finds it in the unassigned queue and picks it up.
    const kai = await openAs(browser, SEED.tech);
    await kai.goto("/app/tickets?assignee=unassigned");
    await kai.getByLabel("Search requests").fill(title);
    await kai.getByTestId("ticket-row").filter({ hasText: title }).click();
    await expect(kai.getByTestId("assignee")).toHaveText("Nobody yet");
    await kai.getByRole("button", { name: "Pick this up" }).click();
    await expect(kai.getByTestId("assignee")).toContainText("You");
    await kai.getByRole("button", { name: "Start work" }).click();
    await expect(kai.getByTestId("ticket-status")).toHaveText("In progress");

    // Resolving asks for a note, which the reporter gets to read.
    await kai.getByRole("button", { name: "Mark resolved" }).click();
    const dialog = kai.getByRole("dialog", { name: "Mark this as resolved?" });
    await dialog.getByLabel("What was done? (optional)").fill("Tightened the loose bracket behind the heater.");
    await dialog.getByRole("button", { name: "Mark resolved" }).click();
    await expect(kai.getByTestId("ticket-status")).toHaveText("Resolved");

    // The resident sees the outcome and the note.
    await maya.goto(`/app/tickets/${ticket.id}`);
    await expect(maya.getByTestId("ticket-status")).toHaveText("Resolved");
    await expect(maya.getByTestId("assignee")).toContainText("Kai Ramos");
    const timeline = maya.getByTestId("timeline");
    await expect(timeline).toContainText("Kai Ramos picked this up");
    await expect(timeline).toContainText("Kai Ramos started work");
    await expect(timeline).toContainText("Kai Ramos marked this resolved");
    await expect(timeline).toContainText("Tightened the loose bracket behind the heater.");

    // Not actually fixed: the resident reopens it.
    await maya.getByRole("button", { name: "Reopen" }).click();
    await expect(maya.getByTestId("ticket-status")).toHaveText("Open");
    await expect(maya.getByTestId("timeline")).toContainText("Maya Chen reopened this");
  });

  test("the dorm office assigns work to a specific technician", async ({ browser }) => {
    const maya = await openAs(browser, SEED.resident);
    const { ticket } = await createTicket(maya);

    const noor = await openAs(browser, SEED.staff);
    await noor.goto(`/app/tickets/${ticket.id}`);
    await noor.getByTestId("assignee-select").selectOption({ label: "Somchai Wong" });
    await expect(noor.getByText("Assigned to Somchai Wong")).toBeVisible();
    await expect(noor.getByTestId("timeline")).toContainText("Noor Haddad assigned Somchai Wong");

    await maya.goto(`/app/tickets/${ticket.id}`);
    await expect(maya.getByTestId("assignee")).toContainText("Somchai Wong");
  });

  test("technicians can't act on work assigned to someone else", async ({ page }) => {
    await signIn(page, SEED.tech);
    await page.goto(`/app/tickets/${SEED.urgentTicket}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Window won't lock");
    await expect(page.getByTestId("ticket-actions")).toHaveCount(0);
    await expect(page.getByRole("textbox", { name: "Comment" })).toBeVisible();
  });

  test("the dorm office can delete a request", async ({ browser }) => {
    const maya = await openAs(browser, SEED.resident);
    const title = unique("Duplicate report ");
    const { ticket } = await createTicket(maya, { title });

    const noor = await openAs(browser, SEED.staff);
    await noor.goto(`/app/tickets/${ticket.id}`);
    await noor.getByRole("button", { name: "Delete request" }).click();
    await noor.getByRole("dialog", { name: "Delete this request?" }).getByRole("button", { name: "Delete for good" }).click();
    await expect(noor).toHaveURL(/\/app\/tickets$/);

    await maya.goto(`/app/tickets/${ticket.id}`);
    await expect(maya.getByTestId("ticket-not-found")).toBeVisible();
  });
});

test.describe("Privacy between rooms", () => {
  test("residents can't open requests from other rooms", async ({ page }) => {
    await signIn(page, SEED.otherResident);
    await page.goto(`/app/tickets/${SEED.ticketInMayasRoom}`);
    await expect(page.getByTestId("ticket-not-found")).toBeVisible();
    await expect(page.getByText("We couldn't find that request")).toBeVisible();
  });

  test("residents only see their own room in the list", async ({ page }) => {
    await signIn(page, SEED.otherResident);
    await page.goto("/app/tickets");
    const rows = page.getByTestId("ticket-row");
    await expect(rows.first()).toBeVisible();
    for (const text of await rows.allInnerTexts()) expect(text).toContain("Room 303");
  });

  test("residents don't get crew-only pages", async ({ page }) => {
    await signIn(page, SEED.resident);
    await page.goto("/app");
    await expect(page.getByRole("navigation", { name: "App" }).getByRole("link", { name: "Team" })).toHaveCount(0);
    await page.goto("/app/team");
    await expect(page).toHaveURL(/\/app$/);
  });
});
