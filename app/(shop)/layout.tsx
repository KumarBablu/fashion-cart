import Header from "@/components/Header";
import Footer from "@/components/Footer";
import WhatsAppFloatingWidget from "@/components/ui/WhatsAppFloatingWidget";
import PromotionModal from "@/components/promotions/PromotionModal";
import FloatingOfferBadge from "@/components/promotions/FloatingOfferBadge";
import ScrollToTopOnNavigation from "@/components/navigation/ScrollToTopOnNavigation";
import BackToTopButton from "@/components/navigation/BackToTopButton";
import ShopThemeWrapper from "@/components/providers/ShopThemeWrapper";
import MetaPixel from "@/components/analytics/MetaPixel";
import CookieConsentBanner from "@/components/analytics/CookieConsentBanner";
import { Suspense } from "react";

export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="theme-garments flex min-h-full flex-col flex-1">{children}</div>}>
      <ShopThemeWrapper>
        <Suspense fallback={null}>
          <MetaPixel />
        </Suspense>
        <Suspense fallback={null}>
          <ScrollToTopOnNavigation />
        </Suspense>
        <Header />
        <main className="flex-1">{children}</main>
        <Footer />
        <WhatsAppFloatingWidget />
        <BackToTopButton />
        <PromotionModal />
        <FloatingOfferBadge />
        <CookieConsentBanner />
      </ShopThemeWrapper>
    </Suspense>
  );
}
