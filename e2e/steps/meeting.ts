import { expect } from "@playwright/test";
import { Given, When, Then } from "./fixtures";

const stageTiles = (page: import("@playwright/test").Page) => page.getByTestId("stage-tile");

export const LOCAL_NAME = "Test Pilot";

Given("I start a meeting with the {string} scenario", async ({ page }, scenario: string) => {
  await page.goto(`/?fake=${scenario}`);
  await page.getByLabel(/name/i).fill(LOCAL_NAME);
  await page.getByRole("button", { name: "Start Meeting" }).click();
  await expect(page.getByTestId("meeting-view")).toBeVisible();
  await expect(stageTiles(page).first()).toBeVisible();
});

Given("I open the deep link for meeting {string}", async ({ page }, pin: string) => {
  await page.goto(`/${pin}?fake=pair`);
});

Then("I am in the meeting", async ({ page }) => {
  await expect(page.getByTestId("meeting-view")).toBeVisible();
});

Then("the URL contains the meeting PIN", async ({ page }) => {
  await expect.poll(() => new URL(page.url()).pathname).toMatch(/^\/[a-z0-9]{10}$/);
});

Then("the URL path is {string}", async ({ page }, path: string) => {
  await expect.poll(() => new URL(page.url()).pathname).toBe(path);
});

Then("I see {int} tiles on the stage", async ({ page }, count: number) => {
  await expect(stageTiles(page)).toHaveCount(count);
});

Then("I see a tile named {string}", async ({ page }, name: string) => {
  await expect(stageTiles(page).filter({ has: page.locator(".tile-name", { hasText: name }) })).toBeVisible();
});

Then("I do not see a tile named {string}", async ({ page }, name: string) => {
  await expect(stageTiles(page).filter({ has: page.locator(".tile-name", { hasText: name }) })).toHaveCount(0);
});

Then("the tile named {string} shows an avatar", async ({ page }, name: string) => {
  const tile = stageTiles(page).filter({ has: page.locator(".tile-name", { hasText: name }) });
  await expect(tile.getByTestId("tile-avatar")).toBeVisible();
});

Then("the tile named {string} shows video", async ({ page }, name: string) => {
  const tile = stageTiles(page).filter({ has: page.locator(".tile-name", { hasText: name }) });
  await expect(tile.getByTestId("fake-video")).toBeVisible();
});

When("{string} joins the meeting with video", async ({ fake }, name: string) => {
  await fake.addAttendee(name, true);
});

When("{string} joins the meeting without video", async ({ fake }, name: string) => {
  await fake.addAttendee(name, false);
});

When("{string} leaves the meeting", async ({ fake }, name: string) => {
  await fake.removeAttendee(await fake.attendeeIdByName(name));
});

When("{string} turns their camera off", async ({ fake }, name: string) => {
  await fake.setAttendeeVideo(await fake.attendeeIdByName(name), false);
});

When("I leave the meeting", async ({ page }) => {
  await page.getByRole("button", { name: "Leave" }).click();
});

When("the meeting ends", async ({ fake }) => {
  await fake.endMeeting();
});

When("the connection drops to {string}", async ({ fake }, status: string) => {
  await fake.setConnection(status as "reconnecting" | "failed" | "joined-elsewhere" | "connected");
});

Then("I see the left screen saying {string}", async ({ page }, title: string) => {
  await expect(page.getByTestId("meeting-left")).toBeVisible();
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
});

Then("I see a reconnecting banner", async ({ page }) => {
  await expect(page.getByTestId("reconnecting-banner")).toBeVisible();
});

Then("I do not see a reconnecting banner", async ({ page }) => {
  await expect(page.getByTestId("reconnecting-banner")).toHaveCount(0);
});

When("I open the people panel", async ({ page }) => {
  await page.getByRole("button", { name: /^People/ }).click();
  await expect(page.getByTestId("people-panel")).toBeVisible();
});

Then("the people panel lists {string}", async ({ page }, name: string) => {
  await expect(page.getByTestId("people-panel").getByText(name, { exact: true })).toBeVisible();
});

Then("the people panel shows the meeting PIN from the URL", async ({ page }) => {
  const pin = new URL(page.url()).pathname.slice(1);
  await expect(page.getByTestId("meeting-pin")).toHaveText(pin);
});

Then("the landing page is shown", async ({ page }) => {
  await expect(page.getByRole("button", { name: "Start Meeting" })).toBeVisible();
});
