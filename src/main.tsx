import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";

createRoot(document.getElementById("root")!).render(<App />);

// Fade out the inline splash from index.html once React has painted.
// If auth is still loading, LoadingScreen (identical markup) is underneath,
// so the handoff is seamless. A short minimum display avoids a flicker
// when the bundle is cached and mounts almost instantly.
const splash = document.getElementById("lb-splash");
if (splash) {
  const MIN_DISPLAY_MS = 350;
  const wait = Math.max(0, MIN_DISPLAY_MS - performance.now());
  window.setTimeout(() => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        splash.classList.add("lb-splash-hide");
        window.setTimeout(() => {
          splash.remove();
          document.documentElement.classList.remove("lb-dark");
        }, 400);
      });
    });
  }, wait);
}
