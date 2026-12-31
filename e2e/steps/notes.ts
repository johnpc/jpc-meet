import { expect } from "@playwright/test";
import { When, Then } from "./fixtures";

const LOCAL_ID = "attendee-local";

When("I open the notes panel", async ({ page }) => {
  await page.getByRole("button", { name: "Notes", exact: true }).click();
  await expect(page.getByTestId("notes-panel")).toBeVisible();
});

Then("the transcript is empty", async ({ page }) => {
  await expect(page.getByTestId("transcript-empty")).toBeVisible();
});

When("I turn live captions on", async ({ page }) => {
  const sw = page.getByTestId("captions-switch");
  await expect(sw).toHaveAttribute("aria-checked", "false");
  await sw.click();
});

When("I turn live captions off", async ({ page }) => {
  const sw = page.getByTestId("captions-switch");
  await expect(sw).toHaveAttribute("aria-checked", "true");
  await sw.click();
  await expect(sw).toHaveAttribute("aria-checked", "false");
});

When("another participant turns live transcription on", async ({ page }) => {
  // The status event only reaches the UI once we are in the meeting (the provider mounts with it).
  await expect(page.getByTestId("meeting-view")).toBeVisible();
  await page.evaluate(() => window.__jpcMeetFake!.setTranscribing(true));
});

Then("everyone sees the live transcription badge", async ({ page }) => {
  await expect(page.getByTestId("transcribing-badge")).toBeVisible();
});

Then("there is no live transcription badge", async ({ page }) => {
  await expect(page.getByTestId("transcribing-badge")).toHaveCount(0);
});

Then("the captions bar is listening", async ({ page }) => {
  await expect(page.getByTestId("captions-bar")).toContainText("Listening");
});

When(
  "{string} says {string}",
  async ({ page, fake }, name: string, text: string) => {
    const id = await fake.attendeeIdByName(name);
    await page.evaluate(([i, t]) => window.__jpcMeetFake!.speak(i, t), [
      id,
      text,
    ] as const);
  },
);

When("I say {string}", async ({ page }, text: string) => {
  await page.evaluate(([i, t]) => window.__jpcMeetFake!.speak(i, t), [
    LOCAL_ID,
    text,
  ] as const);
});

Then("the captions show {string}", async ({ page }, text: string) => {
  await expect(page.getByTestId("captions-bar")).toContainText(text);
});

Then(
  "the transcript lists {string} saying {string}",
  async ({ page }, speaker: string, text: string) => {
    const line = page
      .getByTestId("transcript-list")
      .locator("li", { hasText: text });
    await expect(line).toBeVisible();
    await expect(line.locator(".transcript-speaker")).toHaveText(speaker);
  },
);

Then("the generate notes button is disabled", async ({ page }) => {
  await expect(page.getByTestId("generate-notes")).toBeDisabled();
});

When("I generate notes", async ({ page }) => {
  await page.getByTestId("generate-notes").click();
  await expect(page.getByTestId("notes-markdown")).toBeVisible();
});

Then("the notes contain {string}", async ({ page }, text: string) => {
  await expect(page.getByTestId("notes-markdown")).toContainText(text);
});

Then("the notes offer Copy and Download", async ({ page }) => {
  await expect(page.getByRole("button", { name: "Copy" })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Download .md" }),
  ).toBeVisible();
});

Then("the captions error says {string}", async ({ page }, text: string) => {
  await expect(
    page.getByTestId("notes-panel").getByRole("alert"),
  ).toContainText(text);
});

Then("the captions bar is hidden", async ({ page }) => {
  await expect(page.getByTestId("transcribing-badge")).toBeVisible();
  await expect(page.getByTestId("captions-bar")).toHaveCount(0);
});

When("I show captions", async ({ page }) => {
  const button = page.getByTestId("captions-visibility");
  await expect(button).toHaveText("Show captions");
  await button.click();
  await expect(button).toHaveText("Hide captions");
});

When("I hide captions", async ({ page }) => {
  const button = page.getByTestId("captions-visibility");
  await expect(button).toHaveText("Hide captions");
  await button.click();
  await expect(button).toHaveText("Show captions");
});
