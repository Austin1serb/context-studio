import { contextBridge, ipcRenderer } from "electron";
import type { Studio } from "../shared/studio";

function invoke<K extends keyof Studio>(
  method: K,
  ...args: Parameters<Studio[K]>
): ReturnType<Studio[K]> {
  return ipcRenderer.invoke("studio", { method, data: args[0] }) as ReturnType<Studio[K]>;
}

const studio: Studio = {
  config: () => invoke("config"),
  enableOffline: (confirmation) => invoke("enableOffline", confirmation),
  rollouts: () => invoke("rollouts"),
  open: (request) => invoke("open", request),
  entry: (request) => invoke("entry", request),
  backups: (request) => invoke("backups", request),
  createBackup: (request) => invoke("createBackup", request),
  save: (request) => invoke("save", request),
  restore: (request) => invoke("restore", request),
};
contextBridge.exposeInMainWorld("studio", studio);
