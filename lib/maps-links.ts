import type { Place } from "./types";

/**
 * Universal links — they open the native app if it's installed, web if not.
 * No UA sniffing to pick a target; the user picks. We only reorder the sheet.
 *
 * This is the feature most likely to silently not work. Test on a real
 * iPhone AND a real Android before the link goes in the group chat.
 */

export function appleMapsUrl(place: Pick<Place, "address">): string {
  return `https://maps.apple.com/?daddr=${encodeURIComponent(place.address)}&dirflg=d`;
}

export function googleMapsUrl(place: Pick<Place, "address" | "placeId">): string {
  const params = new URLSearchParams({
    api: "1",
    destination: place.address,
  });
  // Resolves to the exact business instead of fuzzy-matching the address.
  // Absent for the Airbnb, which isn't a Places entry — address only.
  if (place.placeId) params.set("destination_place_id", place.placeId);
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

export function uberUrl(place: Pick<Place, "lat" | "lng" | "name">): string {
  /* Built by hand rather than with URLSearchParams: Uber documents literal
     square brackets in these keys, and URLSearchParams percent-encodes them.
     Both decode the same, but this matches the published format exactly. */
  const q = [
    "action=setPickup",
    `dropoff[latitude]=${encodeURIComponent(place.lat)}`,
    `dropoff[longitude]=${encodeURIComponent(place.lng)}`,
    `dropoff[nickname]=${encodeURIComponent(place.name)}`,
  ].join("&");
  return `https://m.uber.com/ul/?${q}`;
}

/** Apple first on iOS, Google first on Android. */
export function isIOS(): boolean {
  if (typeof navigator === "undefined") return false;
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    // iPadOS 13+ reports as Mac; touch points give it away.
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Safari without a user gesture, or an insecure origin.
    try {
      const el = document.createElement("textarea");
      el.value = text;
      el.setAttribute("readonly", "");
      el.style.cssText = "position:absolute;left:-9999px";
      document.body.appendChild(el);
      el.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(el);
      return ok;
    } catch {
      return false;
    }
  }
}

export function telUrl(phone: string) { return `tel:${phone}`; }
export function smsUrl(phone: string) { return `sms:${phone}`; }
