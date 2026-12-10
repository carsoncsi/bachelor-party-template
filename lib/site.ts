/**
 * The branding that has to exist before the database is read: the browser
 * tab, the home-screen icon label, the opening splash, the WANTED poster.
 *
 * Everything else (the trip, the people, the places, the schedule, the
 * money) lives in the database, with `lib/mock-data.ts` as the local copy.
 * SETUP-GUIDE.md walks through filling in both.
 */
export const SITE = {
  /** Browser tab, home-screen app name, Venmo note prefix. Keep it clean. */
  name: "The Bachelor Party",
  /** Under the icon on a phone's home screen. 12 characters or fewer. */
  shortName: "Bach Party",
  /** Shows in link previews. */
  description: "Where to be, who's landing, what you owe.",

  /**
   * The two-second opener on every page load. Three short lines, ALL CAPS,
   * set in the wood type. The middle and last lines run bigger, so keep
   * them to one or two words. Swear words welcome; it's his party.
   */
  splash: ["THE GROOM'S", "LAST", "RIDE"] as [string, string, string],

  /** The WANTED poster that fills every empty screen. */
  wanted: {
    label: "The Groom",
    lastSeen: "Last seen · downtown",
  },
} as const;
