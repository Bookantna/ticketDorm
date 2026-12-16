import { expect, type Page, type APIRequestContext, type BrowserContext } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

export const PASSWORD = "dorm1234";

/** Seeded demo data (see DemoData.java). */
export const SEED = {
  resident: "maya", // Room 204
  roommate: "leo", // Room 204
  otherResident: "priya", // Room 303
  tech: "kai",
  otherTech: "somchai",
  staff: "noor",
  ticketInMayasRoom: 1, // "Shower drains painfully slowly", resolved, Room 204
  ticketInPriyasRoom: 10, // "Dripping kitchen tap", open, Room 303
  urgentTicket: 7, // "Window won't lock", in progress, Room 204
  freeInviteCode: "DEMO0101", // Room 101 has no residents
};

let counter = 0;
export function unique(prefix: string): string {
  counter += 1;
  return `${prefix}${Date.now().toString(36)}${counter}${Math.floor(Math.random() * 1000)}`;
}

async function xsrf(request: APIRequestContext, context: BrowserContext): Promise<string> {
  await request.get("/api/csrf");
  const token = (await context.cookies()).find((c) => c.name === "XSRF-TOKEN")?.value;
  expect(token, "XSRF cookie").toBeTruthy();
  return decodeURIComponent(token!);
}

/** Signs in through the API (fast path for tests that aren't about signing in). The cookie lands in the page's context. */
export async function signIn(page: Page, username: string) {
  const token = await xsrf(page.request, page.context());
  const res = await page.request.post("/api/auth/login", {
    data: { username, password: PASSWORD },
    headers: { "X-XSRF-TOKEN": token },
  });
  expect(res.ok(), `login as ${username}`).toBeTruthy();
}

/** Calls a write endpoint as the page's current user. */
export async function apiWrite<T>(page: Page, method: "POST" | "PATCH" | "DELETE", url: string, data?: unknown): Promise<T> {
  const token = await xsrf(page.request, page.context());
  const res = await page.request.fetch(url, { method, data, headers: { "X-XSRF-TOKEN": token } });
  expect(res.ok(), `${method} ${url} -> ${res.status()} ${await res.text()}`).toBeTruthy();
  return (res.status() === 204 ? undefined : await res.json()) as T;
}

export interface CreatedTicket {
  ticket: { id: number; title: string; status: string };
}

/** Creates a ticket through the API in the signed-in user's first room. */
export async function createTicket(page: Page, overrides: Partial<{ title: string; priority: string; category: string; roomId: number }> = {}) {
  const me = await (await page.request.get("/api/auth/me")).json();
  return apiWrite<CreatedTicket>(page, "POST", "/api/tickets", {
    title: overrides.title ?? unique("Leaky radiator "),
    description: "Created by the end-to-end suite.",
    category: overrides.category ?? "HEATING_COOLING",
    priority: overrides.priority ?? "NORMAL",
    roomId: overrides.roomId ?? me.rooms[0].id,
  });
}

/** Fails on serious or critical accessibility violations, with a readable summary. */
export async function expectAccessible(page: Page, label: string) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  const summary = serious.map((v) => `${v.id}: ${v.help}\n    ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join("\n    ")}`);
  expect(summary, `${label} accessibility violations`).toEqual([]);
}

/** Collects uncaught page errors so a test can assert the UI didn't crash. */
export function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}
