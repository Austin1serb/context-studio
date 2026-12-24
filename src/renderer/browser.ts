import { createStudio } from "../shared/bridge.ts";

export function createBrowserStudio(base = "") {
  return createStudio(async (request) => {
    const response = await fetch(`${base}/api/studio`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Context-Studio": "1" },
      body: JSON.stringify(request),
    });
    if (!response.headers.get("content-type")?.includes("application/json")) {
      throw new Error(`History server unavailable (HTTP ${response.status}).`);
    }
    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.error ?? `History request failed (HTTP ${response.status}).`);
    }
    return result;
  });
}
