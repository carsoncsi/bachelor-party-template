"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { TOAST } from "@/lib/ui-events";

const Ctx = createContext<(msg: string) => void>(() => {});
export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [msg, setMsg] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback((m: string) => {
    setMsg(m);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(null), 2000);
  }, []);

  /* TripProvider wraps this one, so the store can't call `show` directly.
     It emits an event instead — see lib/ui-events.ts. */
  useEffect(() => {
    const onEvent = (e: Event) => show((e as CustomEvent<string>).detail);
    window.addEventListener(TOAST, onEvent);
    return () => window.removeEventListener(TOAST, onEvent);
  }, [show]);

  return (
    <Ctx.Provider value={show}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 z-[60] flex justify-center px-4"
        style={{ bottom: "calc(var(--tabbar-h) + env(safe-area-inset-bottom, 0px) + 16px)" }}
      >
        {msg ? (
          <div className="anim-tab rounded-full bg-kraft px-4 py-2.5 font-wide text-[12px] font-bold uppercase tracking-[0.08em] text-kraft-ink shadow-lg">
            {msg}
          </div>
        ) : null}
      </div>
    </Ctx.Provider>
  );
}
