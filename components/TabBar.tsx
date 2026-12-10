"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconCrew, IconHome, IconMoney, IconPlan, IconStays } from "./Icons";

const TABS = [
  { href: "/home",  label: "Home",  Icon: IconHome },
  { href: "/plan",  label: "Plan",  Icon: IconPlan },
  { href: "/stays", label: "Stays", Icon: IconStays },
  { href: "/crew",  label: "Crew",  Icon: IconCrew },
  { href: "/money", label: "Money", Icon: IconMoney },
] as const;

/** 49px + safe area, the bar in deep brown, brass for where you are. */
export function TabBar() {
  const pathname = usePathname();
  return (
    <nav
      className="blur-bar hairline-top fixed inset-x-0 bottom-0 z-40 safe-b"
      aria-label="Sections"
    >
      <ul className="mx-auto flex h-[49px] max-w-[560px]">
        {TABS.map(({ href, label, Icon }) => {
          const active = pathname === href || pathname.startsWith(href + "/");
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                scroll={false}
                aria-current={active ? "page" : undefined}
                className="flex h-full flex-col items-center justify-center gap-[3px] transition-colors"
                style={{ color: active ? "var(--accent)" : "var(--text-3)" }}
              >
                <Icon size={23} />
                <span className="font-wide text-[9px] font-bold uppercase leading-none tracking-[0.14em]">{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
