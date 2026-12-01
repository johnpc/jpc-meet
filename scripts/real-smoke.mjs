#!/usr/bin/env node
/**
 * Real-backend smoke test: two Chromium participants join the SAME meeting on
 * the real Chime/Amplify backend, one shares its screen, the other must see it.
 *
 * Not part of CI (needs amplify_outputs.json + network). Run manually:
 *   npm run dev            # in another shell, real backend
 *   node scripts/real-smoke.mjs [baseUrl] [outDir]
 *
 * Chromium flags give both tabs a synthetic camera/mic and auto-pick the
 * screen-capture source, so no human has to click a picker.
 */
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

const base = process.argv[2] ?? "http://localhost:5173";
const out = process.argv[3] ?? "real-smoke-results";
mkdirSync(out, { recursive: true });

const now = () => performance.now();
const mark = {};
const flags = [
  "--use-fake-ui-for-media-stream",
  "--use-fake-device-for-media-stream",
  "--auto-select-desktop-capture-source=Entire screen",
  "--autoplay-policy=no-user-gesture-required",
];
const browser = await chromium.launch({ headless: process.env.HEADLESS !== "0", args: flags });

async function participant(name) {
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    permissions: ["camera", "microphone"],
    recordVideo: { dir: out, size: { width: 1280, height: 800 } },
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(`${name}: ${e.message}`));
  return { name, ctx, page, errors };
}

const a = await participant("host");
const b = await participant("guest");

// Host starts a meeting.
await a.page.goto(base + "/");
await a.page.getByLabel(/name/i).fill("Host Harness");
mark.hostStart = now();
await a.page.getByRole("button", { name: "Start Meeting" }).click();
await a.page.getByTestId("meeting-view").waitFor({ timeout: 60_000 });
mark.hostJoined = now();
const url = a.page.url();
console.log("meeting url:", url, `host joined in ${Math.round(mark.hostJoined - mark.hostStart)} ms`);
await a.page.screenshot({ path: join(out, "01-host-alone.png") });

// Guest joins via deep link.
await b.page.goto(url);
mark.guestStart = now();
await b.page.getByTestId("meeting-view").waitFor({ timeout: 60_000 });
mark.guestJoined = now();
await a.page.locator(".tile-name", { hasText: /Playful|Curious|Sneaky|Graceful|Majestic|Fierce|Wise|Gentle|Daring|Loyal/ }).first().waitFor({ timeout: 30_000 });
mark.hostSeesGuest = now();
console.log(`guest joined in ${Math.round(mark.guestJoined - mark.guestStart)} ms; host saw guest ${Math.round(mark.hostSeesGuest - mark.guestJoined)} ms later`);
await a.page.screenshot({ path: join(out, "02-host-two-tiles.png") });
await b.page.screenshot({ path: join(out, "03-guest-two-tiles.png") });

// Host shares screen; guest must see content in spotlight with live frames.
mark.shareClick = now();
await a.page.getByTestId("share-button").getByRole("button").first().click();
await a.page.getByTestId("presenter-banner").filter({ hasText: "You're presenting" }).waitFor({ timeout: 30_000 });
mark.hostSharing = now();
await b.page.getByTestId("presenter-banner").filter({ hasText: "Host Harness is presenting" }).waitFor({ timeout: 30_000 });
await a.page.locator("[data-tile-kind='content'] .tile-name", { hasText: "Your screen" }).waitFor({ timeout: 10_000 });
await b.page.locator("[data-tile-kind='content'] .tile-name", { hasText: "Host Harness's screen" }).waitFor({ timeout: 10_000 });
mark.guestBanner = now();
const guestVideo = b.page.locator("[data-tile-kind='content'] video");
await guestVideo.waitFor({ timeout: 30_000 });
await b.page.waitForFunction(() => {
  const v = document.querySelector("[data-tile-kind='content'] video");
  return v && v.videoWidth > 0 && v.readyState >= 2;
}, null, { timeout: 30_000 });
mark.guestFrames = now();
const dims = await guestVideo.evaluate((v) => ({ w: v.videoWidth, h: v.videoHeight }));
console.log(
  `share: host sharing ${Math.round(mark.hostSharing - mark.shareClick)} ms after click; ` +
    `guest banner +${Math.round(mark.guestBanner - mark.hostSharing)} ms; ` +
    `guest first frames +${Math.round(mark.guestFrames - mark.hostSharing)} ms; ${dims.w}x${dims.h}`,
);
await a.page.screenshot({ path: join(out, "04-host-presenting.png") });
await b.page.screenshot({ path: join(out, "05-guest-sees-share.png") });

// Guest pins the host's camera; share keeps running.
await b.page.getByTestId("stage-filmstrip").getByTestId("stage-tile").first().dblclick();
await b.page.waitForTimeout(500);
await b.page.screenshot({ path: join(out, "06-guest-pinned-over-share.png") });

// Host stops sharing; guest returns to grid.
await a.page.getByTestId("presenter-banner").getByRole("button", { name: "Stop sharing" }).click();
await b.page.getByTestId("presenter-banner").waitFor({ state: "detached", timeout: 30_000 });
await b.page.screenshot({ path: join(out, "07-guest-after-share.png") });

// Host leaves; guest sees host gone.
await a.page.getByRole("button", { name: "Leave" }).click();
await a.page.getByTestId("meeting-left").waitFor({ timeout: 30_000 });
await b.page.waitForFunction(() => document.querySelectorAll("[data-testid='stage-tile']").length === 1, null, { timeout: 30_000 });
await a.page.screenshot({ path: join(out, "08-host-left.png") });
await b.page.screenshot({ path: join(out, "09-guest-alone.png") });

console.log("page errors:", JSON.stringify([...a.errors, ...b.errors]));
await a.ctx.close();
await b.ctx.close();
await browser.close();
console.log(JSON.stringify(Object.fromEntries(Object.entries(mark).map(([k, v]) => [k, Math.round(v)]))));
if (a.errors.length || b.errors.length) process.exit(1);
