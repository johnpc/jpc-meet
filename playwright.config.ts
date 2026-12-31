import { defineConfig, devices } from "@playwright/test";
import { defineBddConfig } from "playwright-bdd";
import { ensureQrCameraClip } from "./e2e/fixtures/qr-camera";

/**
 * End-to-end tests run against the deterministic in-browser fake backend
 * (VITE_FAKE_BACKEND=1), so they need no AWS account and no network.
 *
 * There is no such thing as a flaky test: retries are 0 everywhere. A test
 * that fails intermittently is a bug in the test or the app — fix it.
 *
 * E2E_VIDEO=1 records a video + screenshot for every test (used for the
 * Mac-mini UX review); CI keeps artifacts only on failure.
 */
const features = "e2e/features/**/*.feature";
const steps = "e2e/steps/**/*.ts";
const desktopDir = defineBddConfig({
  features,
  steps,
  outputDir: ".features-gen/desktop",
  tags: "not @touch-only",
});
const touchDir = defineBddConfig({
  features,
  steps,
  outputDir: ".features-gen/touch",
  tags: "not @desktop-only",
});

// Phones and tablets get a fake rear camera that shows a TV invite QR code,
// so "scan to join" is exercised end to end (camera → decode → join).
const fakeCamera = {
  permissions: ["camera"],
  launchOptions: {
    args: [
      "--use-fake-ui-for-media-stream",
      "--use-fake-device-for-media-stream",
      `--use-file-for-fake-video-capture=${ensureQrCameraClip()}`,
    ],
  },
};

const port = Number(process.env.E2E_PORT ?? 5174);
const record = process.env.E2E_VIDEO === "1";

export default defineConfig({
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: [["list"], ["html", { open: "never" }]],
  timeout: 30_000,
  expect: { timeout: 10_000 },
  outputDir: "test-results",
  use: {
    baseURL: `http://localhost:${port}`,
    trace: record ? "on" : "retain-on-failure",
    video: record ? "on" : "retain-on-failure",
    screenshot: record ? "on" : "only-on-failure",
    actionTimeout: 10_000,
  },
  projects: [
    {
      name: "desktop",
      testDir: desktopDir,
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1440, height: 900 },
      },
    },
    {
      name: "tablet",
      testDir: touchDir,
      use: {
        ...devices["iPad (gen 7)"],
        browserName: "chromium",
        ...fakeCamera,
      },
    },
    {
      name: "phone",
      testDir: touchDir,
      use: { ...devices["Pixel 7"], browserName: "chromium", ...fakeCamera },
    },
  ],
  webServer: {
    command: `npx vite --port ${port} --strictPort`,
    url: `http://localhost:${port}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: { VITE_FAKE_BACKEND: "1" },
  },
});
