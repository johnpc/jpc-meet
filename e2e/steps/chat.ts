import { expect } from "@playwright/test";
import { When, Then } from "./fixtures";

When("I open the chat panel", async ({ page }) => {
  await page.getByRole("button", { name: /^Chat/ }).click();
  await expect(page.getByPlaceholder("Type a message...")).toBeVisible();
});

When("I send the chat message {string}", async ({ page }, text: string) => {
  await page.getByPlaceholder("Type a message...").fill(text);
  await page.getByRole("button", { name: "Send", exact: true }).click();
});

Then("the chat shows {string}", async ({ page }, text: string) => {
  await expect(page.getByText(text, { exact: true })).toBeVisible();
});

When("{string} sends the chat message {string}", async ({ fake }, sender: string, text: string) => {
  await fake.receive("chat-message", {
    senderName: sender,
    message: text,
    messageId: `${sender}-${text}`.replace(/\W+/g, "-"),
    timestamp: 1_700_000_000_000,
  });
});

Then("the chat button shows {int} unread", async ({ page }, count: number) => {
  await expect(page.getByTestId("chat-toggle")).toHaveAttribute("data-count", String(count));
});

When("I close the chat panel", async ({ page }) => {
  await page.getByRole("button", { name: "Close chat" }).click();
});
