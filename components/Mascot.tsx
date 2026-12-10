"use client";

/**
 * The bit: the groom's face, placed where it'll actually get seen. The
 * splash, the pull-to-refresh spinner, the loading state, and the WANTED
 * poster on every empty screen.
 *
 * Ships as a placeholder hat (public/mascot.svg). The real thing is a
 * transparent cut-out of the groom, ideally in a hat, squared to 512px with
 * no circle mask: save it as public/mascot.png and change MASCOT_SRC below.
 * Nothing else moves. SETUP-GUIDE.md step 6.
 */
import { Marquee } from "./Marquee";
import { SITE } from "@/lib/site";

export const MASCOT_SRC = "/mascot.svg";

export function Mascot({
  size = 64, rotate = 0, spin = false, className = "",
}: { size?: number; rotate?: number; spin?: boolean; className?: string }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center ${className}`}
      style={{ width: size, height: size }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={MASCOT_SRC}
        alt=""
        aria-hidden
        width={size}
        height={size}
        className={spin ? "anim-spin" : undefined}
        style={{
          width: size, height: size, objectFit: "contain",
          transform: spin ? undefined : `rotate(${rotate}deg)`,
        }}
      />
    </span>
  );
}

/** The hat, spinning. */
export function Spinner({ size = 44 }: { size?: number }) {
  return (
    <span role="status" aria-label="Loading">
      <Mascot size={size} spin />
    </span>
  );
}

/** Every empty state is a WANTED poster. That's the screenshot. */
export function EmptyState({
  children, action,
}: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center px-4 py-6 text-center">
      <div className="wanted">
        <Marquee size={36} tone="ink">WANTED</Marquee>
        <span className="wanted-face">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={MASCOT_SRC} alt="" aria-hidden />
        </span>
        <p className="wanted-label">{SITE.wanted.label}</p>
        <p className="wanted-sub">{SITE.wanted.lastSeen}</p>
        <p className="wanted-msg">{children}</p>
        {action ? <div className="pt-3">{action}</div> : null}
      </div>
    </div>
  );
}
