"use client";

import { tripDestination, useTripLink } from "./TripTools";

import { usePathname } from "next/navigation";

export function PrimaryNavigation({ items }: { items: readonly { href: string; label: string }[] }) {
  const link = useTripLink();
  const pathname = usePathname();
  function active(href: string) { return href === "/" ? pathname === "/" : pathname.startsWith(href); }
  return <nav className="nav refresh-navigation" aria-label="Primary navigation">
    {items.map((item) => <a key={item.href} href={tripDestination(item.href,link)} aria-current={active(item.href) ? "page" : undefined}>{item.label}</a>)}
  </nav>;
}
