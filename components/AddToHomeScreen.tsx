"use client";

import { useEffect, useState } from "react";
import { PWA_DISMISS_KEY } from "@/lib/store";
import { Mascot } from "./Mascot";

/** One dismissible banner. This is what makes it feel like an app. */
export function AddToHomeScreen() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    try {
      if (localStorage.getItem(PWA_DISMISS_KEY)) return;
    } catch { return; }
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      // iOS Safari
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    const iOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    if (!standalone && iOS) {
      const t = setTimeout(() => setShow(true), 2500);
      return () => clearTimeout(t);
    }
  }, []);

  if (!show) return null;

  const dismiss = () => {
    setShow(false);
    try { localStorage.setItem(PWA_DISMISS_KEY, "1"); } catch {}
  };

  return (
    <div
      className="fixed inset-x-3 z-40 anim-tab"
      style={{ bottom: "calc(var(--tabbar-h) + env(safe-area-inset-bottom, 0px) + 10px)" }}
    >
      <div className="flex items-center gap-3 rounded-[16px] bg-fill p-3 pr-2">
        <Mascot size={40} />
        <p className="t-meta flex-1 leading-snug">
          <span className="text-text">Put this on your home screen.</span> Share → Add to Home Screen.
        </p>
        <button type="button" onClick={dismiss} className="btn-tertiary shrink-0 px-2">
          Got it
        </button>
      </div>
    </div>
  );
}
