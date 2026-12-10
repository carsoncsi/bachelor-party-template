"use client";

import { useLayoutEffect, useRef, useState } from "react";

/**
 * Wood type. Rye drawn twice: the face (brass) over a shade (rodeo red),
 * offset in app/globals.css. The face layer stays hidden until FontGate
 * confirms the font loaded.
 *
 * `size` is the intended font size; the marquee shrinks itself to fit its
 * container so "$1,332.52" and "WHO'S THIS?" never run off a phone.
 */
export function Marquee({
  children, size, tone = "brass", className = "", as: Tag = "span",
}: {
  children: string;
  size: number;
  tone?: "brass" | "ink";
  className?: string;
  as?: "span" | "h1" | "h2" | "p";
}) {
  const ref = useRef<HTMLElement>(null);
  const [scale, setScale] = useState(1);

  useLayoutEffect(() => {
    const el = ref.current;
    const parent = el?.parentElement;
    if (!el || !parent) return;

    const fit = () => {
      // Measure at the intended size, then shrink to the container.
      el.style.fontSize = `${size}px`;
      const room = parent.clientWidth;
      const need = el.scrollWidth;
      setScale(need > room && need > 0 ? Math.max(0.5, room / need) : 1);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(parent);
    // Fallback → Rye swaps the metrics; measure again when it lands.
    const onFonts = () => fit();
    document.fonts?.addEventListener?.("loadingdone", onFonts);
    return () => {
      ro.disconnect();
      document.fonts?.removeEventListener?.("loadingdone", onFonts);
    };
  }, [children, size]);

  return (
    <Tag
      ref={ref as React.RefObject<HTMLHeadingElement & HTMLSpanElement & HTMLParagraphElement>}
      className={`marquee ${tone === "ink" ? "marquee-ink" : ""} ${className}`}
      style={{ fontSize: Math.round(size * scale * 100) / 100 }}
    >
      {children}
      <span aria-hidden className="marquee-fill">{children}</span>
    </Tag>
  );
}
