import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app";
import "./styles/studio.css";

const Page =
  import.meta.env.DEV && window.location.pathname === "/ui-library"
    ? lazy(async () => ({ default: (await import("./ui-library")).UiLibrary }))
    : App;

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <Suspense fallback={null}>
      <Page />
    </Suspense>
  </StrictMode>
);
