"use client";

import { useSyncExternalStore } from "react";
import type { Place } from "@/lib/types";
import { appleMapsUrl, copyText, googleMapsUrl, isIOS, uberUrl } from "@/lib/maps-links";
import { ActionSheet } from "./Sheet";
import { useToast } from "./Toast";
import { IconCopy } from "./Icons";

/**
 * Tapping Directions opens a choice, not a guess.
 * Apple first on iOS, Google first on Android. All universal links, so they
 * open the native app if installed and the web if not.
 */
export function DirectionsSheet({
  place, open, onClose,
}: {
  place: Place;
  open: boolean;
  onClose: () => void;
}) {
  const toast = useToast();
  const ios = useIsIOS();

  const apple = { label: "Apple Maps", href: appleMapsUrl(place), trailing: "›" };
  const google = { label: "Google Maps", href: googleMapsUrl(place), trailing: "›" };
  const uber = { label: "Uber", href: uberUrl(place), trailing: "›" };
  const copy = {
    label: "Copy address",
    trailing: <IconCopy />,
    onClick: async () => {
      toast((await copyText(place.address)) ? "Address copied" : "Couldn't copy");
    },
  };

  return (
    <ActionSheet
      open={open}
      onClose={onClose}
      header={
        <div>
          <p className="t-row-strong">{place.name}</p>
          <p className="t-meta whitespace-pre-line">{place.address}</p>
        </div>
      }
      actions={ios ? [apple, google, uber, copy] : [google, apple, uber, copy]}
    />
  );
}

/** The platform never changes mid-session, so there is nothing to subscribe to. */
const noop = () => () => {};
function useIsIOS() {
  return useSyncExternalStore(noop, isIOS, () => true);
}

/**
 * The address text is independently tappable with a ⧉ affordance, so the
 * common case is one tap and never opens the sheet.
 */
export function CopyAddress({
  address, className = "", label,
}: { address: string; className?: string; label?: string }) {
  const toast = useToast();
  return (
    <button
      type="button"
      onClick={async () => toast((await copyText(address)) ? "Address copied" : "Couldn't copy")}
      className={`link inline-flex items-start gap-1.5 text-left ${className}`}
    >
      <span>{label ?? address}</span>
      <IconCopy className="mt-[3px] shrink-0" size={15} />
    </button>
  );
}
