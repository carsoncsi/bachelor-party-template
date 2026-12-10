"use client";

import { useEffect, useRef, useState } from "react";
import { Marquee } from "./Marquee";

/**
 * The page title starts as 40px wood type inline in the content and, on
 * scroll, docks into a compact translucent bar as a small wide-face label.
 *
 * That one behaviour sells "Apple" harder than almost anything else here,
 * so it's built properly: the inline title fades as it leaves, the bar
 * fades in behind it, and the hairline only appears once docked.
 */
export function LargeTitle({
  title, trailing, children,
}: {
  title: string;
  trailing?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const sentinel = useRef<HTMLDivElement>(null);
  const [t, setT] = useState(0); // 0 = inline, 1 = fully docked

  useEffect(() => {
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const el = sentinel.current;
        if (!el) return;
        const top = el.getBoundingClientRect().top;
        // Cross-fade across the last 22px of travel under the 44px bar.
        const p = (44 - top) / 22;
        setT(Math.min(1, Math.max(0, p)));
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <>
      <header
        className="fixed inset-x-0 top-0 z-30"
        style={{
          height: "calc(var(--nav-h) + env(safe-area-inset-top, 0px))",
          paddingTop: "env(safe-area-inset-top, 0px)",
        }}
      >
        <div
          className="blur-bar absolute inset-0"
          style={{
            opacity: t,
            boxShadow: t > 0.9 ? "inset 0 -1px 0 0 rgba(245,233,208,0.14)" : "none",
            transition: "box-shadow 120ms linear",
          }}
        />
        <div className="relative mx-auto flex h-[var(--nav-h)] max-w-[560px] items-center gutter">
          <span
            className="pointer-events-none absolute inset-x-0 text-center font-wide text-[12px] font-bold uppercase tracking-[0.16em]"
            style={{ opacity: t }}
          >
            {title}
          </span>
          <span className="relative ml-auto">{trailing}</span>
        </div>
      </header>

      <div style={{ height: "calc(var(--nav-h) + env(safe-area-inset-top, 0px))" }} />

      <div className="gutter flex items-start justify-between gap-3 pt-1 pb-2">
        <h1 className="min-w-0 flex-1 text-center" style={{ opacity: 1 - t }}>
          <Marquee size={40} as="span">{title.toUpperCase()}</Marquee>
        </h1>
        {children}
      </div>
      <div ref={sentinel} aria-hidden />
    </>
  );
}
