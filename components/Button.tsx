"use client";

type Variant = "primary" | "secondary";

export function Pill({
  variant = "primary", size = "md", on = false, className = "", ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant; size?: "md" | "sm"; on?: boolean;
}) {
  const base = on ? "btn-on" : variant === "primary" ? "btn-primary" : "btn-secondary";
  return <button type="button" className={`btn ${base} ${size === "sm" ? "btn-sm" : ""} ${className}`} {...rest} />;
}

export function PillLink({
  variant = "primary", size = "md", className = "", ...rest
}: React.AnchorHTMLAttributes<HTMLAnchorElement> & {
  variant?: Variant; size?: "md" | "sm";
}) {
  const base = variant === "primary" ? "btn-primary" : "btn-secondary";
  return <a className={`btn ${base} ${size === "sm" ? "btn-sm" : ""} ${className}`} {...rest} />;
}
