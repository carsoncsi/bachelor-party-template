"use client";

import { useState } from "react";
import { useTrip } from "@/lib/store";
import type { PlaceCategory } from "@/lib/types";
import { PlaceTile } from "./PlaceCard";

const FILTERS: { value: PlaceCategory; label: string }[] = [
  { value: "eat", label: "Eat" },
  { value: "drink", label: "Drink" },
  { value: "do", label: "Do" },
];

/** The places short list. Lives under the schedule on Plan — "lunch downtown"
 *  scrolls straight into where to have it. */
export function PlacesGrid() {
  const { payload } = useTrip();
  const [active, setActive] = useState<PlaceCategory | null>(null);
  const places = payload!.places.filter(
    (p) => (active ? p.category === active : ["eat", "drink", "do"].includes(p.category)),
  );

  return (
    <section className="pt-8">
      <h2 className="group-header">Places</h2>
      <div className="flex gap-2 pb-3">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            onClick={() => setActive(active === f.value ? null : f.value)}
            className="btn btn-secondary btn-sm"
            style={
              active === f.value
                ? { background: "var(--accent)", color: "var(--on-accent)", boxShadow: "none" }
                : undefined
            }
          >
            {f.label}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-5">
        {places.map((p) => (
          <PlaceTile key={p.id} place={p} />
        ))}
      </div>
    </section>
  );
}
