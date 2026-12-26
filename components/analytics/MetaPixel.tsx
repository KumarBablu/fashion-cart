"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import Script from "next/script";
import {
  META_PIXEL_ID,
  flushPixelQueue,
  hasAnalyticsConsent,
  isSensitiveRoute,
  trackPageView,
} from "@/lib/pixel";

export default function MetaPixel() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const isFirstRender = useRef(true);
  const [consented, setConsented] = useState(false);

  useEffect(() => {
    setConsented(hasAnalyticsConsent());
    const handler = (ev: Event) => {
      const detail = (ev as CustomEvent<{ granted?: boolean }>).detail;
      setConsented(Boolean(detail?.granted));
    };
    window.addEventListener("jyomera:consent-change", handler);
    return () => window.removeEventListener("jyomera:consent-change", handler);
  }, []);

  const blockedRoute = isSensitiveRoute(pathname);

  useEffect(() => {
    if (!META_PIXEL_ID || !consented || blockedRoute) return;
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    trackPageView();
  }, [pathname, searchParams, consented, blockedRoute]);

  if (!META_PIXEL_ID || !consented || blockedRoute) return null;

  return (
    <Script
      id="meta-pixel"
      strategy="afterInteractive"
      onReady={flushPixelQueue}
      dangerouslySetInnerHTML={{
        __html: `!function(f,b,e,v,n,t,s)
{if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};
if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];
s.parentNode.insertBefore(t,s)}(window, document,'script',
'https://connect.facebook.net/en_US/fbevents.js');
fbq('init', '${META_PIXEL_ID}');
fbq('track', 'PageView');`,
      }}
    />
  );
}
