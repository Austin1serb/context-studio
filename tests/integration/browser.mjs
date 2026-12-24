import { startPreview } from "../../scripts/dev-browser.ts";
import { createBrowserStudio } from "../../src/renderer/browser.ts";

// Get the bound address from this test's server, never the user's dev port.
export async function startBrowser(env) {
  const vite = await startPreview(env, 0);
  const url = `http://127.0.0.1:${vite.httpServer.address().port}`;
  return { ...createBrowserStudio(url), url, close: () => vite.close() };
}
