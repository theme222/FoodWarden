import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { App } from "./app/App";
import "./index.css";

// Warm Thai font faces early so switching EN -> TH never flashes missing glyphs.
void Promise.allSettled([
  document.fonts?.load('400 16px "IBM Plex Sans Thai Looped"', "ก"),
  document.fonts?.load('600 16px "IBM Plex Sans Thai Looped"', "ก"),
  document.fonts?.load('700 16px "IBM Plex Sans Thai Looped"', "ก"),
]);

const root = document.getElementById("root");
if (!root) throw new Error("Dashboard root is missing");
createRoot(root).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
