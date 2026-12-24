// Real React controls and native close/quit events in a disposable profile.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { setTimeout as delay } from "node:timers/promises";
import { zstdCompressSync } from "node:zlib";
import electronPath from "electron";
import { _electron as electron } from "playwright-core";

const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "studio-ui-")));
const sessions = path.join(home, "sessions");
const file = path.join(sessions, "sample.jsonl");
const archived = path.join(home, "archived_sessions");
function seed() {
  fs.mkdirSync(sessions);
  fs.mkdirSync(archived);
  const records = [
    ["session_meta", { id: "sample", history_mode: "paginated" }],
    ["event_msg", { type: "task_started", turn_id: "one" }],
    ...Array.from({ length: 42 }, (_, i) => [
      "response_item",
      { type: "message", role: "user", content: [{ type: "input_text", text: `Message ${i}` }] },
    ]),
    ["event_msg", { type: "task_complete", turn_id: "one" }],
  ];
  const lines = records.map(
    ([type, payload], ordinal) => `${JSON.stringify({ type, payload, ordinal })}\n`,
  );
  fs.writeFileSync(file, lines.join(""));
  fs.utimesSync(file, 1, 1);
  const db = new DatabaseSync(path.join(home, "state_5.sqlite"));
  db.exec(
    "CREATE TABLE threads(id TEXT, name TEXT); INSERT INTO threads VALUES('sample','Fixture title')",
  );
  db.exec(
    "INSERT INTO threads VALUES('child','Compacted subagent'); CREATE TABLE thread_spawn_edges(parent_thread_id TEXT, child_thread_id TEXT, status TEXT); INSERT INTO thread_spawn_edges VALUES('sample','child','completed')",
  );
  db.close();
  const message = (role, text) => ({
    type: "message",
    role,
    content: [{ type: "input_text", text }],
  });
  const child = [
    { type: "session_meta", payload: { id: "child" } },
    { type: "response_item", payload: message("user", "Before compaction") },
    {
      type: "compacted",
      payload: {
        replacement_history: [
          message("developer", "Protected context"),
          message("user", "Compacted prompt"),
          { type: "reasoning", summary: [], encrypted_content: "fixture state" },
          { type: "image_generation_call", result: "fixture", encrypted_content: "fixture state" },
        ],
      },
    },
    { type: "response_item", payload: message("user", "Current prompt") },
    { type: "event_msg", payload: { type: "task_started", turn_id: "live" } },
  ];
  fs.writeFileSync(
    path.join(sessions, "child.jsonl"),
    `${child.map((record) => JSON.stringify(record)).join("\n")}\n`,
  );

  return lines;
}

async function checkDraftGuard(app, page) {
  // Only substitute the user's choice in the native prompt.
  for (const action of ["close", "quit"]) {
    const result = await app.evaluate(
      ({ BrowserWindow, app, dialog }, action) =>
        new Promise((resolve) => {
          const original = dialog.showMessageBoxSync;
          const timer = setTimeout(() => resolve("No prompt"), 3000);
          dialog.showMessageBoxSync = (_window, options) => {
            dialog.showMessageBoxSync = original;
            clearTimeout(timer);
            resolve(options.message);
            return 0;
          };
          if (action === "quit") app.quit();
          else BrowserWindow.getAllWindows()[0].close();
        }),
      action,
    );
    assert.equal(result, "Discard unsaved changes?", action);
    assert.equal(await page.locator("textarea").first().inputValue(), "Local draft");
  }
}

async function checkLayout(page, width) {
  await page.setViewportSize({ width, height: 900 });
  await page.waitForFunction(
    (expected) =>
      window.innerWidth === expected && Boolean(document.querySelector("aside")) === expected > 820,
    width,
  );
  const overflow = await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.allSettled(
      document
        .querySelector(".workspace")
        .getAnimations()
        .map((animation) => animation.finished),
    );
    const viewport = document.documentElement.clientWidth;
    const problems = [];
    for (const element of document.querySelectorAll("html, body, #root, header, main")) {
      if (element.scrollWidth > element.clientWidth + 1) {
        problems.push(
          `${element.tagName} scrolls by ${element.scrollWidth - element.clientWidth}px`,
        );
      }
    }
    for (const selector of ["#saveButton", "#entrySearch", "textarea"]) {
      const rect = document.querySelector(selector)?.getBoundingClientRect();
      if (!rect?.width || rect.left < -1 || rect.right > viewport + 1) problems.push(selector);
    }
    return problems;
  });
  assert.deepEqual(overflow, [], `Horizontal overflow at ${width}px: ${overflow.join(", ")}`);
}

async function checkEscape(page, trigger, content) {
  await page.locator(trigger).press("Enter");
  await page.locator(content).waitFor();
  if (trigger === "#toggleThreads") {
    const header = await page.locator(".document-bar").boundingBox();
    const drawer = await page.locator("dialog.drawer").boundingBox();
    assert.ok(drawer.y >= header.y + header.height);
    assert.equal(drawer.width, (await page.locator(".brand").boundingBox()).width);
  }
  await page.keyboard.press("Tab");
  await page.keyboard.press("Escape");
  await page.locator(content).waitFor({ state: "hidden" });
  await page.waitForFunction((selector) => document.activeElement?.matches(selector), trigger);
}

async function checkAppearance(page) {
  for (const width of [420, 768, 1440]) {
    for (const colorScheme of ["dark", "light"]) {
      await page.emulateMedia({ colorScheme });
      await page.locator(`html[data-theme="${colorScheme}"]`).waitFor();
      await checkLayout(page, width);
    }
    if (width <= 768) {
      await checkEscape(page, "#toggleThreads", "#searchInput");
      const toggle = page.getByRole("button", { name: "Toggle threads" });
      const position = await toggle.boundingBox();
      await toggle.click();
      await page.locator("dialog.drawer[open]").waitFor();
      assert.equal(await toggle.getAttribute("aria-expanded"), "true");
      assert.deepEqual(await toggle.boundingBox(), position);
      await toggle.click();
      await page.locator("dialog.drawer").waitFor({ state: "detached" });
      assert.equal(await toggle.getAttribute("aria-expanded"), "false");
    }
  }
  assert.equal(
    await page
      .locator("#offlineButton,#themeToggle,#playgroundButton,.pagination,#filePath,#threadId")
      .count(),
    0,
  );
  const brand = await page.locator(".brand").boundingBox();
  const toggle = await page.locator("#toggleThreads").boundingBox();
  const title = await page.locator("#studioTitle").boundingBox();
  assert.ok(toggle.x > title.x + title.width && toggle.x + toggle.width < brand.width);
  assert.equal(brand.width, (await page.locator(".panel-left").boundingBox()).width);
  const info = ".thread-line:has(.rollout-item[aria-current]) .thread-details";
  await checkEscape(page, info, "#info-title");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.locator(".rollout-item[aria-current]").hover();
  await page.locator(info).click();
  assert.equal(
    await page
      .locator("dialog")
      .evaluate((el) => getComputedStyle(el).transitionDuration.split(", ")[0]),
    "0s",
  );
  await page.emulateMedia({ reducedMotion: "no-preference" });
  assert.equal(
    await page
      .locator(".info-row code")
      .allTextContents()
      .then((values) => values.includes(file)),
    true,
  );
  await page.evaluate(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (value) => {
          window.copied = value;
        },
      },
    });
  });
  const copyPath = page.getByRole("button", { name: "Copy JSONL file path" });
  await copyPath.click();
  assert.equal(await page.evaluate(() => window.copied), file);
  const copies = page.locator("dialog .ui-toast").filter({ hasText: "JSONL file path copied" });
  await copies.waitFor();
  // Identical confirmations stack independently. A fourth waits behind the visible three.
  for (let i = 0; i < 3; i++) await copyPath.click();
  const visible = copies.filter({ visible: true });
  await visible.nth(2).waitFor();
  await visible.last().hover();
  await page.waitForFunction(() => {
    const cards = [...document.querySelectorAll("dialog .ui-toast")]
      .map((el) => el.getBoundingClientRect())
      .filter((rect) => rect.width);
    return cards.length === 3 && cards[0].bottom < cards[1].top && cards[1].bottom < cards[2].top;
  });
  await page.keyboard.press("Escape");
  await page.locator("#info-title").waitFor({ state: "hidden" });
  await checkLayout(page, 768);
  await page.locator("#toggleThreads").press("Enter");
  // Measure during the slide, before the drawer's transform returns to none.
  const insets = await page.locator("dialog.drawer .ui-toasts").evaluate((region) => {
    const rect = region.getBoundingClientRect();
    return [window.innerWidth - rect.right, window.innerHeight - rect.bottom];
  });
  assert.deepEqual(insets, [24, 24]);
  await visible.last().hover();
  for (let count = 4; count > 0; count--) {
    assert.equal(await visible.count(), Math.min(3, count));
    await visible.last().getByRole("button", { name: "Dismiss notification" }).click();
    await copies.nth(count - 1).waitFor({ state: "detached" });
  }
  await page.keyboard.press("Escape");
  await page.locator("dialog.drawer").waitFor({ state: "hidden" });
  await checkLayout(page, 1440);
  await checkEscape(page, "#settingsButton", "#settings-title");
  await page.click("#settingsButton");
  const appearance = page.getByRole("group", { name: "Appearance" });
  await appearance.getByRole("radio", { name: "Dark" }).check();
  await page.locator('html[data-theme="dark"]').waitFor();
  await page.emulateMedia({ colorScheme: "light" });
  await appearance.getByRole("radio", { name: "Dark" }).press("ArrowLeft");
  await page.locator('html[data-theme="light"]').waitFor();
  await page.emulateMedia({ colorScheme: "dark" });
  assert.equal(await page.locator("html").getAttribute("data-theme"), "light");
  await appearance.getByRole("radio", { name: "System" }).check();
  await page.locator('html[data-theme="dark"]').waitFor();
  await page.keyboard.press("Escape");
  await page.locator("#settings-title").waitFor({ state: "hidden" });
  const fonts = await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.allSettled(
      document
        .querySelector(".workspace")
        .getAnimations()
        .map((animation) => animation.finished),
    );
    return Array.from(document.fonts)
      .filter((font) => font.status === "loaded")
      .map((font) => font.family);
  });
  assert.ok(fonts.includes("Geist") && fonts.includes("Geist Mono"));
  await page.keyboard.press("Meta+k");
  await page.waitForFunction(() => document.activeElement?.id === "searchInput");
  const thread = page.locator(".rollout-item").filter({ hasText: "Fixture title" });
  await thread.press("Enter");
  await page.locator(".entry-card .ui-disclosure-trigger").first().click();
  await page.locator("textarea").first().waitFor();
}

async function exercise(app, lines) {
  const page = await app.firstWindow();
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await app.evaluate(({ BrowserWindow }) => {
    const [editor] = BrowserWindow.getAllWindows();
    editor.webContents.setBackgroundThrottling(false);
    editor.hide();
  });
  const toggle = page.getByRole("button", { name: "Expand 1 subagent" });
  const parent = page.locator(".rollout-item").filter({ hasText: "Fixture title" });
  await parent.waitFor();
  assert.equal(await toggle.count(), 0);
  await parent.click();
  await toggle.waitFor();
  assert.equal(await page.locator(".document-bar .thread-details").count(), 0);
  const child = page
    .locator(".subagent-row .rollout-item")
    .filter({ hasText: "Compacted subagent" });
  assert.equal(await page.getByRole("button", { name: /^Compacted subagent/ }).count(), 0);
  await toggle.click();
  const spinner = child.getByRole("img", { name: "Running" });
  await spinner.waitFor();
  assert.doesNotMatch(await child.innerText(), /Running/);
  await child.click();
  await child.and(page.locator('[aria-current="page"]')).waitFor();
  const toggles = page.locator(".entry-card .ui-disclosure-trigger");
  await toggles.first().waitFor();
  const compact = page.getByRole("button", { name: /^Compacted context/ });
  assert.equal(await compact.getAttribute("aria-expanded"), "false");
  assert.match(await compact.innerText(), /4 entries/);
  assert.equal(await toggles.count(), 1);
  await page.getByRole("heading", { name: "Current activity" }).waitFor();
  await compact.press("Enter");
  const reasoning = page.locator('[data-kind="reasoning"] .entry-stats');
  await reasoning.getByRole("img", { name: "Contains encrypted content" }).waitFor();
  assert.equal(await toggles.count(), 5);
  assert.equal(await reasoning.getByRole("img").count(), 1);
  const generated = page.locator('[data-kind="tool-activity"] .entry-stats');
  assert.ok(await generated.getByRole("img", { name: "1 image" }).isVisible());
  assert.ok(await generated.getByRole("img", { name: "Contains encrypted content" }).isVisible());
  assert.equal(await generated.getByRole("img").count(), 2);
  assert.equal(await toggles.getByRole("img", { name: "Editable text" }).count(), 2);
  const readOnly = page.locator(".entry-card").getByRole("button", { name: "Read-only" });
  assert.equal(await readOnly.count(), 2);
  for (const lock of await readOnly.all()) assert.ok(await lock.isDisabled());
  const reasoningCard = page.locator('[data-kind="reasoning"]');
  assert.equal(await reasoningCard.getByRole("button", { name: "Delete entry" }).count(), 1);
  assert.equal(await page.locator('.entry-card [aria-expanded="true"]').count(), 0);
  assert.equal(await page.locator(".entry-card textarea,.entry-card .locked-text").count(), 0);
  assert.equal(await toggles.locator(".ui-chevron").count(), 0);
  for (const button of await toggles.all()) await button.click();
  await page.getByText("Protected context", { exact: true }).waitFor();
  assert.equal(
    await reasoningCard.locator(".locked-text").evaluate((el) => getComputedStyle(el).resize),
    "none",
  );
  assert.deepEqual(
    await page.locator("textarea").evaluateAll((nodes) => nodes.map((n) => n.value)),
    ["Compacted prompt", "Current prompt"],
  );
  assert.ok(await page.locator("#historyTokens").isVisible());
  await page.getByText("Fixture title", { exact: true }).first().click();

  const first = page.locator("textarea").first();
  await page
    .locator('.rollout-item[aria-current="page"]')
    .filter({ hasText: "Fixture title" })
    .waitFor();
  assert.doesNotMatch(await page.locator(".document-bar").innerText(), /Fixture title/);
  assert.match(await page.locator(".token-pill").first().textContent(), /^[\d,]+t$/);
  assert.equal(await toggles.first().getAttribute("aria-expanded"), "false");
  const card = page.locator(".entry-card").first();
  const pencil = card.getByRole("img", { name: "Editable text" });
  assert.ok(await pencil.isVisible());
  const symbol = card.locator(".role-symbol");
  assert.equal(
    await symbol.evaluate((icon) => getComputedStyle(icon).backgroundColor),
    "rgba(0, 0, 0, 0)",
  );
  await card.hover();
  await card.getByRole("button", { name: "Delete entry" }).click();
  await card.getByText("Pending deletion", { exact: true }).waitFor();
  assert.equal(await pencil.count(), 0);
  assert.match(await card.locator(".token-pill").innerText(), /^[\d,]+t$/);
  assert.equal(await toggles.first().getAttribute("aria-expanded"), "false");
  await card.getByRole("button", { name: "Undo deletion" }).click();
  assert.equal(await card.getByText("Pending deletion", { exact: true }).count(), 0);
  assert.ok(await pencil.isVisible());
  await toggles.first().press("Enter");
  assert.equal(await first.inputValue(), "Message 0");
  await page.click("#toggleThreads");
  assert.ok(await page.locator("#studioTitle").isVisible());
  await page.click("#toggleThreads");
  assert.ok(!(await page.locator(".usage-line").innerText()).includes("Context"));
  assert.ok(!(await page.locator("#editorContent").innerText()).includes("\u2248"));
  await checkAppearance(page);
  await first.fill("Local draft");
  await card.getByText("Edited", { exact: true }).waitFor();
  await toggle.click();
  await child.hover();
  const childRow = page.locator(".subagent-row");
  await page.waitForFunction(() => {
    const label = document.querySelector(".subagent-row .thread-info");
    const button = document.querySelector(".subagent-row .thread-details");
    return (
      label &&
      button &&
      getComputedStyle(label).opacity === "0" &&
      getComputedStyle(button).opacity === "1"
    );
  });
  await childRow.locator(".thread-details").click();
  await page.getByText(path.join(sessions, "child.jsonl"), { exact: true }).waitFor();
  await page.keyboard.press("Escape");
  await page.locator("#info-title").waitFor({ state: "hidden" });
  assert.equal(await parent.getAttribute("aria-current"), "page");
  assert.equal(await first.inputValue(), "Local draft");
  await toggles.first().press("Space");
  assert.equal(await toggles.first().getAttribute("aria-expanded"), "false");
  await first.waitFor({ state: "hidden" });
  await toggles.first().click();
  assert.equal(await first.inputValue(), "Local draft");
  await page.click("#reloadButton");
  await page.getByRole("button", { name: "Cancel" }).click();
  await page.locator("#confirm-title").waitFor({ state: "hidden" });
  assert.equal(await first.inputValue(), "Local draft");
  await checkLayout(page, 768);
  await checkLayout(page, 1440);
  await page.locator("#entryList").evaluate((list) => {
    list.scrollTop = list.scrollHeight;
  });
  await toggles.nth(41).click();
  assert.equal(
    await page.locator(".entry-card").nth(41).locator("textarea").inputValue(),
    "Message 41",
  );
  const tools = page.getByRole("radio", { name: "Tools", exact: true });
  await tools.check();
  await page.getByText("No matching entries").waitFor();
  await tools.press("ArrowRight");
  const editable = page.getByRole("radio", { name: "Editable", exact: true });
  assert.ok(await editable.isChecked());
  assert.equal(await first.inputValue(), "Local draft");
  await editable.press("ArrowRight");
  assert.ok(await page.getByRole("radio", { name: "All", exact: true }).isChecked());
  assert.equal(await first.inputValue(), "Local draft");
  assert.ok(await page.isEnabled("#saveButton"));
  await checkDraftGuard(app, page);
  await page.click("#settingsButton");
  assert.ok(await page.isDisabled("#backupButton"));
  await page.keyboard.press("Escape");
  await page.locator("#settings-title").waitFor({ state: "hidden" });
  assert.equal(await first.inputValue(), "Local draft");
  await page.click("#saveButton");
  await page.getByText("Changes saved", { exact: true }).waitFor();
  assert.match(fs.readFileSync(file, "utf8"), /Local draft/);
  await page.click("#settingsButton");
  await page.click("#backupButton");
  const creation = page.locator("dialog .ui-toast").getByText("Backup created");
  await creation.waitFor();
  await creation.waitFor({ state: "hidden" });
  const manual = page.getByText("Manual backup", { exact: true });
  await manual.waitFor();
  const trash = page.getByRole("button", { name: /^Delete manual backup from/ });
  assert.equal((await page.locator("#backupButton svg").boundingBox()).width, 14);
  assert.equal((await trash.locator("svg").boundingBox()).width, 16);
  await trash.click();
  await page.getByRole("button", { name: "Cancel" }).click();
  await page.locator("#confirm-title").waitFor({ state: "hidden" });
  assert.ok(await manual.isVisible());
  await trash.click();
  await page.getByRole("button", { name: "Delete backup", exact: true }).click();
  await page.getByText("Backup deleted", { exact: true }).waitFor();
  await manual.waitFor({ state: "hidden" });
  assert.ok(await page.getByText("Original", { exact: true }).isVisible());
  assert.match(fs.readFileSync(file, "utf8"), /Local draft/);
  await page.keyboard.press("Escape");
  await page.locator("#settings-title").waitFor({ state: "hidden" });
  await first.fill("Second edit");
  // Respect the history engine’s quiet period after the first save.
  await delay(Math.max(0, fs.statSync(file).mtimeMs + 2550 - Date.now()));
  await page.keyboard.press("Meta+s");
  await page.waitForFunction(() => !document.querySelector("#dirtyBadge"));
  assert.match(fs.readFileSync(file, "utf8"), /Second edit/);
  await page.click("#settingsButton");
  await page.getByText("Automatic backup", { exact: true }).waitFor();
  await page
    .locator("li")
    .filter({ hasText: "Original" })
    .getByRole("button", { name: "Restore" })
    .click();
  await page.getByRole("button", { name: "Restore version" }).click();
  await page.getByText("Backup restored", { exact: true }).waitFor();
  assert.equal(await page.getByText("Automatic backup", { exact: true }).count(), 2);
  await page.keyboard.press("Escape");
  await page.locator("#settings-title").waitFor({ state: "hidden" });
  assert.equal(await first.inputValue(), "Message 0");
  assert.equal(fs.readFileSync(file, "utf8"), lines.join(""));
  await first.fill("Local draft");
  await page.waitForSelector("#saveButton:enabled");
  const dependency = {
    type: "session_meta",
    payload: {
      id: "fork",
      history_mode: "paginated",
      history_base: {
        thread_id: "sample",
        end_ordinal_exclusive: 3,
        end_byte_offset: Buffer.byteLength(lines.slice(0, 3).join("")),
      },
    },
  };
  fs.writeFileSync(
    path.join(archived, "child.jsonl.zst"),
    zstdCompressSync(Buffer.from(`${JSON.stringify(dependency)}\n`)),
  );
  const stale = page
    .locator(".ui-toast")
    .filter({ hasText: "History changed. Reload to continue." });
  await stale.waitFor();
  assert.equal(await page.locator("#validationBadge,#historyNote").count(), 0);
  await stale.getByRole("button", { name: "Reload", exact: true }).click();
  await page.getByRole("button", { name: "Cancel" }).click();
  await page.locator("#confirm-title").waitFor({ state: "hidden" });
  await stale.getByRole("button", { name: "Dismiss" }).click();
  await stale.waitFor({ state: "hidden" });
  assert.match(await page.locator("#reloadButton").getAttribute("title"), /History changed/);
  assert.ok(await page.isDisabled("#saveButton"));
  assert.equal(await first.inputValue(), "Local draft");
  assert.equal(fs.readFileSync(file, "utf8"), lines.join(""));
  assert.deepEqual(errors, []);
}

let app;
try {
  const lines = seed();
  app = await electron.launch({
    executablePath: electronPath,
    args: [".", `--user-data-dir=${home}/profile`],
    env: {
      HOME: home,
      CODEX_HOME: home,
      CONTEXT_STUDIO_BACKUP_DIR: path.join(home, "backups"),
      PATH: process.env.PATH,
    },
    chromiumSandbox: true,
    timeout: 12000,
  });
  await exercise(app, lines);
  console.log(
    "PASS SQLite discovery, toasts, theme preferences and system themes at 420/768/1440px, conversation info, Geist fonts, reduced motion, entry disclosures, keyboard navigation, Escape and focus return, filters, infinite scroll, close/quit, settings, backup deletion, versioned save/restore and stale draft after compressed fork",
  );
} finally {
  if (app) {
    await app
      .evaluate(({ BrowserWindow }) => {
        for (const w of BrowserWindow.getAllWindows()) w.destroy();
      })
      .catch(() => {});
    await app.close();
  }
  fs.rmSync(home, { recursive: true, force: true });
}
