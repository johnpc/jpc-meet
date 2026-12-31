import { expect, type Page } from "@playwright/test";
import { When, Then } from "./fixtures";
import { LOCAL_NAME } from "./meeting";

const tileNamed = (page: Page, name: string) =>
  page
    .getByTestId("stage-tile")
    .filter({ has: page.locator(".tile-name", { hasText: name }) });

Then("the layout mode is {string}", async ({ page }, mode: string) => {
  await expect(page.getByTestId("stage")).toHaveAttribute(
    "data-layout-mode",
    mode,
  );
});

Then("the spotlight shows {string}", async ({ page }, name: string) => {
  const main = page.getByTestId("stage-spotlight").locator(".stage-main");
  await expect(main.locator(".tile-name")).toHaveText(name);
});

Then("the filmstrip has {int} tiles", async ({ page }, count: number) => {
  await expect(
    page.getByTestId("stage-filmstrip").getByTestId("stage-tile"),
  ).toHaveCount(count);
});

When("I pin the tile named {string}", async ({ page }, name: string) => {
  await tileNamed(page, name).hover();
  await tileNamed(page, name)
    .getByRole("button", { name: new RegExp(`^Pin ${name}`) })
    .click();
});

When("I unpin the spotlight tile", async ({ page }) => {
  const main = page.getByTestId("stage-spotlight").locator(".stage-main");
  await main.getByRole("button", { name: /^Unpin/ }).click();
});

When(
  "I double-click the tile named {string}",
  async ({ page }, name: string) => {
    await tileNamed(page, name).dblclick();
  },
);

When("I switch the layout to {string}", async ({ page }, mode: string) => {
  await page.getByRole("radio", { name: mode, exact: true }).click();
});

When("I set the tile size to {string}", async ({ page }, title: string) => {
  await page.getByRole("radio", { name: title }).click();
});

Then("the tile order is {string}", async ({ page }, csv: string) => {
  const expected = csv.split(",").map((s) => s.trim());
  await expect(page.getByTestId("stage-tile").locator(".tile-name")).toHaveText(
    expected,
  );
});

When("I move the tile named {string} later", async ({ page }, name: string) => {
  await tileNamed(page, name).hover();
  await tileNamed(page, name)
    .getByRole("button", { name: `Move ${name} later` })
    .click();
});

When(
  "I move the tile named {string} earlier",
  async ({ page }, name: string) => {
    await tileNamed(page, name).hover();
    await tileNamed(page, name)
      .getByRole("button", { name: `Move ${name} earlier` })
      .click();
  },
);

When(
  "I focus the tile named {string} and press {string}",
  async ({ page }, name: string, key: string) => {
    await tileNamed(page, name).focus();
    await page.keyboard.press(key);
  },
);

When(
  "I drag the tile named {string} onto the tile named {string}",
  async ({ page }, from: string, to: string) => {
    await tileNamed(page, from).dragTo(tileNamed(page, to));
  },
);

Then("the grid has {int} columns", async ({ page }, columns: number) => {
  await expect(page.getByTestId("stage-grid")).toHaveAttribute(
    "data-columns",
    String(columns),
  );
});

Then(
  "the grid has at least {int} columns",
  async ({ page }, columns: number) => {
    await expect
      .poll(async () =>
        Number(
          await page.getByTestId("stage-grid").getAttribute("data-columns"),
        ),
      )
      .toBeGreaterThanOrEqual(columns);
  },
);

Then("every tile is fully visible", async ({ page }) => {
  const stage = await page.getByTestId("stage-grid").boundingBox();
  const boxes = await page.getByTestId("stage-tile").evaluateAll((els) =>
    els.map((el) => {
      const r = el.getBoundingClientRect();
      return { top: r.top, bottom: r.bottom, left: r.left, right: r.right };
    }),
  );
  expect(stage).not.toBeNull();
  for (const b of boxes) {
    expect(b.top).toBeGreaterThanOrEqual(stage!.y - 1);
    expect(b.bottom).toBeLessThanOrEqual(stage!.y + stage!.height + 1);
    expect(b.left).toBeGreaterThanOrEqual(stage!.x - 1);
    expect(b.right).toBeLessThanOrEqual(stage!.x + stage!.width + 1);
  }
});

Then("the filmstrip ratio is {int} percent", async ({ page }, pct: number) => {
  await expect(page.getByTestId("splitter")).toHaveAttribute(
    "aria-valuenow",
    String(pct),
  );
});

When(
  "I grow the filmstrip with the keyboard {int} times",
  async ({ page }, times: number) => {
    const splitter = page.getByTestId("splitter");
    // Vertical splitter (side filmstrip): ArrowLeft grows. Horizontal (stacked): ArrowUp grows.
    const key =
      (await splitter.getAttribute("aria-orientation")) === "vertical"
        ? "ArrowLeft"
        : "ArrowUp";
    await splitter.focus();
    for (let i = 0; i < times; i++) await page.keyboard.press(key);
  },
);

When(
  "I drag the filmstrip splitter {int} pixels toward the stage",
  async ({ page }, px: number) => {
    const splitter = page.getByTestId("splitter");
    const box = (await splitter.boundingBox())!;
    const horizontal =
      (await splitter.getAttribute("aria-orientation")) === "vertical";
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(
      horizontal ? x - px / 2 : x,
      horizontal ? y : y - px / 2,
      { steps: 4 },
    );
    await page.mouse.move(horizontal ? x - px : x, horizontal ? y : y - px, {
      steps: 4,
    });
    await page.mouse.up();
  },
);

Then(
  "the filmstrip ratio is greater than {int} percent",
  async ({ page }, pct: number) => {
    await expect
      .poll(async () =>
        Number(
          await page.getByTestId("splitter").getAttribute("aria-valuenow"),
        ),
      )
      .toBeGreaterThan(pct);
  },
);

Then("the filmstrip is stacked below the stage", async ({ page }) => {
  await expect(page.getByTestId("stage-spotlight")).toHaveClass(
    /stage-spotlight--stacked/,
  );
});

When(
  "I reload the page and rejoin the {string} scenario",
  async ({ page }, scenario: string) => {
    await page.goto(`/?fake=${scenario}`);
    await page.getByLabel(/name/i).fill(LOCAL_NAME);
    await page.getByRole("button", { name: "Start Meeting" }).click();
    await expect(page.getByTestId("meeting-view")).toBeVisible();
  },
);

Then("the tile size {string} is selected", async ({ page }, title: string) => {
  await expect(page.getByRole("radio", { name: title })).toHaveAttribute(
    "aria-checked",
    "true",
  );
});

Then(
  "the filmstrip overflow chip shows hidden participants",
  async ({ page }) => {
    const chip = page.getByTestId("filmstrip-more");
    await expect(chip).toBeVisible();
    await expect(chip).toHaveText(/^\+[1-9]\d*$/);
  },
);

When("{string} starts speaking", async ({ fake }, name: string) => {
  await fake.setSpeaking(await fake.attendeeIdByName(name), true);
});

When("{string} stops speaking", async ({ fake }, name: string) => {
  await fake.setSpeaking(await fake.attendeeIdByName(name), false);
});

Then(
  "the tile named {string} shows the speaking ring",
  async ({ page }, name: string) => {
    await expect(tileNamed(page, name)).toHaveAttribute(
      "data-speaking",
      "true",
    );
  },
);

Then(
  "the tile named {string} does not show the speaking ring",
  async ({ page }, name: string) => {
    await expect(tileNamed(page, name)).not.toHaveAttribute(
      "data-speaking",
      "true",
    );
  },
);

Then("the spotlight follows the speaker", async ({ page }) => {
  await expect(page.getByTestId("stage")).toHaveAttribute(
    "data-spotlight-source",
    "auto",
  );
});

Then("the spotlight is pinned", async ({ page }) => {
  await expect(page.getByTestId("stage")).toHaveAttribute(
    "data-spotlight-source",
    "user",
  );
});
