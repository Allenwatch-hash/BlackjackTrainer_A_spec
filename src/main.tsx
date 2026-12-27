import React from "react";
import ReactDOM from "react-dom/client";
import Root from "./ui/Root";
import "./ui/styles.css";
import "./ui/strategy-chart.css";

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  // A newer version has taken over: reload once to show it. Progress is already saved.
  if (navigator.serviceWorker.controller) {
    navigator.serviceWorker.addEventListener("controllerchange", () => window.location.reload(), { once: true });
  }
  window.addEventListener("load", () => {
    void navigator.serviceWorker.register("./sw.js");
  });
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <Root />
  </React.StrictMode>,
);
