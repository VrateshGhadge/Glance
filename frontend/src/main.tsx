import { lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./index.css";

const Agentation = import.meta.env.DEV
  ? lazy(() => import("agentation").then(({ Agentation }) => ({ default: Agentation })))
  : null;

createRoot(document.getElementById("root")!).render(
  <>
    <App />
    {Agentation && (
      <Suspense fallback={null}>
        <Agentation />
      </Suspense>
    )}
  </>,
);
