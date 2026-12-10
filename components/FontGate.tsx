"use client";

import { useEffect } from "react";

/**
 * Stamps `data-fonts="ready"` on <html> once the wood type has actually
 * loaded. Until then the marquee shows only its bottom layer, so a slow
 * font paints one brass serif instead of two misaligned ones.
 * After four seconds we stop waiting and mark it "fallback" for good.
 */
const FACES = ['1em "Rye"'];

export function fontsReady(): Promise<boolean> {
  if (typeof document === "undefined" || !document.fonts?.load) return Promise.resolve(false);
  const loads = Promise.all(FACES.map((f) => document.fonts.load(f))).then(
    (sets) => sets.every((s) => s.length > 0),
    () => false,
  );
  const timeout = new Promise<boolean>((r) => setTimeout(() => r(false), 4000));
  return Promise.race([loads, timeout]);
}

export function FontGate() {
  useEffect(() => {
    let alive = true;
    void fontsReady().then((ok) => {
      if (alive) document.documentElement.dataset.fonts = ok ? "ready" : "fallback";
    });
    return () => { alive = false; };
  }, []);
  return null;
}
