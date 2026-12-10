"use client";

import { useTrip } from "@/lib/store";
import { Mascot } from "./Mascot";
import { Marquee } from "./Marquee";

/**
 * The entire identity system: one link in the group chat, one tap, done.
 * Stored in localStorage. `not you?` on Home reopens it.
 */
export function NamePicker({
  open, onClose, dismissable = false,
}: { open: boolean; onClose?: () => void; dismissable?: boolean }) {
  const { payload, setMe, meId } = useTrip();
  if (!open || !payload) return null;

  const people = payload.people.slice().sort((a, b) => a.sortOrder - b.sortOrder);

  return (
    <div className="fixed inset-0 z-[70] flex flex-col bg-bg anim-tab">
      <div className="flex flex-1 flex-col justify-center gutter pb-10">
        <div className="mx-auto w-full max-w-[420px] text-center">
          <Mascot size={64} className="mb-5" />
          <h1><Marquee size={38}>WHO&rsquo;S THIS?</Marquee></h1>
          <p className="t-meta pt-2 pb-7">
            One tap. We&rsquo;ll remember on this phone so your number&rsquo;s always up top.
          </p>

          <div className="grid grid-cols-2 gap-2.5">
            {people.map((p) => {
              const selected = p.id === meId;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => { setMe(p.id); onClose?.(); }}
                  className="press-card flex h-[58px] items-center justify-center rounded-[14px] font-wide text-[15px] transition-colors"
                  style={{
                    background: selected ? "var(--accent-tint)" : "var(--fill)",
                    color: selected ? "var(--accent)" : "var(--text)",
                    boxShadow: selected ? "inset 0 0 0 1.5px var(--accent)" : "none",
                  }}
                >
                  {p.name}
                  {p.isGroom ? <span className="ml-1.5 text-[13px] text-text-2">groom</span> : null}
                </button>
              );
            })}
          </div>

          {dismissable ? (
            <button type="button" onClick={onClose} className="btn-tertiary mt-7 w-full justify-center">
              Never mind
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
