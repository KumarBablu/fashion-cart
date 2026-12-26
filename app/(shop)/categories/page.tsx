import Link from "next/link";
import Image from "next/image";
import { getCachedDetailedCategories, getCachedHomeProducts } from "@/lib/data/cache";
import { formatINR } from "@/lib/format";
import Breadcrumbs from "@/components/ui/Breadcrumbs";
import {
  JEWELLERY_SEGMENTS,
  resolveProductJewellerySegment,
  type JewellerySegmentSlug,
} from "@/lib/jewellery/segments";

export const revalidate = 60;

const DEPARTMENT_METADATA: Record<
  string,
  {
    heroImage: string;
    tagline: string;
    description: string;
    badge: string;
    highlights: string[];
  }
> = {
  women: {
    heroImage: "https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=1200&auto=format&fit=crop&q=85",
    tagline: "Royal Ethnic Elegance & Luxury Atelier",
    description: "Hand-embroidered micro-velvet kurta sets, flowing Chanderi silk anarkalis, and pure mulberry silk sarees designed for festive majesty and wedding galas.",
    badge: "Artisanal Luxury",
    highlights: ["Handcrafted Zari Embroidery", "Pure Mulberry & Chanderi Silk", "Custom Fit Tailoring", "Festive & Bridal Specials"],
  },
  men: {
    heroImage: "https://images.unsplash.com/photo-1617137984095-74e4e5e3613f?w=1200&auto=format&fit=crop&q=85",
    tagline: "Sartorial Menswear & Tailored Linen Cuts",
    description: "Breathable French linen shirts, classic mandarin collar button-downs, and premium stretch denim jeans precision-crafted for modern gentleman's comfort.",
    badge: "Master Tailored",
    highlights: ["100% Breathable Pure Linen", "Wrinkle-Resistant Cotton", "Comfort-Flex Stretch Denim", "Mandarin & Spread Collars"],
  },
  kids: {
    heroImage: "https://images.unsplash.com/photo-1622290291468-a28f7a7dc6a8?w=1200&auto=format&fit=crop&q=85",
    tagline: "Everyday Comfort & Festive Junior Edits",
    description: "Ultra-soft combed cotton essentials and vibrant festive ethnic wear designed with skin-friendly fabrics for cheerful, active little ones.",
    badge: "Pure Comfort",
    highlights: ["100% Organic Combed Cotton", "Gentle Skin-Safe Dyes", "Easy-Care Machine Wash", "Festive Matching Sets"],
  },
};

const DEFAULT_METADATA = {
  heroImage: "https://images.unsplash.com/photo-1490481651871-ab68de25d43d?w=1200&auto=format&fit=crop&q=85",
  tagline: "Contemporary Everyday & Evening Fashion",
  description: "Curated styles crafted with premium fabrics, modern silhouettes, and meticulous stitching for timeless everyday appeal.",
  badge: "Signature Collection",
  highlights: ["Quality Assured Fabrics", "Easy Returns & Exchanges", "Fast Express Shipping", "GST Tax Invoiced"],
};

export default async function CategoriesPage({
  searchParams,
}: {
  searchParams: Promise<{ store?: string }>;
}) {
  const sp = await searchParams;
  const store = sp?.store === "jewellery" ? "jewellery" : "garments";
  const isJewellery = store === "jewellery";
  const storeParam = isJewellery ? "?store=jewellery" : "";
  const storeAppend = isJewellery ? "&store=jewellery" : "";

  const [categories, jewelProducts] = await Promise.all([
    getCachedDetailedCategories(store),
    isJewellery ? getCachedHomeProducts("jewellery") : Promise.resolve([]),
  ]);

  const segmentCounts: Record<JewellerySegmentSlug, number> = { gold: 0, silver: 0, artificial: 0 };
  if (isJewellery) {
    for (const prod of jewelProducts) {
      const segSlug = resolveProductJewellerySegment(prod).toLowerCase() as JewellerySegmentSlug;
      segmentCounts[segSlug] = (segmentCounts[segSlug] || 0) + 1;
    }
  }

  const totalCategories = categories.reduce((acc: number, cat: any) => acc + 1 + (cat.children?.length || 0), 0);

  return (
    <div className={`space-y-16 pb-20 ${isJewellery ? "theme-jewellery" : "theme-garments"}`}>
      
      {/* 🌟 Directory Hero Banner */}
      <section className="bg-gradient-to-b from-fc-bg-subtle via-fc-bg to-fc-bg-subtle border-b border-fc-border py-8 sm:py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-4 text-center sm:text-left">
          
          <Breadcrumbs
            items={[
              { label: "Home", href: "/" },
              { label: isJewellery ? "Jewellery" : "Garments", href: isJewellery ? "/jewellery" : "/garments" },
              { label: "Shop", href: `/shop${storeParam}` },
              { label: "Department Hub" },
            ]}
            className="mb-3"
          />

          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-fc-badge-bg border border-fc-accent/40 text-xs font-bold uppercase tracking-wider text-fc-badge-fg">
            <span>✦ {isJewellery ? "Jewellery Directory" : "Department Directory"}</span>
          </div>

          <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-fc-text leading-tight">
            {isJewellery ? "Imperial Jewellery Collections" : "Curated Fashion Departments"}
          </h1>

          <p className="text-sm sm:text-base text-fc-text-muted max-w-2xl leading-relaxed">
            {isJewellery
              ? "Browse our complete collection of 24K micro-plated Kundan bridal sets, Polki chokers, antique temple jhumkas, and radiant CZ solitaires."
              : "Browse through our complete apparel catalog organized by department. From luxury ethnic kurtis and silk sarees to tailored French linen shirts and everyday essentials."}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2 text-xs font-semibold text-fc-text-dim">
            <span className="px-3 py-1 rounded-lg bg-white border border-fc-border shadow-xs text-fc-text">
              📂 {categories.length} Core Departments
            </span>
            <span className="px-3 py-1 rounded-lg bg-white border border-fc-border shadow-xs text-fc-text">
              🏷️ {totalCategories} Specialized Categories
            </span>
            <span className="px-3 py-1 rounded-lg bg-white border border-fc-accent/50 shadow-xs text-fc-text">
              ✓ {isJewellery ? "Anti-Tarnish 24K Plating" : "100% Certified Pure Fabrics"}
            </span>
          </div>
        </div>
      </section>

      {/* Jewellery 3 Segments Hub (GOLD / SILVER / ARTIFICIAL) */}
      {isJewellery && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-fc-text">
                Choose by Metal Segment
              </h2>
              <p className="text-xs text-fc-text-dim">
                Explore curated Gold, Silver, or Artificial collections tailored to your finish
              </p>
            </div>
            <Link
              href="/jewellery"
              className="px-4 py-2 rounded-full bg-fc-primary text-white text-xs font-bold hover:opacity-90 transition-opacity"
            >
              Open 3D Segment Selector →
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {JEWELLERY_SEGMENTS.map((seg) => {
              const count = segmentCounts[seg.slug] || 0;
              return (
                <Link
                  key={seg.id}
                  href={`/jewellery?segment=${seg.slug}`}
                  className={`group rounded-2xl border-2 p-5 bg-gradient-to-br ${seg.surfaceBg} ${seg.cardBorder} text-white flex flex-col justify-between gap-3 shadow-md hover:shadow-xl transition-all`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`inline-block px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${seg.badgeBg} ${seg.badgeText}`}>
                        {seg.id}
                      </span>
                      <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-white/12 text-white/90">
                        {count > 0 ? `${count} Live` : "Coming Soon"}
                      </span>
                    </div>
                    <h3 className="font-display text-xl font-bold text-white">{seg.title}</h3>
                    <p className="text-xs text-white/75 leading-relaxed">
                      {count > 0 ? seg.tagline : "New heirloom creations for this vault are arriving soon."}
                    </p>
                  </div>
                  <span className="text-xs font-bold text-[#F3DF9E] group-hover:translate-x-1 transition-transform inline-flex items-center gap-1">
                    {count > 0 ? `Enter ${seg.shortLabel} House →` : "Coming Soon →"}
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* 👑 Detailed Department Showcase Sections */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-14">
        {categories.map((cat: any, idx: number) => {
          const fallbackMeta = isJewellery
            ? {
                heroImage:
                  cat.imageUrl ||
                  "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=1200&auto=format&fit=crop&q=85",
                tagline: "24K Micron Gold Plated Artistry",
                description:
                  "Handcrafted Kundan, Polki, Temple & CZ fine artificial jewellery finished with skin-friendly anti-tarnish lustre.",
                badge: "Imperial Jewels",
                highlights: ["24K Micron Gold Plating", "Skin-Friendly Alloy", "Velvet Gift Box", "All-India Express Delivery"],
              }
            : DEFAULT_METADATA;
          const meta = DEPARTMENT_METADATA[cat.slug.toLowerCase()] || fallbackMeta;
          const allSubProducts = (cat.children || []).flatMap((sub: any) => sub.products || []);
          const sampleProducts = cat.products?.length > 0 ? cat.products : allSubProducts;

          return (
            <div
              key={cat.id}
              className="luxury-3d-stage rounded-2xl sm:rounded-3xl border border-fc-border bg-white overflow-hidden shadow-md hover:shadow-xl transition-all duration-300"
            >
              {/* Department Header Card */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-8 p-4 sm:p-8 lg:p-10 items-center bg-gradient-to-r from-fc-bg via-white to-fc-bg-subtle border-b border-fc-border">
                
                {/* Visual Editorial Image */}
                <div className="lg:col-span-4 relative aspect-[4/3] rounded-2xl overflow-hidden shadow-md border border-fc-border">
                  <Image
                    src={cat.imageUrl || meta.heroImage}
                    alt={cat.name}
                    fill
                    sizes="(min-width: 1024px) 33vw, 100vw"
                    className="object-cover transition-transform duration-700 hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-fc-primary/70 via-transparent to-transparent" />
                  <span className="absolute bottom-3 left-3 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-white text-fc-text backdrop-blur-md shadow-xs">
                    {meta.badge}
                  </span>
                </div>

                {/* Department Info & Narrative */}
                <div className="lg:col-span-8 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-widest text-fc-accent">
                      Department 0{idx + 1}
                    </span>
                    <span className="px-2.5 py-0.5 rounded text-[11px] font-bold bg-fc-bg-subtle text-fc-text">
                      Curated Atelier
                    </span>
                  </div>

                  <h2 className="font-display text-2xl sm:text-4xl font-bold text-fc-text leading-tight">
                    {cat.name} Collection
                  </h2>

                  <p className="text-xs sm:text-sm font-semibold text-fc-accent">
                    {meta.tagline}
                  </p>

                  <p className="text-xs sm:text-sm text-fc-text-muted leading-relaxed max-w-2xl">
                    {meta.description}
                  </p>

                  {/* Department Highlights Tags */}
                  <div className="flex flex-wrap gap-2 pt-1">
                    {meta.highlights.map((h) => (
                      <span
                        key={h}
                        className="px-3 py-1 rounded-lg text-xs font-medium bg-fc-bg-subtle border border-fc-border text-fc-text"
                      >
                        ✓ {h}
                      </span>
                    ))}
                  </div>

                  <div className="pt-2">
                    <Link
                      href={`/shop?category=${cat.slug}${storeAppend}`}
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-full font-bold text-xs uppercase tracking-wider bg-fc-primary text-white hover:bg-fc-primary-hover transition-colors shadow-xs"
                    >
                      <span>Explore All {cat.name} Styles</span>
                      <span>→</span>
                    </Link>
                  </div>
                </div>
              </div>

              {/* Subcategories Grid & Product Previews */}
              <div className="p-4 sm:p-8 lg:p-10 space-y-5 sm:space-y-6">
                
                {/* Subcategories Small-Card Strip */}
                {cat.children.length > 0 && (
                  <div className="space-y-2.5 sm:space-y-3">
                    <h3 className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-fc-text-dim">
                      Featured Subcategories in {cat.name}:
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
                      {(cat.children || []).map((sub: any) => (
                        <Link
                          key={sub.id}
                          href={`/shop?category=${sub.slug}${storeAppend}`}
                          className="luxury-3d-card luxury-card-hover group p-2.5 sm:p-3.5 rounded-xl sm:rounded-2xl border border-fc-border bg-fc-bg hover:bg-white hover:border-fc-primary flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="text-[11px] sm:text-xs font-bold text-fc-text group-hover:text-fc-accent transition-colors truncate">
                              {sub.name}
                            </p>
                            <p className="text-[9px] sm:text-[10px] text-fc-text-dim mt-0.5">
                              {(sub._count?.products ?? sub.products?.length ?? 0) > 0 ? "Curated Looks" : "Coming Soon"}
                            </p>
                          </div>
                          <span className="text-fc-text-dim group-hover:text-fc-text group-hover:translate-x-0.5 transition-transform text-xs font-bold shrink-0">
                            →
                          </span>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}

                {/* Sample Live Products in this Department */}
                {sampleProducts.length > 0 ? (
                  <div className="pt-4 border-t border-fc-border space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-fc-text-dim">
                        Top Rated in {cat.name}:
                      </h4>
                      <Link
                        href={`/shop?category=${cat.slug}${storeAppend}`}
                        className="text-xs font-semibold text-fc-accent hover:underline"
                      >
                        View More →
                      </Link>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-4">
                      {sampleProducts.slice(0, 3).map((prod: any) => {
                        const variant = prod.variants?.[0];
                        const img = prod.images?.[0]?.imageUrl || "https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?w=400&auto=format&fit=crop&q=80";

                        return (
                          <Link
                            key={prod.id}
                            href={`/products/${prod.slug}`}
                            className="group flex items-center gap-3 p-2.5 rounded-2xl border border-fc-border bg-white hover:border-fc-accent hover:shadow-sm transition-all"
                          >
                            <div className="relative w-14 h-16 shrink-0 rounded-xl overflow-hidden bg-fc-bg-subtle">
                              <Image
                                src={img}
                                alt={prod.name}
                                fill
                                sizes="80px"
                                className="object-cover"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-semibold text-fc-text truncate group-hover:text-fc-accent transition-colors">
                                {prod.name}
                              </p>
                              {variant && (
                                <p className="text-xs font-bold text-fc-text mt-0.5">
                                  {formatINR(Number(variant.price))}
                                </p>
                              )}
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="pt-4 border-t border-fc-border flex items-center justify-between gap-3">
                    <p className="text-xs text-fc-text-dim">
                      <span className="font-bold text-fc-accent uppercase tracking-wider mr-1.5">✦ Coming Soon</span>
                      Curated listings for {cat.name} are arriving shortly.
                    </p>
                  </div>
                )}

              </div>
            </div>
          );
        })}
      </section>

      {/* 🏷️ Curated Boutique Edits with High-Fashion Models */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="border-b border-fc-border pb-3">
          <span className="text-xs font-bold uppercase tracking-wider text-fc-accent">Special Curations</span>
          <h2 className="font-display text-2xl font-bold text-fc-text mt-0.5">
            Boutique &amp; Occasion Edits
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <Link
            href="/shop?maxPrice=999"
            className="group relative rounded-3xl overflow-hidden border border-fc-border aspect-[3/4] flex flex-col justify-end p-5 bg-fc-primary shadow-md hover:shadow-xl transition-shadow duration-300 luxury-card-hover"
          >
            <Image
              src="https://images.unsplash.com/photo-1490481651871-ab68de25d43d?w=800&auto=format&fit=crop&q=80"
              alt="Under 999 Daily Essentials"
              fill
              sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
              className="object-cover transform-gpu transition-transform duration-500 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-fc-primary via-fc-primary/40 to-transparent" />
            <div className="relative z-10 space-y-1">
              <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-fc-accent text-white">
                Under ₹999 Store
              </span>
              <h3 className="font-display text-base font-bold text-white group-hover:text-fc-accent transition-colors">
                Everyday Cottons &amp; Linens
              </h3>
              <p className="text-xs text-white/80">Breathable essentials at honest prices.</p>
              <div className="pt-1 flex items-center gap-1 text-xs font-bold text-fc-accent">
                <span>Shop Store</span>
                <span>→</span>
              </div>
            </div>
          </Link>

          <Link
            href="/shop?onSale=true"
            className="group relative rounded-3xl overflow-hidden border border-fc-accent/40 aspect-[3/4] flex flex-col justify-end p-5 bg-fc-primary shadow-md hover:shadow-xl transition-shadow duration-300 luxury-card-hover"
          >
            <Image
              src="https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?w=800&auto=format&fit=crop&q=80"
              alt="Flash Deals 40% Off"
              fill
              sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
              className="object-cover transform-gpu transition-transform duration-500 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-fc-primary via-fc-primary/40 to-transparent" />
            <div className="relative z-10 space-y-1">
              <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-rose-600 text-white">
                🔥 Flash 40% Off
              </span>
              <h3 className="font-display text-base font-bold text-white group-hover:text-fc-accent transition-colors">
                Handcrafted Silk Drops
              </h3>
              <p className="text-xs text-white/80">Limited-quantity master weaver editions.</p>
              <div className="pt-1 flex items-center gap-1 text-xs font-bold text-fc-accent">
                <span>Shop Deals</span>
                <span>→</span>
              </div>
            </div>
          </Link>

          <Link
            href="/shop?sort=newest"
            className="group relative rounded-3xl overflow-hidden border border-fc-border aspect-[3/4] flex flex-col justify-end p-5 bg-fc-primary shadow-md hover:shadow-xl transition-shadow duration-300 luxury-card-hover"
          >
            <Image
              src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=800&auto=format&fit=crop&q=80"
              alt="New Season 2026 Drops"
              fill
              sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
              className="object-cover transform-gpu transition-transform duration-500 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-fc-primary via-fc-primary/40 to-transparent" />
            <div className="relative z-10 space-y-1">
              <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-white text-fc-text">
                ✨ New Season 2026
              </span>
              <h3 className="font-display text-base font-bold text-white group-hover:text-fc-accent transition-colors">
                Haute Runway Arrivals
              </h3>
              <p className="text-xs text-white/80">Fresh off the loom artisanal silhouettes.</p>
              <div className="pt-1 flex items-center gap-1 text-xs font-bold text-fc-accent">
                <span>Explore Drops</span>
                <span>→</span>
              </div>
            </div>
          </Link>

          <Link
            href="/shop?category=women-kurtis"
            className="group relative rounded-3xl overflow-hidden border border-fc-border aspect-[3/4] flex flex-col justify-end p-5 bg-fc-primary shadow-md hover:shadow-xl transition-shadow duration-300 luxury-card-hover"
          >
            <Image
              src="https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?w=800&auto=format&fit=crop&q=80"
              alt="Festive Gala & Wedding"
              fill
              sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
              className="object-cover transform-gpu transition-transform duration-500 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-fc-primary via-fc-primary/40 to-transparent" />
            <div className="relative z-10 space-y-1">
              <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-fc-accent text-white">
                👑 Royal Gala &amp; Wedding
              </span>
              <h3 className="font-display text-base font-bold text-white group-hover:text-fc-accent transition-colors">
                Zardozi &amp; Velvet Sets
              </h3>
              <p className="text-xs text-white/80">Regal grandeur for life&apos;s finest moments.</p>
              <div className="pt-1 flex items-center gap-1 text-xs font-bold text-fc-accent">
                <span>Explore Gala</span>
                <span>→</span>
              </div>
            </div>
          </Link>
        </div>
      </section>

      {/* 🛡️ Trust Assurance Banner */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="p-8 rounded-3xl border border-fc-border bg-fc-bg-subtle text-center space-y-4">
          <h3 className="font-display text-xl font-bold text-fc-text">
            Can&apos;t find what you&apos;re looking for?
          </h3>
          <p className="text-xs text-fc-text-muted max-w-md mx-auto">
            Our master stylists are available on WhatsApp for custom size consultations, styling guidance, and wedding wardrobe curation.
          </p>
          <div className="pt-1 flex justify-center gap-3">
            <Link
              href={`/shop${storeParam}`}
              className="px-6 py-3 rounded-full text-xs font-bold uppercase bg-fc-primary text-white hover:bg-fc-primary-hover transition-colors shadow-sm"
            >
              Browse Complete Catalog
            </Link>
            <a
              href="https://wa.me/919771039201?text=Hi%20JYOMERA%2C%20I%20am%20looking%20for%20a%20specific%20outfit"
              target="_blank"
              rel="noopener noreferrer"
              className="px-6 py-3 rounded-full text-xs font-bold uppercase text-fc-text bg-fc-accent/20 border border-fc-accent hover:bg-fc-accent/30 transition-colors"
            >
              Chat on WhatsApp
            </a>
          </div>
        </div>
      </section>

    </div>
  );
}
