import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.tsx";
import { reloadOnUpdate } from "./pwa-update";

if ("serviceWorker" in navigator) reloadOnUpdate(navigator.serviceWorker, () => location.reload());

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
