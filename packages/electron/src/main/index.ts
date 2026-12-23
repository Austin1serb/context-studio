import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { Worker } from "node:worker_threads";
import { app, BrowserWindow, dialog, ipcMain } from "electron";
import type { Job, Reply, Request } from "../shared/studio";
import { validRequest } from "./validate";

function startHistory() {
  const worker = new Worker(join(import.meta.dirname, "history.js"));
  const pending = new Map<
    number,
    { resolve: (result: unknown) => void; reject: (error: Error) => void }
  >();
  let nextId = 0;
  let failure: Error | undefined;
  function fail(error: Error) {
    failure ??= error;
    for (const job of pending.values()) job.reject(error);
    pending.clear();
  }
  worker.on("error", fail);
  worker.on("exit", () => fail(new Error("History worker stopped. Restart Context Studio.")));
  worker.on("message", (reply: Reply) => {
    const job = pending.get(reply.id);
    pending.delete(reply.id);
    if ("error" in reply) job?.reject(new Error(reply.error));
    else job?.resolve(reply.value);
  });
  return (request: Request) =>
    new Promise<unknown>((resolve, reject) => {
      if (failure) throw failure;
      const id = ++nextId;
      worker.postMessage({ id, request } satisfies Job);
      pending.set(id, { resolve, reject });
    });
}

async function launch() {
  const run = startHistory();
  const page =
    import.meta.env.DEV && process.env.ELECTRON_RENDERER_URL
      ? new URL(process.env.ELECTRON_RENDERER_URL).href
      : pathToFileURL(join(import.meta.dirname, "../renderer/index.html")).href;
  const window = new BrowserWindow({
    width: 1440,
    height: 930,
    show: false,
    backgroundColor: "#0d1117",
    webPreferences: {
      preload: join(import.meta.dirname, "../preload/index.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  const contents = window.webContents;
  contents.setWindowOpenHandler(() => ({ action: "deny" }));
  contents.on("will-navigate", (event) => event.preventDefault());
  contents.on("will-prevent-unload", (event) => {
    const choice = dialog.showMessageBoxSync(window, {
      type: "warning",
      message: "Discard unsaved changes?",
      detail: "Your edits and pending deletions will be lost.",
      buttons: ["Keep editing", "Discard changes"],
      defaultId: 0,
      cancelId: 0,
    });
    // Electron uses preventDefault here to override the renderer's unload veto.
    if (choice === 1) event.preventDefault();
  });
  let writes = 0;
  window.on("close", (event) => {
    if (writes) {
      event.preventDefault();
      dialog.showMessageBoxSync(window, {
        message: "A history update is in progress. Close the window when it finishes.",
      });
    }
  });
  ipcMain.handle("studio", async (event, request: unknown) => {
    if (
      event.sender !== contents ||
      event.senderFrame !== contents.mainFrame ||
      event.senderFrame.url !== page
    ) {
      throw new Error("Untrusted sender");
    }
    if (!validRequest(request)) throw new Error("Invalid arguments");
    const writing = ["save", "restore", "createBackup"].includes(request.method);
    if (writing) writes++;
    try {
      return await run(request);
    } finally {
      if (writing) writes--;
    }
  });
  window.once("ready-to-show", () => window.show());
  await window.loadURL(page);
}

app.on("window-all-closed", () => app.quit());
app
  .whenReady()
  .then(launch)
  .catch((error: unknown) => {
    dialog.showErrorBox("Unable to start Context Studio", String(error));
    app.quit();
  });
