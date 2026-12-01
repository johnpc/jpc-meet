import { expect } from "@playwright/test";
import { When } from "./fixtures";

When("I click my name on my tile", async ({ page }) => {
  await page.locator("[data-tile-kind='local']").getByRole("button", { name: "Change your name" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
});

When("I click my name in the people panel", async ({ page }) => {
  await page.getByTestId("people-panel").getByRole("button", { name: "Change your name" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
});

When("I enter the display name {string} and save", async ({ page }, name: string) => {
  await page.getByRole("textbox", { name: "Display Name" }).fill(name);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
