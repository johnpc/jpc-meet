#!/usr/bin/env node
/**
 * Real-backend smoke for live captions + AI notes.
 *
 * Two Chromium participants join the same meeting. The host's fake microphone
 * plays a WAV of real speech, the guest turns live captions on, and both must
 * see a transcript; the guest then generates notes with Bedrock.
 *
 * Not part of CI (needs amplify_outputs.json, network, Transcribe + Bedrock).
 *   say -o speech.aiff "..." && afconvert -f WAVE -d LEI16@48000 -c 1 speech.aiff speech.wav
 *   node scripts/real-smoke-notes.mjs <baseUrl> <speech.wav> [outDir]
 */
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { join as joinPath } from "node:path";

const [base = "http://localhost:5173", wav, out = "real-smoke-results/notes"] = process.argv.slice(2);
if (!wav) throw new Error("usage: real-smoke-notes.mjs <baseUrl> <speech.wav> [outDir]");
mkdirSync(out, { recursive: true });

const common = ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--autoplay-policy=no-user-gesture-required"];
const speaker = await chromium.launch({ args: [...common, `--use-file-for-fake-audio-capture=${wav}%noloop`] });
const listener = await chromium.launch({ args: common });

async function join(browser, name, url) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, permissions: ["camera", "microphone"] });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(`${name}: ${e.message}`));
  await page.goto(url);
  if (url.endsWith("/")) {
    // Landing page: pick a name and start. Deep links auto-join.
    await page.getByLabel(/name/i).fill(name);
    await page.getByRole("button", { name: "Start Meeting" }).click();
  }
  await page.getByTestId("meeting-view").waitFor({ timeout: 60_000 });
  return { page, errors };
}

// Guest joins first so captions are on before the host's audio file starts playing.
const guest = await join(listener, "Note Taker", base + "/");
const url = guest.page.url();
console.log("meeting url:", url);
await guest.page.getByRole("button", { name: "Notes", exact: true }).click();
const t0 = performance.now();
await guest.page.getByTestId("captions-switch").click();
await guest.page.getByTestId("transcribing-badge").waitFor({ timeout: 30_000 });
console.log(`captions on after ${Math.round(performance.now() - t0)} ms`);

const host = await join(speaker, "Speaker Harness", url);
await host.page.getByTestId("transcribing-badge").waitFor({ timeout: 30_000 });
await host.page.getByRole("button", { name: "Notes", exact: true }).click();

const t1 = performance.now();
const line = guest.page.getByTestId("transcript-list").locator("li", { hasText: /Friday|screen sharing|release notes/i }).first();
await line.waitFor({ timeout: 90_000 });
console.log(`first matching transcript line ${Math.round(performance.now() - t1)} ms after host joined:`, (await line.textContent())?.trim());
await host.page.getByTestId("transcript-list").locator("li").first().waitFor({ timeout: 30_000 });
await guest.page.waitForTimeout(16_000); // let the 14 s clip finish and the final segments land
await guest.page.screenshot({ path: joinPath(out, "1-guest-transcript.png") });
await host.page.screenshot({ path: joinPath(out, "2-host-captions.png") });
const transcript = await guest.page.getByTestId("transcript-list").innerText();
console.log("transcript lines:", transcript.split("\n").filter(Boolean).length);

const t2 = performance.now();
await guest.page.getByTestId("generate-notes").click();
await Promise.race([
  guest.page.getByTestId("notes-markdown").waitFor({ timeout: 120_000 }),
  guest.page
    .getByTestId("notes-view")
    .getByRole("alert")
    .waitFor({ timeout: 120_000 })
    .then(async () => {
      throw new Error("notes failed: " + (await guest.page.getByTestId("notes-view").getByRole("alert").innerText()));
    }),
]);
console.log(`notes ready ${Math.round(performance.now() - t2)} ms after click`);
await guest.page.screenshot({ path: joinPath(out, "3-guest-notes.png"), fullPage: true });
const notes = await guest.page.getByTestId("notes-markdown").innerText();
console.log("notes preview:\n" + notes.split("\n").slice(0, 14).join("\n"));
for (const h of ["Summary", "Key points", "Decisions", "Action items", "Open questions"]) {
  if (!notes.toLowerCase().includes(h.toLowerCase())) throw new Error(`notes missing section ${h}`);
}

// Notes persist: a third participant opening the panel sees them without regenerating.
const late = await join(listener, "Late Joiner", url);
await late.page.getByRole("button", { name: "Notes", exact: true }).click();
await late.page.getByTestId("notes-markdown").waitFor({ timeout: 30_000 });
console.log("late joiner sees saved notes: yes");
await late.page.screenshot({ path: joinPath(out, "4-late-joiner-notes.png"), fullPage: true });

await guest.page.getByTestId("captions-switch").click();
await host.page.getByTestId("transcribing-badge").waitFor({ state: "detached", timeout: 30_000 });
console.log("captions off propagated to host: yes");
console.log("page errors:", JSON.stringify([...guest.errors, ...host.errors, ...late.errors]));
await speaker.close();
await listener.close();
