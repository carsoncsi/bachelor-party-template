"use client";

import type { TripClock } from "@/lib/trip-time";
import { Marquee } from "./Marquee";

/**
 * The hero. The number in wood type, the unit in the wide face.
 * Inside 48 hours it switches to hours; on the day it reads TODAY.
 */
export function Countdown({ clock }: { clock: TripClock }) {
  if (clock.daysOut === 0) {
    return (
      <div className="pt-7 pb-2 text-center">
        <Marquee size={72} as="p">TODAY</Marquee>
      </div>
    );
  }
  const useHours = clock.hoursOut < 48;
  const n = useHours ? clock.hoursOut : clock.daysOut;
  return (
    <div className="pt-6 pb-2 text-center">
      <Marquee size={120} as="p">{String(n)}</Marquee>
      <p className="t-countdown-label pt-2">
        {useHours ? (n === 1 ? "hour out" : "hours out") : n === 1 ? "day out" : "days out"}
      </p>
    </div>
  );
}
