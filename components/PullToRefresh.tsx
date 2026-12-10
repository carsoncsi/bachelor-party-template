"use client";

import { useEffect, useRef, useState } from "react";
import { Mascot } from "./Mascot";
import { useTrip } from "@/lib/store";

const THRESHOLD = 72;
const MAX = 120;

/**
 * The one people hit over and over — so the mascot lives here.
 * His head rotates in proportion to the pull, then spins while loading.
 */
export function PullToRefresh({ children }: { children: React.ReactNode }) {
  const { refresh, refreshing } = useTrip();
  const [pull, setPull] = useState(0);
  /* `dragging` is state, not a ref: the transition style is read during
     render, and a ref read there is not safe to observe. */
  const [dragging, setDragging] = useState(false);
  const startY = useRef<number | null>(null);
  const active = useRef(false);

  useEffect(() => {
    const onStart = (e: TouchEvent) => {
      if (window.scrollY > 0 || document.documentElement.dataset.sheetOpen) return;
      startY.current = e.touches[0].clientY;
      active.current = false;
      setDragging(true);
    };
    const onMove = (e: TouchEvent) => {
      if (startY.current == null) return;
      const dy = e.touches[0].clientY - startY.current;
      if (dy <= 0) { setPull(0); return; }
      if (window.scrollY > 0) { startY.current = null; setPull(0); setDragging(false); return; }
      active.current = true;
      if (e.cancelable) e.preventDefault();
      // Rubber band: the last of the pull costs more than the first.
      setPull(Math.min(MAX, dy * 0.55));
    };
    const onEnd = () => {
      if (active.current && pull >= THRESHOLD) refresh();
      startY.current = null;
      active.current = false;
      setDragging(false);
      setPull(0);
    };
    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: false });
    window.addEventListener("touchend", onEnd, { passive: true });
    window.addEventListener("touchcancel", onEnd, { passive: true });
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", onEnd);
    };
  }, [pull, refresh]);

  const showing = pull > 0 || refreshing;
  const offset = refreshing ? THRESHOLD * 0.7 : pull;

  return (
    <>
      <div
        aria-hidden={!showing}
        className="pointer-events-none fixed inset-x-0 z-20 flex justify-center"
        style={{
          top: "calc(env(safe-area-inset-top, 0px) + 46px)",
          opacity: showing ? Math.min(1, offset / 40) : 0,
          transform: `translateY(${Math.max(0, offset - 44)}px)`,
          transition: dragging ? "none" : "transform 260ms cubic-bezier(.32,.72,0,1), opacity 200ms",
        }}
      >
        <Mascot size={40} spin={refreshing} rotate={(pull / MAX) * 360} />
      </div>

      {/* `transform: none` at rest is load-bearing: a transformed ancestor
          becomes the containing block for its position:fixed descendants,
          which would break the docking header and the sticky Crew button. */}
      <div
        style={{
          transform: offset > 0 ? `translateY(${offset}px)` : "none",
          transition: dragging ? "none" : "transform 260ms cubic-bezier(.32,.72,0,1)",
        }}
      >
        {children}
      </div>
    </>
  );
}
