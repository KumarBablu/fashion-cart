import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Fraunces } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { ToastProvider } from "@/components/providers/ToastProvider";
import NavigationProgress from "@/components/providers/NavigationProgress";
import SessionSecurityGuard from "@/components/auth/SessionSecurityGuard";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
  weight: ["400", "600", "700", "800"],
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
  weight: ["400", "500", "600", "700", "800"],
});

const APP_URL =
  process.env.NEXT_PUBLIC_APP_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : null) ||
  "https://jyomera.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(APP_URL),
  title: {
    default: "JYOMERA — Fine Apparel & Imperial Jewellery",
    template: "%s | JYOMERA",
  },
  description: "Explore curated artisanal kurtis, pure mulberry silk sarees, bespoke French linen shirts, and imperial jewellery at JYOMERA.",
  keywords: [
    "JYOMERA",
    "Jyomera",
    "Jyomera store",
    "Jyomera online shopping",
    "Jyomera Siwan",
    "Jyomera garments",
    "Jyomera jewellery",
    "buy kurtis online",
    "sarees online India",
    "designer jewellery online",
    "luxury ethnic wear India",
  ],
  authors: [{ name: "JYOMERA", url: APP_URL }],
  creator: "JYOMERA",
  publisher: "JYOMERA",
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  icons: {
    icon: [
      { url: "/jyomera-favicon-48.png?v=jyomera2", type: "image/png", sizes: "48x48" },
      { url: "/jyomera-monogram.svg?v=jyomera2", type: "image/svg+xml" },
      { url: "/favicon.ico?v=jyomera2", sizes: "any" },
    ],
    shortcut: "/jyomera-favicon-48.png?v=jyomera2",
    apple: "/apple-touch-icon.png?v=jyomera2",
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: APP_URL,
    siteName: "JYOMERA",
    title: "JYOMERA — Fine Apparel & Imperial Jewellery",
    description: "Explore curated artisanal kurtis, pure mulberry silk sarees, bespoke French linen shirts, and imperial jewellery at JYOMERA.",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "JYOMERA — Fine Apparel & Imperial Jewellery",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "JYOMERA — Fine Apparel & Imperial Jewellery",
    description: "Explore curated artisanal kurtis, pure mulberry silk sarees, bespoke French linen shirts, and imperial jewellery at JYOMERA.",
    images: ["/og-image.png"],
  },
  verification: {
    google: "iSDIENsuQtDpM-FxklCFLWgIVejnlKvKEdFLYFUcUAQ",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`h-full antialiased overflow-x-hidden ${fraunces.variable} ${plusJakartaSans.variable}`}>
      <head>
        <link rel="icon" href="/jyomera-favicon-48.png?v=jyomera2" type="image/png" sizes="48x48" />
        <link rel="icon" href="/favicon.ico?v=jyomera2" sizes="any" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png?v=jyomera2" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600;700&display=swap"
          rel="stylesheet"
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@graph": [
                {
                  "@type": "Organization",
                  "@id": `${APP_URL}/#organization`,
                  "name": "JYOMERA",
                  "alternateName": ["Jyomera", "Jyomera Store", "Jyomera Boutique", "Jyomera Siwan"],
                  "url": APP_URL,
                  "logo": `${APP_URL}/jyomera-logo-light.svg`,
                  "sameAs": [
                    "https://wa.me/919771039201"
                  ],
                  "contactPoint": {
                    "@type": "ContactPoint",
                    "telephone": "+91-9771039201",
                    "email": "jyomera.support@gmail.com",
                    "contactType": "customer service",
                    "areaServed": "IN",
                    "availableLanguage": ["en", "hi"]
                  },
                  "address": {
                    "@type": "PostalAddress",
                    "streetAddress": "Sonar Toli",
                    "addressLocality": "Siwan",
                    "addressRegion": "Bihar",
                    "postalCode": "841226",
                    "addressCountry": "IN"
                  }
                },
                {
                  "@type": "WebSite",
                  "@id": `${APP_URL}/#website`,
                  "url": APP_URL,
                  "name": "JYOMERA",
                  "publisher": {
                    "@id": `${APP_URL}/#organization`
                  },
                  "potentialAction": {
                    "@type": "SearchAction",
                    "target": `${APP_URL}/shop?q={search_term_string}`,
                    "query-input": "required name=search_term_string"
                  }
                }
              ]
            }),
          }}
        />
      </head>
      <body className="min-h-full flex flex-col transition-colors duration-300 overflow-x-hidden w-full max-w-full font-sans">
        <ThemeProvider>
          <ToastProvider>
            <Suspense fallback={null}>
              <NavigationProgress />
              <SessionSecurityGuard />
            </Suspense>
            {children}
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
