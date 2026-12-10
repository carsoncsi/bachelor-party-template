"use client";

import Image from "next/image";

/**
 * Photos on saddle — the discipline.
 * Locked aspect ratio, inset hairline, --fill behind, never a drop shadow.
 * The hairline is the fix that matters: it stops a bright sky or a white
 * wall from bleeding into the page and leaving a photo with no edge.
 */

const RATIO = { hero: "16 / 9", grid: "4 / 3", thumb: "1 / 1" } as const;
const RADIUS = { hero: "r-hero", grid: "r-grid", thumb: "r-thumb" } as const;

/* Neutral --fill-toned blur so a slow load isn't white-on-white.
   URL-encoded rather than base64 — no Buffer in the client bundle. */
const BLUR =
  "data:image/svg+xml;charset=utf-8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="6">' +
      '<rect width="8" height="6" fill="#3D2718"/></svg>',
  );

export function Photo({
  src, alt, kind = "hero", sizes, priority, className = "",
}: {
  src: string;
  alt: string;
  kind?: keyof typeof RATIO;
  sizes?: string;
  priority?: boolean;
  className?: string;
}) {
  return (
    <div
      className={`photo ${RADIUS[kind]} ${className}`}
      style={{ aspectRatio: RATIO[kind] }}
    >
      <Image
        src={src}
        alt={alt}
        fill
        sizes={sizes ?? (kind === "thumb" ? "64px" : kind === "grid" ? "50vw" : "100vw")}
        placeholder="blur"
        blurDataURL={BLUR}
        priority={priority}
      />
    </div>
  );
}
