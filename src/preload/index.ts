import { contextBridge, ipcRenderer } from "electron";
import { createStudio } from "../shared/bridge";

const studio = createStudio((request) => ipcRenderer.invoke("studio", request));
contextBridge.exposeInMainWorld("studio", studio);
