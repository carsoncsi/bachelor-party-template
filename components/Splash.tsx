"use client";

import { useEffect, useState } from "react";
import { Marquee } from "./Marquee";
import { fontsReady } from "./FontGate";
import { MASCOT_SRC } from "./Mascot";
import { SITE } from "@/lib/site";

/**
 * The opener. Every real page load — a tap on the link, a launch from the
 * home screen — gets two seconds of wood type before the app. Tab switches
 * don't remount the layout, so it never replays mid-session.
 *
 * Timeline: cover the page immediately (this also hides the skeleton) →
 * wait for the wood type, up to 0.7s → the three lines and the spinning
 * hat all stamp in together → hold → fade at 1.5s → unmount at 1.8s.
 * Worst case with a cold font cache is 2.5s end to end; keep it under three.
 * The three lines are SITE.splash in lib/site.ts.
 */
const HOLD_MS = 1500;
const OUT_MS = 300;

export function Splash() {
  const [phase, setPhase] = useState<"cover" | "go" | "out" | "gone">("cover");

  useEffect(() => {
    let alive = true;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const wait = Promise.race([fontsReady(), new Promise<boolean>((r) => timers.push(setTimeout(() => r(false), 700)))]);
    void wait.then(() => {
      if (!alive) return;
      setPhase("go");
      timers.push(setTimeout(() => setPhase("out"), HOLD_MS));
      timers.push(setTimeout(() => setPhase("gone"), HOLD_MS + OUT_MS));
    });
    return () => { alive = false; timers.forEach(clearTimeout); };
  }, []);

  if (phase === "gone") return null;

  return (
    <div
      className="splash"
      aria-hidden
      data-go={phase === "go" || phase === "out" ? "" : undefined}
      data-out={phase === "out" ? "" : undefined}
    >
      <div className="splash-line"><Marquee size={44}>{SITE.splash[0]}</Marquee></div>
      <div className="splash-line"><Marquee size={60}>{SITE.splash[1]}</Marquee></div>
      <div className="splash-line"><Marquee size={60}>{SITE.splash[2]}</Marquee></div>
      <div className="splash-face">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={MASCOT_SRC} alt="" />
      </div>
    </div>
  );
}
