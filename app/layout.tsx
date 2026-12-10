import type { Metadata, Viewport } from "next";
import "./globals.css";
import { TripProvider } from "@/lib/store";
import { ToastProvider } from "@/components/Toast";
import { FontGate } from "@/components/FontGate";
import { Splash } from "@/components/Splash";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: SITE.name,
  description: SITE.description,
  applicationName: SITE.name,
  appleWebApp: {
    capable: true,
    title: SITE.shortName,
    statusBarStyle: "black-translucent", // the saddle runs under the status bar
  },
  formatDetection: { telephone: false },
  other: {
    /* Next emits the standardised `mobile-web-app-capable`. Older iOS keys
       off the apple- prefixed one for standalone display, so send both. */
    "apple-mobile-web-app-capable": "yes",
  },
  // One unguessable URL, shared in the group chat. Keep it out of search.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",          // so env(safe-area-inset-*) is non-zero
  themeColor: "#2A1A12",
  colorScheme: "dark",           // one look. no toggle.
  // Zoom stays enabled on purpose — blocking it fails accessibility.
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        {/* Google Fonts, free on any domain: Rye is the wood type,
            Lexend Exa (a wide sans) carries the labels. Swapping either is
            this link plus the --font-* tokens in app/globals.css. */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font -- App Router root layout: loads on every page */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Lexend+Exa:wght@300;400;700&family=Rye&display=swap"
        />
      </head>
      <body>
        <FontGate />
        {/* Outside #app-shell on purpose — that element transforms when a
            sheet opens, and a transformed ancestor captures position:fixed. */}
        <Splash />
        <TripProvider>
          <ToastProvider>{children}</ToastProvider>
        </TripProvider>
      </body>
    </html>
  );
}
