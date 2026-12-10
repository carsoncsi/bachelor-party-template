"use client";

/** Segmented control — a brass knob slides over the tooled track. */
export function Segmented<T extends string>({
  options, value, onChange, className = "",
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  className?: string;
}) {
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  return (
    <div className={`relative flex rounded-[10px] bg-fill p-[3px] ${className}`} role="tablist"
      style={{ boxShadow: "inset 0 0 0 1px rgba(245,233,208,0.08)" }}>
      <div
        aria-hidden
        className="absolute top-[3px] bottom-[3px] rounded-[8px] bg-accent"
        style={{
          width: `calc((100% - 6px) / ${options.length})`,
          transform: `translateX(calc(${index} * 100%))`,
          transition: "transform 240ms cubic-bezier(.32,.72,0,1)",
        }}
      />
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={o.value === value}
          type="button"
          onClick={() => onChange(o.value)}
          className="relative z-10 min-w-0 flex-1 truncate py-[8px] text-center font-wide text-[11px] font-bold uppercase tracking-[0.06em] transition-colors"
          style={{ color: o.value === value ? "var(--on-accent)" : "var(--text-2)" }}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
