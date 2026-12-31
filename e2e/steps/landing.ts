import { expect } from "@playwright/test";
import { Given, When, Then } from "./fixtures";

Given("I am on the landing page", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /Video Conferencing/ }),
  ).toBeVisible();
});

Given(
  "I am on the landing page with the {string} scenario",
  async ({ page }, scenario: string) => {
    await page.goto(`/?fake=${scenario}`);
    await expect(
      page.getByRole("heading", { name: /Video Conferencing/ }),
    ).toBeVisible();
  },
);

Then("I should see a {string} button", async ({ page }, text: string) => {
  await expect(page.getByRole("button", { name: text })).toBeVisible();
});

Then("I should see a meeting PIN input", async ({ page }) => {
  await expect(page.getByPlaceholder(/pin|meeting/i)).toBeVisible();
});

Then("I should see a name input", async ({ page }) => {
  await expect(page.getByLabel(/name/i)).toBeVisible();
});

When("I clear the name input", async ({ page }) => {
  await page.getByLabel(/name/i).clear();
});

When("I click {string}", async ({ page }, text: string) => {
  await page.getByRole("button", { name: text, exact: true }).click();
});

When("I enter the meeting PIN {string}", async ({ page }, pin: string) => {
  await page.getByPlaceholder(/pin/i).fill(pin);
});

Then("I should see a validation error", async ({ page }) => {
  await expect(page.getByRole("alert")).toBeVisible();
});

Then("I should see the error {string}", async ({ page }, text: string) => {
  await expect(page.getByRole("alert").filter({ hasText: text })).toBeVisible();
});

Then("I should not see a {string} button", async ({ page }, text: string) => {
  await expect(page.getByRole("button", { name: text })).toHaveCount(0);
});

Then("I should see the QR scanner", async ({ page }) => {
  await expect(
    page.getByRole("dialog", { name: /scan a meeting qr code/i }),
  ).toBeVisible();
});

Then("I should not see the QR scanner", async ({ page }) => {
  await expect(page.getByTestId("qr-scanner")).toHaveCount(0);
});

// The fake camera (playwright.config.ts) already shows the TV's QR clip; this
// step just names the moment the scanner is expected to pick it up.
When("the camera sees the TV's QR code", async ({ page }) => {
  await expect(page.getByTestId("qr-video")).toBeVisible();
});

const recentPins = (page: import("@playwright/test").Page) =>
  page.getByTestId("recent-meetings").locator(".recent-meetings__pin");

let firstRecentPin = "";

Then(
  "the recent meetings list shows the meeting PIN from the URL I just left",
  async ({ page }) => {
    // The landing page URL is "/" again; the PIN we started lives in the first chip.
    const first = recentPins(page).first();
    await expect(first).toHaveText(/^[a-z0-9]{10}$/);
    firstRecentPin = (await first.textContent()) ?? "";
  },
);

Then(
  "the recent meetings list is ordered {string} then the first meeting",
  async ({ page }, pin: string) => {
    await expect(recentPins(page)).toHaveText([pin, firstRecentPin]);
  },
);

When("I tap the first recent meeting", async ({ page }) => {
  await page
    .getByTestId("recent-meetings")
    .getByRole("button", { name: /^Rejoin / })
    .first()
    .click();
});

When(
  "I remove {string} from recent meetings",
  async ({ page }, pin: string) => {
    await page
      .getByRole("button", { name: `Remove ${pin} from recent meetings` })
      .click();
  },
);

Then("the recent meetings list is not shown", async ({ page }) => {
  await expect(page.getByTestId("recent-meetings")).toHaveCount(0);
});
