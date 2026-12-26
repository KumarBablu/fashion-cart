import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import { getStoresControl } from "@/lib/stores";
import ScrollReveal from "@/components/ui/ScrollReveal";

export const revalidate = 60;

export const metadata = {
  title: "JYOMERA — Woven in Heritage. Adorned in Radiance.",
  description:
    "The House of JYOMERA. Enter our Garments Atelier for artisanal silk couture or explore Gold, 925 Silver, and Fine Artificial Jewellery in our three-vault boutique.",
};

export default async function StoreGatewayLandingPage() {
  const storesControl = await getStoresControl();
  const isGarmentsActive = storesControl.garments.isActive;
  const isJewelleryActive = storesControl.jewellery.isActive;

  // If only 1 store is active, seamlessly take the user directly to the active store
  if (isGarmentsActive && !isJewelleryActive) {
    redirect("/garments");
  }
  if (!isGarmentsActive && isJewelleryActive) {
    redirect("/jewellery");
  }

  return (
    <div className="relative min-h-[92vh] flex flex-col justify-between bg-[#FCFBF8] overflow-hidden selection:bg-[#A45D3D] selection:text-white">
      
      {/* ====================================================================
          ✦ EDITORIAL LUXURY BRAND HERO WITH ANIMATED CREST & WORDMARK
          ==================================================================== */}
      <section className="relative w-full overflow-hidden bg-[#0A101C] text-white pt-10 pb-24 sm:pt-14 sm:pb-32 lg:pt-16 lg:pb-36 border-b border-[#D9BE80]/20">
        {/* Subtle Architectural Background Atmosphere */}
        <div className="absolute inset-0 z-0">
          <Image
            src="https://images.unsplash.com/photo-1512436991641-6745cdb1723f?w=1920&auto=format&fit=crop&q=90"
            alt="JYOMERA Luxury Atelier"
            fill
            priority
            sizes="100vw"
            className="object-cover object-center opacity-20 scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#0A101C]/90 via-[#0E1626]/75 to-[#0A101C]" />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(197,160,89,0.16),transparent_68%)]" />
        </div>

        {/* Hairline Corner Flourishes */}
        <div className="pointer-events-none absolute inset-x-6 top-5 bottom-8 sm:inset-x-10 border border-[#E6D4A7]/10 rounded-3xl" />

        {/* Centered Editorial Lockup */}
        <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-5 sm:space-y-6">
          {/* Animated Monogram Crest with Orbital Gold Ring */}
          <div className="jyomera-hero-crest flex flex-col items-center gap-3.5">
            <div className="relative flex items-center justify-center">
              <div className="jyomera-hero-orbit absolute -inset-2.5 rounded-full border border-dashed border-[#D9BE80]/45" />
              <div className="absolute -inset-4 rounded-full bg-[#C5A059]/15 blur-xl" />
              <div className="relative h-16 w-16 sm:h-20 sm:w-20 rounded-2xl bg-[#0F3D3E] p-3 border border-[#D9BE80]/55 shadow-[0_12px_34px_rgba(0,0,0,0.5)]">
                <Image
                  src="/jyomera-monogram.svg"
                  alt="JYOMERA Crest"
                  fill
                  priority
                  sizes="80px"
                  className="object-contain p-2.5"
                />
              </div>
            </div>

            {/* Animated Brand Name Wordmark */}
            <div className="space-y-2">
              <p
                className="jyomera-wordmark-shimmer text-2xl sm:text-4xl lg:text-[2.75rem] font-semibold uppercase tracking-[0.42em] pl-[0.42em] leading-none"
                style={{ fontFamily: "var(--font-cormorant), var(--font-fraunces), Georgia, serif" }}
              >
                JYOMERA
              </p>
              <div className="flex items-center justify-center gap-3 text-[10px] sm:text-[11px] uppercase tracking-[0.32em] text-[#E6D2A2]/85 font-semibold">
                <span className="h-px w-8 sm:w-14 bg-gradient-to-r from-transparent to-[#D9BE80]/60" />
                <span>Fine Apparel &amp; Imperial Jewels</span>
                <span className="h-px w-8 sm:w-14 bg-gradient-to-l from-transparent to-[#D9BE80]/60" />
              </div>
            </div>
          </div>

          {/* Clean Luxury Shop Slogan */}
          <div className="jyomera-hero-fade space-y-1 sm:space-y-1.5" style={{ animationDelay: "120ms" }}>
            <h1 className="font-display text-3xl sm:text-5xl lg:text-[3.75rem] font-semibold text-white tracking-tight leading-[1.08] drop-shadow-sm">
              Woven in Heritage.
            </h1>
            <p
              className="italic text-3xl sm:text-5xl lg:text-[3.75rem] font-normal gold-text-shimmer leading-[1.1]"
              style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
            >
              Adorned in Radiance.
            </p>
          </div>

          {/* Clean Editorial Invitation */}
          <p
            className="jyomera-hero-fade text-xs sm:text-sm lg:text-base text-[#EAECEF]/80 max-w-xl mx-auto leading-relaxed font-normal"
            style={{ animationDelay: "220ms" }}
          >
            Enter our bespoke world of artisan Indian couture or explore the three signature vaults of Gold, 925 Silver, and Fine Artificial Jewellery.
          </p>
        </div>
      </section>

      {/* ====================================================================
          👑 2 FULLY-CLICKABLE LUXURY BOUTIQUE DOORS (LAYERED OVER BANNER)
          ==================================================================== */}
      <section className="relative z-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full -mt-16 sm:-mt-20 lg:-mt-24 pb-12 sm:pb-16 space-y-12">
        
        <div className="luxury-3d-stage grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-8 lg:gap-10 items-stretch">
          
          {/* ====================================================================
              MAISON 1: L'ATELIER HAUTE COUTURE (GARMENTS) — MIDNIGHT NAVY & COGNAC
              ==================================================================== */}
          <Link
            href="/garments"
            prefetch={true}
            className="luxury-3d-card luxury-card-hover group relative rounded-3xl overflow-hidden border-2 border-[#E5DFD5] hover:border-[#A45D3D] bg-white shadow-xl flex flex-col justify-between cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#A45D3D] animate-luxury-up"
            aria-label="Enter Haute Couture Garments Boutique"
          >
            {/* Visual Header with Micro-Zoom */}
            <div className="relative h-56 sm:h-[26rem] w-full overflow-hidden bg-[#111D32]">
              <Image
                src="https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=1200&auto=format&fit=crop&q=85"
                alt="Haute Couture Garments & Ethnic Apparel"
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover object-top opacity-90 group-hover:scale-106 transition-transform duration-700 ease-out"
              />
              
              {/* Midnight Navy Gradient Framing */}
              <div className="absolute inset-0 bg-gradient-to-t from-[#111D32] via-[#111D32]/45 to-black/20" />
              
              {/* Floating Top Badge */}
              <div className="absolute top-5 left-5 flex items-center gap-2">
                <span className="px-4 py-1.5 rounded-full bg-white/95 backdrop-blur-md text-[#111D32] text-[10px] font-bold uppercase tracking-[0.22em] border border-[#E5DFD5] shadow-md">
                  ✦ House I · Apparel Atelier
                </span>
              </div>

              {/* Bottom Intro Text */}
              <div className="absolute bottom-5 left-6 right-6 space-y-1.5">
                <span className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-[#E6C4AD]">
                  Handloom Couture &amp; Sartorial Wear
                </span>
                <h2 className="font-display text-2xl sm:text-4xl font-bold text-white tracking-tight leading-tight">
                  The Garments House
                </h2>
                <p className="text-xs text-[#FCFBF8]/85 leading-relaxed line-clamp-2">
                  Pure Varanasi Mulberry Silks, Zardozi Velvet Anarkalis, French Linen &amp; Tailored Menswear.
                </p>
              </div>
            </div>

            {/* Bottom Content Area */}
            <div className="p-6 sm:p-8 bg-white space-y-6 flex-1 flex flex-col justify-between">
              
              {/* Curated Highlights */}
              <div className="space-y-3">
                <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#6E778A]">
                  Signature Collections
                </p>
                <div className="flex flex-wrap gap-2 text-xs font-semibold text-[#161B26]">
                  <span className="bg-[#FCFBF8] px-3.5 py-1.5 rounded-xl border border-[#E5DFD5] group-hover:border-[#A45D3D]/40 transition-colors">
                    Silk Sarees
                  </span>
                  <span className="bg-[#FCFBF8] px-3.5 py-1.5 rounded-xl border border-[#E5DFD5] group-hover:border-[#A45D3D]/40 transition-colors">
                    Velvet Anarkalis
                  </span>
                  <span className="bg-[#FCFBF8] px-3.5 py-1.5 rounded-xl border border-[#E5DFD5] group-hover:border-[#A45D3D]/40 transition-colors">
                    Linen Shirts
                  </span>
                  <span className="bg-[#FCFBF8] px-3.5 py-1.5 rounded-xl border border-[#E5DFD5] group-hover:border-[#A45D3D]/40 transition-colors">
                    Evening Gowns
                  </span>
                </div>
              </div>

              {/* Action Bar */}
              <div className="pt-4 border-t border-[#E5DFD5] flex items-center justify-between gap-4">
                <div className="flex flex-col">
                  <span className="text-xs font-extrabold text-[#161B26]">
                    Bespoke Handcrafted Tailoring
                  </span>
                  <span className="text-[10px] text-[#6E778A]">
                    Silks, embroidered kurtis &amp; menswear
                  </span>
                </div>

                <div className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-full bg-[#111D32] group-hover:bg-gradient-to-r group-hover:from-[#B36A48] group-hover:to-[#8E4B2E] text-white text-xs font-extrabold uppercase tracking-wider transition-all duration-300 shadow-md group-hover:shadow-xl shrink-0">
                  <span>Enter Garments</span>
                  <span className="transform group-hover:translate-x-1.5 transition-transform duration-300 text-sm">
                    →
                  </span>
                </div>
              </div>

            </div>
          </Link>

          {/* ====================================================================
              MAISON 2: L'IMPERIAL FINE JEWELS (JEWELLERY) — 100% CLICKABLE CARD
              ==================================================================== */}
          <Link
            href="/jewellery"
            prefetch={true}
            className="luxury-3d-card luxury-card-hover group relative rounded-3xl overflow-hidden border-2 border-[#D4AF37]/50 hover:border-[#D4AF37] bg-[#FCFAF6] shadow-xl flex flex-col justify-between cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#D4AF37] animate-luxury-up"
            style={{ animationDelay: "100ms" }}
            aria-label="Enter Imperial Fine Jewellery Collection"
          >
            {/* Visual Header with Micro-Zoom */}
            <div className="relative h-56 sm:h-[26rem] w-full overflow-hidden bg-[#061A14]">
              <Image
                src="https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=1200&auto=format&fit=crop&q=85"
                alt="JYOMERA Gold, 925 Silver and Fine Artificial Jewellery"
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover object-center opacity-90 group-hover:scale-106 transition-transform duration-700 ease-out"
              />
              
              {/* Luxury Gradient Framing */}
              <div className="absolute inset-0 bg-gradient-to-t from-[#061A14] via-[#061A14]/55 to-black/30" />
              
              {/* Floating Top Badge */}
              <div className="absolute top-5 left-5 flex items-center gap-2">
                <span className="px-4 py-1.5 rounded-full bg-gradient-to-r from-[#D4AF37] to-[#B8860B] text-[#061A14] text-[10px] font-black uppercase tracking-[0.22em] border border-[#F3E5AB]/50 shadow-md">
                  ✦ Fine &amp; Fashion Jewellery
                </span>
              </div>

              {/* Bottom Intro Text */}
              <div className="absolute bottom-5 left-6 right-6 space-y-1.5">
                <span className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-[#D4AF37]">
                  Gold · 925 Silver · Fine Artificial
                </span>
                <h2 className="font-display text-2xl sm:text-4xl font-bold text-[#F3E5AB] tracking-tight leading-tight">
                  The Jewellery Collection
                </h2>
                <p className="text-xs text-[#FAF8F5]/85 leading-relaxed line-clamp-2">
                  Explore 24K Gold Temple Sets, 925 Sterling Silver Solitaires, and crafted Fine Artificial Jewellery.
                </p>
              </div>
            </div>

            {/* Bottom Content Area */}
            <div className="p-6 sm:p-8 bg-[#FCFAF6] space-y-6 flex-1 flex flex-col justify-between">
              
              {/* Curated Highlights */}
              <div className="space-y-3">
                <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#8C6B08]">
                  Collections Available
                </p>
                <div className="flex flex-wrap gap-2 text-xs font-semibold text-[#061A14]">
                  <span className="bg-[#FFF9E6] text-[#5A4208] px-3.5 py-1.5 rounded-xl border border-[#E5B83B]/55 group-hover:border-[#E5B83B] transition-colors">
                    Gold Jewellery
                  </span>
                  <span className="bg-[#F6F9FD] text-[#1B283A] px-3.5 py-1.5 rounded-xl border border-[#CBD5E1] group-hover:border-[#94A3B8] transition-colors">
                    Silver Jewellery
                  </span>
                  <span className="bg-[#FFF0F6] text-[#831843] px-3.5 py-1.5 rounded-xl border border-[#F472B6]/55 group-hover:border-[#EC4899] transition-colors">
                    Artificial Jewellery
                  </span>
                </div>
              </div>

              {/* Action Bar */}
              <div className="pt-4 border-t border-[#E8DECE] flex items-center justify-between gap-4">
                <div className="flex flex-col">
                  <span className="text-xs font-extrabold text-[#061A14]">
                    Precious &amp; Statement Craft
                  </span>
                  <span className="text-[10px] text-[#8C6B08]">
                    Browse Gold, Silver &amp; Artificial inside
                  </span>
                </div>

                <div className="gold-jewellery-btn inline-flex items-center gap-2.5 px-6 py-3.5 rounded-full text-xs font-black uppercase tracking-wider transition-all duration-300 shadow-md group-hover:shadow-xl shrink-0">
                  <span>Enter Jewellery</span>
                  <span className="transform group-hover:translate-x-1.5 transition-transform duration-300 text-sm">
                    →
                  </span>
                </div>
              </div>

            </div>
          </Link>

        </div>
      </section>

      {/* Trust Badges Footer Bar */}
      <footer className="border-t border-[#E5DFD5] bg-white py-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#6E778A]">
          <p>© {new Date().getFullYear()} JYOMERA. All rights reserved.</p>
          <div className="flex items-center gap-6">
            <Link href="/terms" className="hover:text-[#A45D3D] transition-colors">
              Terms &amp; Conditions
            </Link>
            <Link href="/privacy-policy" className="hover:text-[#A45D3D] transition-colors">
              Privacy Policy
            </Link>
            <Link href="/contact" className="hover:text-[#A45D3D] transition-colors">
              Concierge Contact
            </Link>
          </div>
        </div>
      </footer>

    </div>
  );
}
