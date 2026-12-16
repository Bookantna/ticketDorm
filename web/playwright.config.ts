import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests run against the real, packaged application: the Spring Boot jar serving the built SPA,
 * with a fresh in-memory database seeded with demo data on every run.
 *
 *   ./mvnw package            (builds target/ticketdorm.jar, frontend included)
 *   cd web && npm run e2e
 *
 * Set E2E_BASE_URL to point the suite at an already running instance instead.
 */
const PORT = Number(process.env.E2E_PORT ?? 8095);
const external = process.env.E2E_BASE_URL;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : 4,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : [["list"]],
  timeout: 30_000,
  expect: { timeout: 7_000 },
  use: {
    baseURL: external ?? `http://localhost:${PORT}`,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    locale: "en-US",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1360, height: 900 } }, testIgnore: /mobile\.spec/ },
    { name: "mobile", use: { ...devices["Pixel 7"] }, testMatch: /mobile\.spec/ },
  ],
  webServer: external
    ? undefined
    : {
        command: `java -jar ../target/ticketdorm.jar --server.port=${PORT} --app.login.max-failures=1000`,
        url: `http://localhost:${PORT}/actuator/health`,
        timeout: 120_000,
        reuseExistingServer: false,
        stdout: "ignore",
        stderr: "pipe",
      },
});
