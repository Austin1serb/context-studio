import assert from "node:assert/strict";
import { copyFile } from "node:fs/promises";
import path from "node:path";
import executablePath from "electron";
import { _electron as electron } from "playwright-core";

// Even the same local page and preload must not grant a second window access.
async function checkSender(app) {
  const preferences = await app.evaluate(({ BrowserWindow }) => {
    const [editor] = BrowserWindow.getAllWindows();
    editor.hide();
    const { contextIsolation, sandbox, nodeIntegration } =
      editor.webContents.getLastWebPreferences();
    return { contextIsolation, sandbox, nodeIntegration };
  });
  assert.equal(preferences.contextIsolation, true);
  assert.equal(preferences.sandbox, true);
  assert.equal(preferences.nodeIntegration, false);
  const result = await app.evaluate(
    async ({ BrowserWindow }, webPreferences) => {
      const [editor] = BrowserWindow.getAllWindows();
      const other = new BrowserWindow({ show: false, webPreferences });
      try {
        await other.loadURL(editor.webContents.getURL());
        return await other.webContents.executeJavaScript(
          "window.studio.config().then(() => 'allowed', error => error.message)",
        );
      } finally {
        other.destroy();
      }
    },
    { ...preferences, preload: path.resolve(import.meta.dirname, "../out/preload/index.cjs") },
  );
  assert.match(result, /sender|unauthorized|untrusted/i);
}

async function checkPreview(page, studio, file) {
  const { hash, entries, meta } = await studio.open({ path: file });
  const target = entries.find((entry) => entry.editable && entry.text === "Original");
  assert.ok(target);
  const update = {
    path: file,
    expectedHash: hash,
    patches: [{ id: target.id, text: "Preview must not persist" }],
    deletions: [],
  };
  const { backup } = await page.evaluate((args) => window.studio.createBackup(args), {
    path: file,
    expectedHash: hash,
  });
  assert.equal(backup.kind, "manual");
  await assert.rejects(studio.save(update), /offline|preview|disabled/i);
  await assert.rejects(
    studio.restore({
      path: file,
      expectedHash: hash,
      threadId: meta.threadId,
      backupId: backup.id,
    }),
    /offline|preview|disabled/i,
  );
  await assert.rejects(page.evaluate(() => window.studio.enableOffline("wrong")));
  assert.equal(
    await page.evaluate(async () => (await window.studio.config()).directWriteEnabled),
    false,
  );
  assert.equal(
    await page.evaluate(async () => (await window.studio.enableOffline("EDIT")).directWriteEnabled),
    true,
  );
  await assert.rejects(studio.save({ ...update, patches: 42 }), /invalid|patches|arguments/i);
}

export async function startElectron(env, file) {
  const app = await electron.launch({
    cwd: path.resolve(import.meta.dirname, ".."),
    executablePath,
    args: [".", `--user-data-dir=${path.join(env.HOME, "electron-profile")}`],
    chromiumSandbox: true,
    env,
    timeout: 15000,
  });
  try {
    const page = await app.firstWindow({ timeout: 10000 });
    await page.waitForFunction(() => typeof window.studio?.config === "function", null, {
      timeout: 5000,
    });
    assert.equal(await page.evaluate(() => typeof window.require), "undefined");
    const studio = {
      open: (args) => page.evaluate((payload) => window.studio.open(payload), args),
      save: (args) => page.evaluate((payload) => window.studio.save(payload), args),
      backups: (args) => page.evaluate((payload) => window.studio.backups(payload), args),
      restore: (args) => page.evaluate((payload) => window.studio.restore(payload), args),
      close: () => app.close(),
    };
    await checkSender(app);
    const outside = path.join(env.HOME, "outside.jsonl");
    await copyFile(file, outside);
    await assert.rejects(studio.open({ path: outside }), /session path/i);
    await checkPreview(page, studio, file);
    console.log("PASS Electron sender, preview and payload checks");
    return studio;
  } catch (err) {
    await app.close();
    throw err;
  }
}
