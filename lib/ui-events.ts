/** Small cross-tree signals that aren't worth a context. */
export const OPEN_NAME_PICKER = "bp:open-name-picker";
export const TOAST = "bp:toast";

export function openNamePicker() {
  window.dispatchEvent(new Event(OPEN_NAME_PICKER));
}

/**
 * Toast from outside the tree. `TripProvider` wraps `ToastProvider`, so the
 * store can't reach `useToast()` — but it's the one place that has to tell you
 * a write didn't land.
 */
export function toastFromAnywhere(message: string) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<string>(TOAST, { detail: message }));
}
