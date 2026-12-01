import { expect } from "@playwright/test";
import { When, Then } from "./fixtures";

When("{string} starts sharing their screen", async ({ fake }, name: string) => {
  await fake.startRemoteShare(await fake.attendeeIdByName(name));
});

When("the remote screen share stops", async ({ fake }) => {
  await fake.stopRemoteShare();
});

When("I click the share button", async ({ page }) => {
  await page.getByTestId("share-button").getByRole("button").first().click();
});

When("screen sharing permission will be denied", async ({ fake }) => {
  await fake.setDenyShare(true);
});

Then("the share button says {string}", async ({ page }, label: string) => {
  await expect(page.getByTestId("share-button").locator(".ch-control-bar-item-label")).toHaveText(label);
});

Then("the presenter banner says {string}", async ({ page }, text: string) => {
  await expect(page.getByTestId("presenter-banner")).toContainText(text);
});

Then("there is no presenter banner", async ({ page }) => {
  await expect(page.getByTestId("presenter-banner")).toHaveCount(0);
});

When("I click {string} in the presenter banner", async ({ page }, label: string) => {
  await page.getByTestId("presenter-banner").getByRole("button", { name: label }).click();
});

Then("the shared screen is in the spotlight", async ({ page }) => {
  const main = page.getByTestId("stage-spotlight").locator(".stage-main");
  await expect(main.locator("[data-tile-kind='content']")).toBeVisible();
  await expect(main.getByTestId("fake-video")).toHaveAttribute("data-kind", "content");
});

Then("I see a share notice saying {string}", async ({ page }, text: string) => {
  await expect(page.getByTestId("share-notice")).toContainText(text);
});

When("I dismiss the share notice", async ({ page }) => {
  await page.getByTestId("share-notice").getByRole("button", { name: "Dismiss" }).click();
});

Then("there is no share notice", async ({ page }) => {
  await expect(page.getByTestId("share-notice")).toHaveCount(0);
});

Then("the shared screen shows a paused overlay", async ({ page }) => {
  await expect(page.getByTestId("tile-paused")).toBeVisible();
});

Then("the spotlight tile is marked pinned", async ({ page }) => {
  await expect(page.getByTestId("stage-spotlight").locator(".stage-main").getByTestId("tile-pinned")).toBeVisible();
});
