"use client";

import Link from "next/link";
import { Chevron } from "./Icons";

/**
 * The workhorses. Nearly every screen is grouped rows, so the inset
 * separators, 44px heights and press states are solved once here.
 */

export function Group({
  header, footer, children, className = "",
}: {
  header?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={className}>
      {header ? <h2 className="group-header">{header}</h2> : null}
      <div className="group">{children}</div>
      {footer ? <p className="t-caption px-1 pt-2">{footer}</p> : null}
    </section>
  );
}

type RowProps = {
  children: React.ReactNode;
  /** Pushes the separator in past a leading thumb. */
  sepInset?: number;
  className?: string;
  style?: React.CSSProperties;
};

export function Row({ children, sepInset = 16, className = "", style }: RowProps) {
  return (
    <div className={`row ${className}`} style={{ ["--sep-inset" as string]: `${sepInset}px`, ...style }}>
      {children}
    </div>
  );
}

export function RowLink({
  href, onClick, children, sepInset = 16, className = "", chevron = true,
}: RowProps & { href?: string; onClick?: () => void; chevron?: boolean }) {
  const inner = (
    <>
      {children}
      {chevron ? <Chevron className="chevron ml-auto" /> : null}
    </>
  );
  const style = { ["--sep-inset" as string]: `${sepInset}px` };

  if (href) {
    return (
      <Link href={href} className={`row row-tap ${className}`} style={style}>
        {inner}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} className={`row row-tap ${className}`} style={style}>
      {inner}
    </button>
  );
}

/** A label/value row — the most common shape in the whole app. */
export function ValueRow({
  label, value, valueClass = "", sepInset = 16, mono = true,
}: {
  label: React.ReactNode;
  value: React.ReactNode;
  valueClass?: string;
  sepInset?: number;
  mono?: boolean;
}) {
  return (
    <Row sepInset={sepInset}>
      <span className="t-row">{label}</span>
      <span className={`ml-auto t-row ${mono ? "tnum" : ""} ${valueClass}`}>{value}</span>
    </Row>
  );
}
