"use client";

/** Form rows that keep the grouped-list look. Native controls, styled down. */

export function FieldRow({
  label, children, sepInset = 16,
}: { label: string; children: React.ReactNode; sepInset?: number }) {
  return (
    <label className="row" style={{ ["--sep-inset" as string]: `${sepInset}px` }}>
      <span className="w-[104px] shrink-0 t-row">{label}</span>
      <span className="ml-auto flex min-w-0 flex-1 justify-end">{children}</span>
    </label>
  );
}

const input =
  "w-full bg-transparent text-right text-[17px] text-text placeholder:text-text-2 focus:outline-none";

export function TextField(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${input} ${props.className ?? ""}`} />;
}

export function SelectField({
  children, ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...props}
      className={`bg-transparent text-right text-[17px] text-accent focus:outline-none ${props.className ?? ""}`}
    >
      {children}
    </select>
  );
}
