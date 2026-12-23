import type { Studio } from "../shared/studio";

async function request<T>(route: string, data?: object): Promise<T> {
  const response = await fetch(
    `/api/${route}`,
    data && {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    },
  );
  if (!response.headers.get("content-type")?.includes("application/json")) {
    throw new Error(`History server unavailable (HTTP ${response.status}).`);
  }
  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.error?.message ?? `History request failed (HTTP ${response.status}).`);
  }
  return result;
}

export const browserStudio: Studio = {
  config: () => request("config"),
  enableOffline: async () => {
    throw new Error(
      "The browser server sets write access at startup. Use Electron to enable offline editing.",
    );
  },
  rollouts: () => request("rollouts"),
  open: (data) => request("open", data),
  entry: (data) => request("entry", data),
  backups: ({ path }) => request(`backups?${new URLSearchParams({ path })}`),
  createBackup: (data) => request("backups", data),
  save: (data) => request("save", data),
  restore: (data) => request("restore", data),
};
