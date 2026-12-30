"use client";

import { useEffect } from "react";

/** Registers `public/sw.js`, with which the app can be installed. */
export function ServiceWorker() {
  useEffect(() => {
    if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch((error: unknown) => {
      console.warn("The service worker could not be registered", error);
    });
  }, []);
  return null;
}
