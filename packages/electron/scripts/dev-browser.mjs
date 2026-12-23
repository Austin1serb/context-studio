import { once } from "node:events";
import { fileURLToPath } from "node:url";
import { Worker } from "node:worker_threads";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { createServer } from "vite";

// Keep synchronous history reads off Vite's event loop. The worker exits with Vite.
const api = new Worker(new URL("../../../server.mjs", import.meta.url), {
  workerData: { studio: true },
  env: { ...process.env, CONTEXT_STUDIO_PORT: "0" },
});
const [target] = await once(api, "message", {
  signal: AbortSignal.timeout(10000),
});
api.unref();

const vite = await createServer({
  configFile: false,
  root: fileURLToPath(new URL("../src/renderer", import.meta.url)),
  mode: "browser",
  plugins: [
    react(),
    tailwindcss(),
    {
      name: "studio-browser-dev",
      // Vite uses a blob SharedWorker to reconnect after a server restart.
      // Keep the packaged renderer's stricter policy unchanged.
      transformIndexHtml(html) {
        return html.replace("default-src 'self';", "default-src 'self'; worker-src 'self' blob:;");
      },
    },
  ],
  server: {
    host: "127.0.0.1",
    port: 5174,
    cors: false,
    proxy: { "/api/": target },
  },
});
await vite.listen();
vite.printUrls();
