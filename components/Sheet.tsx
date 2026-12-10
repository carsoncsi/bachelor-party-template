"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

/**
 * Bottom sheet. 10px top corners, a 36×5 grabber, and the page behind
 * scales to 0.94 and dims — that scale-back is what makes it read as iOS
 * rather than as a modal.
 */
export function Sheet({
  open, onClose, title, children, footer,
}: {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const [mounted, setMounted] = useState(false);
  const [drag, setDrag] = useState(0);
  const [dragging, setDragging] = useState(false);
  const startY = useRef<number | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  /* React has no primitive for an exit animation: the sheet has to outlive
     `open === false` long enough to slide back down. Mount/unmount is exactly
     what this effect is for. */
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (open) setMounted(true);
    else {
      const t = setTimeout(() => setMounted(false), 260);
      return () => clearTimeout(t);
    }
  }, [open]);

  /* Scale the shell behind, and stop the page under the sheet from scrolling. */
  useEffect(() => {
    const root = document.documentElement;
    if (open) {
      root.dataset.sheetOpen = "1";
      const y = window.scrollY;
      document.body.style.position = "fixed";
      document.body.style.top = `-${y}px`;
      document.body.style.width = "100%";
      return () => {
        delete root.dataset.sheetOpen;
        document.body.style.position = "";
        document.body.style.top = "";
        document.body.style.width = "";
        window.scrollTo(0, y);
      };
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const onTouchStart = useCallback((e: React.TouchEvent) => {
    // Only drag from the top of the sheet, and only when it's scrolled to top.
    if ((panelRef.current?.scrollTop ?? 0) > 0) return;
    startY.current = e.touches[0].clientY;
    setDragging(true);
  }, []);

  const onTouchMove = useCallback((e: React.TouchEvent) => {
    if (startY.current == null) return;
    const dy = e.touches[0].clientY - startY.current;
    setDrag(dy > 0 ? dy : dy / 6); // resist upward
  }, []);

  const onTouchEnd = useCallback(() => {
    if (startY.current == null) return;
    startY.current = null;
    setDragging(false);
    if (drag > 110) onClose();
    setDrag(0);
  }, [drag, onClose]);

  if (!mounted) return null;

  /* Must portal out of #app-shell: that element gets a transform when a sheet
     opens, and a transformed ancestor becomes the containing block for its
     position:fixed descendants — which would scale and clip the sheet itself. */
  return createPortal(
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true">
      <button
        aria-label="Close"
        onClick={onClose}
        className="absolute inset-0 bg-black/55 anim-scrim"
        style={{ opacity: open ? Math.max(0, 1 - drag / 400) : 0, transition: open ? undefined : "opacity 220ms ease-out" }}
      />
      <div
        ref={panelRef}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        className={`absolute inset-x-0 bottom-0 max-h-[92svh] overflow-y-auto overscroll-contain sheet-panel ${open ? "anim-sheet" : ""}`}
        style={{
          borderTopLeftRadius: 10,
          borderTopRightRadius: 10,
          transform: `translateY(${open ? drag : 600}px)`,
          transition: dragging ? "none" : "transform 300ms cubic-bezier(.32,.72,0,1)",
          paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 16px)",
        }}
      >
        <div className="sticky top-0 z-10 bg-bg-deep pt-2.5 pb-1">
          <div className="mx-auto h-[5px] w-9 rounded-full bg-[rgba(245,233,208,0.25)]" />
          {title ? (
            <div className="gutter pt-3 pb-2">
              {typeof title === "string" ? <h2 className="t-card-title text-center">{title}</h2> : title}
            </div>
          ) : null}
        </div>
        <div className="gutter pb-2">{children}</div>
        {footer ? <div className="gutter pt-2">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
}

/** iOS action sheet — a stack of choices plus a Cancel pill. */
export function ActionSheet({
  open, onClose, header, actions, cancelLabel = "Cancel",
}: {
  open: boolean;
  onClose: () => void;
  header?: React.ReactNode;
  actions: { label: string; href?: string; onClick?: () => void; trailing?: React.ReactNode; danger?: boolean }[];
  cancelLabel?: string;
}) {
  return (
    <Sheet open={open} onClose={onClose}>
      {header ? <div className="pb-3 pt-1">{header}</div> : null}
      <div className="group">
        {actions.map((a) =>
          a.href ? (
            <a
              key={a.label}
              href={a.href}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onClose}
              className="row row-tap"
            >
              <span className={`t-row ${a.danger ? "text-unpaid" : "text-accent"}`}>{a.label}</span>
              <span className="ml-auto text-text-2">{a.trailing}</span>
            </a>
          ) : (
            <button
              key={a.label}
              type="button"
              onClick={() => { a.onClick?.(); onClose(); }}
              className="row row-tap"
            >
              <span className={`t-row ${a.danger ? "text-unpaid" : "text-accent"}`}>{a.label}</span>
              <span className="ml-auto text-text-2">{a.trailing}</span>
            </button>
          ),
        )}
      </div>
      <button type="button" onClick={onClose} className="btn btn-secondary w-full mt-3">
        {cancelLabel}
      </button>
    </Sheet>
  );
}
