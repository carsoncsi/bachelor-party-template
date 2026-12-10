"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { TabBar } from "@/components/TabBar";
import { PullToRefresh } from "@/components/PullToRefresh";
import { NamePicker } from "@/components/NamePicker";
import { AddToHomeScreen } from "@/components/AddToHomeScreen";
import { HomeSkeleton } from "@/components/Skeleton";
import { useTrip } from "@/lib/store";
import { OPEN_NAME_PICKER } from "@/lib/ui-events";

/** Scroll position is preserved per tab. */
const positions = new Map<string, number>();

function ScrollMemory({ pathname }: { pathname: string }) {
  useEffect(() => {
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    window.scrollTo(0, positions.get(pathname) ?? 0);
    const onScroll = () => positions.set(pathname, window.scrollY);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [pathname]);
  return null;
}

export default function TabsLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { ready, meId, refreshing, payload } = useTrip();
  const [pickerOpen, setPickerOpen] = useState(false);
  const announced = useRef(false);

  /* First visit: the name picker, before anything else. */
  useEffect(() => {
    if (ready && !meId && !announced.current) {
      announced.current = true;
      setPickerOpen(true);
    }
  }, [ready, meId]);

  if (!ready || !payload) {
    return (
      <main className="mx-auto min-h-svh max-w-[560px]">
        <HomeSkeleton />
      </main>
    );
  }

  return (
    <>
      <div id="app-shell" className="min-h-svh">
        <ScrollMemory pathname={pathname} />
        <PullToRefresh>
          <main key={pathname} className="anim-tab mx-auto max-w-[560px] tab-scroll">
            {children}
          </main>
        </PullToRefresh>
        {refreshing ? <div className="refresh-line" aria-hidden /> : null}
        <OfflineNote />
        <TabBar />
        <AddToHomeScreen />
      </div>

      <NamePicker
        open={pickerOpen}
        dismissable={!!meId}
        onClose={() => setPickerOpen(false)}
      />
      <NamePickerBridge onOpen={() => setPickerOpen(true)} />
    </>
  );
}

/**
 * Bad wifi is the normal case at 11pm in a bar. Keep showing cached data and
 * say when it's from, rather than throwing an error at someone.
 */
function OfflineNote() {
  const { offline, lastUpdated } = useTrip();
  const [online, setOnline] = useState(true);

  useEffect(() => {
    const sync = () => setOnline(navigator.onLine);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);

  if (online && !offline) return null;
  return (
    <p
      className="fixed inset-x-0 z-30 text-center t-caption"
      style={{ bottom: "calc(var(--tabbar-h) + env(safe-area-inset-bottom, 0px) + 8px)" }}
    >
      Offline · last updated{" "}
      {lastUpdated?.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}
    </p>
  );
}

/**
 * `not you?` lives in the Home header, which is inside `children`.
 * Rather than thread a callback down, it dispatches an event.
 */
function NamePickerBridge({ onOpen }: { onOpen: () => void }) {
  useEffect(() => {
    const h = () => onOpen();
    window.addEventListener(OPEN_NAME_PICKER, h);
    return () => window.removeEventListener(OPEN_NAME_PICKER, h);
  }, [onOpen]);
  return null;
}
