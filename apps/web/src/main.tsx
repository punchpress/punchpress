import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app";
import "./styles/studio.css";

const Page =
  import.meta.env.DEV && window.location.pathname === "/ui-library"
    ? lazy(async () => ({ default: (await import("./ui-library")).UiLibrary }))
    : App;

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("Root element #root was not found.");
}

createRoot(rootElement).render(
  <StrictMode>
    <Suspense fallback={null}>
      <Page />
    </Suspense>
  </StrictMode>
);
