import type { IncomingMessage, ServerResponse } from "node:http";
import { fileURLToPath } from "node:url";
import { Worker } from "node:worker_threads";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { createServer } from "vite";
import { historyClient } from "../src/main/history-client.ts";
import { validRequest } from "../src/main/validate.ts";

async function handleStudio(
  request: IncomingMessage,
  response: ServerResponse,
  run: ReturnType<typeof historyClient>,
) {
  function json(status: number, data: unknown) {
    response.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
    response.end(JSON.stringify(data));
  }

  if (request.method !== "POST" || request.headers["x-context-studio"] !== "1") {
    return json(403, { error: "Invalid Studio request." });
  }
  try {
    const chunks: Buffer[] = [];
    let bytes = 0;
    for await (const chunk of request) {
      bytes += chunk.length;
      if (bytes > 12 * 1024 * 1024) return json(413, { error: "Request body is too large." });
      chunks.push(chunk);
    }
    const input: unknown = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (!validRequest(input)) return json(400, { error: "Invalid arguments" });
    json(200, await run(input));
  } catch (error) {
    json(400, { error: error instanceof Error ? error.message : String(error) });
  }
}

// Vite owns the only listener. Both hosts dispatch to the same isolated history worker.
export async function startPreview(env = process.env, port = 5174) {
  const vite = await createServer({
    configFile: false,
    root: fileURLToPath(new URL("../src/renderer", import.meta.url)),
    mode: "browser",
    plugins: [
      react(),
      tailwindcss(),
      {
        name: "studio-browser-dev",
        configureServer(server) {
          const worker = new Worker(new URL("../src/main/history/worker.ts", import.meta.url), {
            env,
          });
          const run = historyClient(worker);
          server.httpServer?.once("close", () => void worker.terminate());
          server.middlewares.use("/api/studio", (req, res) => void handleStudio(req, res, run));
        },
        // Vite uses a blob SharedWorker to reconnect after a restart.
        transformIndexHtml(html) {
          return html.replace(
            "default-src 'self';",
            "default-src 'self'; worker-src 'self' blob:;",
          );
        },
      },
    ],
    server: { host: "127.0.0.1", port, cors: false },
  });
  return vite.listen();
}

if (import.meta.main) {
  const vite = await startPreview();
  vite.printUrls();
}
