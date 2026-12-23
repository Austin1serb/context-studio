// Real React controls and native close/quit events in a disposable profile.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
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
  db.close();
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
  await page.waitForFunction((expected) => window.innerWidth === expected, width);
  const overflow = await page.evaluate(async () => {
    await document.fonts.ready;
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
  await page.keyboard.press("Tab");
  await page.keyboard.press("Escape");
  await page.locator(content).waitFor({ state: "hidden" });
  await page.waitForFunction((selector) => document.activeElement?.matches(selector), trigger);
}

async function checkAppearance(page) {
  const theme = () => page.locator("html").getAttribute("data-theme");
  const initialTheme = await theme();
  assert.ok(["light", "dark"].includes(initialTheme));
  for (const width of [768, 1440]) {
    await checkLayout(page, width);
    await page.locator("#themeToggle").press("Space");
    assert.equal(await theme(), initialTheme === "light" ? "dark" : "light");
    await checkLayout(page, width);
    await page.click("#themeToggle");
    assert.equal(await theme(), initialTheme);
    if (width === 768) {
      await checkEscape(page, "#toggleThreads", "#searchInput");
      await checkEscape(page, "#toggleInspector", "#restoreButton");
    }
  }
  await page.click("#playgroundButton");
  await page.getByRole("button", { name: /Open Dialog/i }).click();
  await page.locator("#pg-sample-heading").waitFor();
  await page.keyboard.press("Escape");
  await page.locator("#pg-sample-heading").waitFor({ state: "hidden" });
  await page.getByRole("tab", { name: "Controls" }).press("ArrowRight");
  assert.equal(await page.getByRole("tab", { selected: true }).innerText(), "Typography");
  const fonts = await page.evaluate(async () => {
    await document.fonts.ready;
    return Array.from(document.fonts)
      .filter((font) => font.status === "loaded")
      .map((font) => font.family);
  });
  assert.ok(fonts.includes("Geist") && fonts.includes("Geist Mono"));
  await page.keyboard.press("End");
  await page.locator(".pg-materials").waitFor();
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => document.activeElement?.id === "playgroundButton");
  await page.keyboard.press("Meta+k");
  await page.waitForFunction(() => document.activeElement?.id === "searchInput");
  const thread = page.getByRole("button", { name: /Fixture title/ });
  await thread.press("Enter");
  await page.locator("textarea").first().waitFor();
}

async function exercise(app, lines) {
  const page = await app.firstWindow();
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].hide());
  await page.getByText("Fixture title", { exact: true }).first().click();
  const first = page.locator("textarea").first();
  assert.equal(await first.inputValue(), "Message 0");
  await checkAppearance(page);
  await first.fill("Local draft");
  await checkLayout(page, 768);
  await checkLayout(page, 1440);
  await page.click("[data-page-action=next]");
  assert.equal(await first.inputValue(), "Message 40");
  await page.click("[data-page-action=prev]");
  await page.click("[data-filter=tool-output]");
  await page.click("[data-filter=all]");
  assert.equal(await first.inputValue(), "Local draft");
  assert.ok(await page.isDisabled("#saveButton"));
  await checkDraftGuard(app, page);
  await checkEscape(page, "#offlineButton", "#offlineInput");
  assert.ok(await page.isDisabled("#saveButton"));
  await page.click("#offlineButton");
  await page.fill("#offlineInput", "EDIT");
  await page.click("#confirmOffline");
  await page.waitForSelector("#saveButton:enabled");
  await checkEscape(page, "#saveButton", "#idleConfirm");
  assert.equal(await first.inputValue(), "Local draft");
  assert.equal(fs.readFileSync(file, "utf8"), lines.join(""));
  await page.click("#saveButton");
  assert.ok(await page.isDisabled("#confirmSave"));
  await page.check("#idleConfirm");
  await page.click("#confirmSave");
  await page.waitForSelector("#restoreButton:enabled");
  assert.match(fs.readFileSync(file, "utf8"), /Local draft/);
  page.once("dialog", (dialog) => dialog.accept());
  await page.click("#restoreButton");
  await page.getByText("Backup restored.", { exact: true }).waitFor();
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
  await page.waitForSelector("#validationBadge.bad");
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
    "PASS SQLite discovery, both themes at 768/1440px, playground, Geist fonts, keyboard navigation, Escape and focus return, filters, pagination, close/quit, offline save/restore and stale draft after compressed fork",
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
