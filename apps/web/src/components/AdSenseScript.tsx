"use client";

import { useEffect, useState } from "react";
import Script from "next/script";
import { usePathname } from "next/navigation";
import { ADSENSE_CLIENT, shouldLoadAdSense } from "@/lib/adsense";

/**
 * Load the network once on allowlisted content routes, and never on 404 or
 * `noindex` screens (for example, an unknown `/hotels/<slug>` or empty archive
 * month on `/crowd-calendar`).
 */
export function AdSenseScript() {
  const pathname = usePathname();
  const [eligible, setEligible] = useState(false);

  useEffect(() => {
    if (!shouldLoadAdSense(pathname)) {
      setEligible(false);
      return;
    }
    const isNotFound = Boolean(document.querySelector('main[data-not-found="true"]'));
    const hasNoIndex = Boolean(
      document.querySelector('meta[name="robots"][content*="noindex" i]')
    );
    setEligible(!isNotFound && !hasNoIndex);
  }, [pathname]);

  if (!eligible) return null;

  return (
    <Script
      id="ratecoaster-adsense"
      async
      strategy="afterInteractive"
      crossOrigin="anonymous"
      src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`}
    />
  );
}
