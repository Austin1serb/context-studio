import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./styles.css";

if (import.meta.env.DEV && import.meta.env.MODE === "browser") {
  window.studio = (await import("./browser")).createBrowserStudio();
}

const root = document.getElementById("root");
if (root) createRoot(root).render(<App />);
