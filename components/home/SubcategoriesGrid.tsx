"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import ScrollReveal from "@/components/ui/ScrollReveal";
import { normalizeImageUrl } from "@/lib/utils/imageUrl";

export type SubcategoryCardItem = {
  id: string;
  name: string;
  slug: string;
  imageUrl?: string | null;
  parentName: string;
  parentSlug: string;
  parentIcon?: string;
};

const SUB_EDITORIAL_PRESETS: Record<string, { image: string; tag: string; subtitle: string }> = {
  "women-sarees": {
    image: "https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=800&auto=format&fit=crop&q=80",
    tag: "Mulberry Silk",
    subtitle: "Zari & Pure Banarasi Weaves",
  },
  "women-kurti": {
    image: "https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?w=800&auto=format&fit=crop&q=80",
    tag: "Artisanal Kurti",
    subtitle: "Hand-block & Embroidered",
  },
  "women-kurtis": {
    image: "https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?w=800&auto=format&fit=crop&q=80",
    tag: "Artisanal Kurti",
    subtitle: "Hand-block & Embroidered",
  },
  "women-embroidered-silk-kurtis": {
    image: "https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?w=800&auto=format&fit=crop&q=80",
    tag: "Zardozi Craft",
    subtitle: "Intricate Silk Embroidery",
  },
  "women-velvet-silk-kurti-sets": {
    image: "https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=800&auto=format&fit=crop&q=80",
    tag: "Micro-Velvet",
    subtitle: "Royal Festive Co-ords",
  },
  "women-dresses": {
    image: "https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?w=800&auto=format&fit=crop&q=80",
    tag: "Gala Edit",
    subtitle: "Anarkalis & Flowing Gowns",
  },
  "women-anarkali-gala-gowns": {
    image: "https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?w=800&auto=format&fit=crop&q=80",
    tag: "Royal Anarkali",
    subtitle: "Flared Floor-Length Cuts",
  },
  "women-kurta-sets": {
    image: "https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?w=800&auto=format&fit=crop&q=80",
    tag: "Complete Set",
    subtitle: "Dupatta & Trousers Included",
  },
  "women-kurtas-tunics": {
    image: "https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?w=800&auto=format&fit=crop&q=80",
    tag: "Everyday Luxury",
    subtitle: "Breathable Silks & Tunics",
  },

  // Men
  "men-shirts": {
    image: "https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?w=800&auto=format&fit=crop&q=80",
    tag: "French Linen",
    subtitle: "100% Certified Pure Linen",
  },
  "men-pure-french-linen-shirts": {
    image: "https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?w=800&auto=format&fit=crop&q=80",
    tag: "French Linen",
    subtitle: "Master Tailored Breathable Linen",
  },
  "men-mandarin": {
    image: "https://images.unsplash.com/photo-1617137984095-74e4e5e3613f?w=800&auto=format&fit=crop&q=80",
    tag: "Bandhgala Cut",
    subtitle: "Mandarin Collar Sartorial Edits",
  },
  "men-mandarin-collar-shirts": {
    image: "https://images.unsplash.com/photo-1617137984095-74e4e5e3613f?w=800&auto=format&fit=crop&q=80",
    tag: "Bandhgala Cut",
    subtitle: "Mandarin Collar Sartorial Edits",
  },
  "men-t-shirts": {
    image: "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800&auto=format&fit=crop&q=80",
    tag: "Supima Cotton",
    subtitle: "Luxury Heavyweight Polos & Tees",
  },
  "men-jeans": {
    image: "https://images.unsplash.com/photo-1541099649105-f69ad21f3246?w=800&auto=format&fit=crop&q=80",
    tag: "Tailored Denim",
    subtitle: "Italian Chinos & Stretch Denim",
  },
  "men-stretch-denim-chinos": {
    image: "https://images.unsplash.com/photo-1541099649105-f69ad21f3246?w=800&auto=format&fit=crop&q=80",
    tag: "Tailored Denim",
    subtitle: "Italian Chinos & Stretch Denim",
  },

  // Western
  "western-cocktail": {
    image: "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=800&auto=format&fit=crop&q=80",
    tag: "Liquid Satin",
    subtitle: "Evening Silhouettes & Cocktail Gowns",
  },
  "western-cocktail-midi-dresses": {
    image: "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=800&auto=format&fit=crop&q=80",
    tag: "Liquid Satin",
    subtitle: "Evening Silhouettes & Cocktail Gowns",
  },
  "western-tops": {
    image: "https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?w=800&auto=format&fit=crop&q=80",
    tag: "Contemporary",
    subtitle: "Party Wear Blouses & Silk Tops",
  },
  "western-party-wear-silk-tops": {
    image: "https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?w=800&auto=format&fit=crop&q=80",
    tag: "Contemporary",
    subtitle: "Party Wear Blouses & Silk Tops",
  },

  // Kids
  "kids-wear": {
    image: "https://images.unsplash.com/photo-1622290291468-a28f7a7dc6a8?w=800&auto=format&fit=crop&q=80",
    tag: "Junior Festive",
    subtitle: "Brocades & Fairy Tulle Sets",
  },
  "kids-cotton": {
    image: "https://images.unsplash.com/photo-1503919545889-aef636e10ad4?w=800&auto=format&fit=crop&q=80",
    tag: "Organic Cotton",
    subtitle: "Gentle Pure Comfort Apparel",
  },

  // Jewellery
  "kundan-chokers": {
    image: "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=800&auto=format&fit=crop&q=80",
    tag: "24K Kundan",
    subtitle: "Bridal Pearl Choker Sets",
  },
  "temple-haar": {
    image: "https://images.unsplash.com/photo-1630019852942-f89202989a59?w=800&auto=format&fit=crop&q=80",
    tag: "Temple Craft",
    subtitle: "Antique Matte Gold Long Haar",
  },
  "royal-jhumkas": {
    image: "https://images.unsplash.com/photo-1630019852942-f89202989a59?w=800&auto=format&fit=crop&q=80",
    tag: "Heirloom Drop",
    subtitle: "Carved Festive Jhumkas",
  },
  chandbalis: {
    image: "https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?w=800&auto=format&fit=crop&q=80",
    tag: "Pearl Glow",
    subtitle: "Crescent Festive Earrings",
  },
  "stud-earrings": {
    image: "https://images.unsplash.com/photo-1605100804763-247f67b3557e?w=800&auto=format&fit=crop&q=80",
    tag: "Daily Sparkle",
    subtitle: "American Diamond & Pearl Studs",
  },
  "openable-kadas": {
    image: "https://images.unsplash.com/photo-1602173574767-37ac01994b2a?w=800&auto=format&fit=crop&q=80",
    tag: "Handcrafted",
    subtitle: "Pachi Kundan & Screw Kadas",
  },
  "adjustable-cocktail-rings": {
    image: "https://images.unsplash.com/photo-1605100804763-247f67b3557e?w=800&auto=format&fit=crop&q=80",
    tag: "CZ Solitaire",
    subtitle: "Adjustable Soirée Rings",
  },
  "maang-tikka": {
    image: "https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?w=800&auto=format&fit=crop&q=80",
    tag: "Bridal Halo",
    subtitle: "Maang Tikka & Matha Patti",
  },
  "royal-brooches": {
    image: "https://images.unsplash.com/photo-1617038220319-276d3cfab638?w=800&auto=format&fit=crop&q=80",
    tag: "Groom Royal",
    subtitle: "Safa Kalgi & Sherwani Pins",
  },
};

function getSubcategoryMeta(slug: string, customUrl?: string | null, parentName?: string, isJewellery = false) {
  const normalizedCustom = normalizeImageUrl(customUrl);
  const lower = slug.toLowerCase();
  for (const [key, meta] of Object.entries(SUB_EDITORIAL_PRESETS)) {
    if (lower.includes(key) || key.includes(lower)) {
      return {
        image: normalizedCustom || meta.image,
        tag: meta.tag,
        subtitle: meta.subtitle,
      };
    }
  }
  return {
    image:
      normalizedCustom ||
      (isJewellery
        ? "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=800&auto=format&fit=crop&q=80"
        : "https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=800&auto=format&fit=crop&q=80"),
    tag: parentName || (isJewellery ? "Imperial Jewels" : "Haute Couture"),
    subtitle: isJewellery ? "24K Plated Signature Edit" : "Curated Luxury Edition",
  };
}

export default function SubcategoriesGrid({
  subcategories,
  departments,
  store = "garments",
}: {
  subcategories: SubcategoryCardItem[];
  departments: { id: string; name: string; slug: string; icon: string }[];
  store?: "garments" | "jewellery";
}) {
  const [selectedDeptSlug, setSelectedDeptSlug] = useState<string>("ALL");
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const isJewellery = store === "jewellery";

  const fallbackImg = isJewellery
    ? "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=800&auto=format&fit=crop&q=80"
    : "https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=800&auto=format&fit=crop&q=80";

  const filteredSubcategories =
    selectedDeptSlug === "ALL"
      ? subcategories
      : subcategories.filter((s) => s.parentSlug === selectedDeptSlug);

  if (subcategories.length === 0) return null;

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Subcategories Section Header */}
      <ScrollReveal direction="up" distance={20}>
        <div
          className={`flex flex-col lg:flex-row lg:items-end justify-between gap-3 sm:gap-4 border-b pb-3.5 sm:pb-4 ${
            isJewellery ? "border-[#DDE0EA]" : "border-[#E5DFD5]"
          }`}
        >
          <div className="shrink-0">
            <span
              className={`text-[10px] sm:text-xs font-bold uppercase tracking-wider ${
                isJewellery ? "text-[#9A7732]" : "text-[#A45D3D]"
              }`}
            >
              ✦ {isJewellery ? "Fine Silhouette Edits" : "Signature Styles"}
            </span>
            <h2
              className={`font-display text-xl sm:text-3xl font-bold ${
                isJewellery ? "text-[#1B1E26]" : "text-[#161B26]"
              }`}
            >
              Explore Subcategories
            </h2>
          </div>

          {/* Compact Scrollable Filter Pills */}
          <div className="flex items-center lg:flex-wrap lg:justify-end gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar pb-1 max-w-full">
            <button
              type="button"
              onClick={() => setSelectedDeptSlug("ALL")}
              className={`px-3 sm:px-3.5 py-1.5 rounded-full text-[11px] sm:text-xs font-bold transition-all duration-200 cursor-pointer whitespace-nowrap shadow-2xs shrink-0 ${
                selectedDeptSlug === "ALL"
                  ? isJewellery
                    ? "bg-[#1B1E26] text-[#F2E3BF] border border-[#1B1E26]"
                    : "bg-[#111D32] text-white border border-[#111D32]"
                  : isJewellery
                  ? "bg-white text-[#1B1E26] border border-[#DDE0EA] hover:border-[#B89348]"
                  : "bg-white text-[#161B26] border border-[#E5DFD5] hover:bg-[#FCFBF8] hover:border-[#A45D3D]"
              }`}
            >
              {isJewellery ? "All Treasures" : "All Silhouettes"}
            </button>

            {departments.map((dept) => {
              const isActive = selectedDeptSlug === dept.slug;
              return (
                <button
                  type="button"
                  key={dept.id}
                  onClick={() => setSelectedDeptSlug(dept.slug)}
                  className={`px-3 sm:px-3.5 py-1.5 rounded-full text-[11px] sm:text-xs font-bold transition-all duration-200 cursor-pointer whitespace-nowrap shadow-2xs shrink-0 flex items-center gap-1.5 ${
                    isActive
                      ? isJewellery
                        ? "bg-[#1B1E26] text-[#F2E3BF] border border-[#1B1E26]"
                        : "bg-[#111D32] text-white border border-[#111D32]"
                      : isJewellery
                      ? "bg-white text-[#1B1E26] border border-[#DDE0EA] hover:border-[#B89348]"
                      : "bg-white text-[#161B26] border border-[#E5DFD5] hover:bg-[#FCFBF8] hover:border-[#A45D3D]"
                  }`}
                >
                  <span>{dept.icon}</span>
                  <span>{dept.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      </ScrollReveal>

      {/* Mobile: Compact 3D Horizontal Snap Small-Cards Strip | Desktop: 5/6-Col 3D Cards */}
      <div className="luxury-3d-stage">
        <div
          role="region"
          aria-label="Subcategories"
          tabIndex={0}
          className="luxury-snap-strip flex flex-nowrap overflow-x-auto gap-3 -mx-4 px-4 pb-3 md:mx-0 md:px-0 md:pb-0 md:overflow-visible md:grid md:grid-cols-3 lg:grid-cols-5 md:gap-4"
        >
          {filteredSubcategories.map((sub) => {
            const meta = getSubcategoryMeta(sub.slug, sub.imageUrl, sub.parentName, isJewellery);
            const subHref = isJewellery
              ? `/shop?store=jewellery&category=${sub.slug}`
              : `/shop?category=${sub.slug}`;
            const imgSrc = failedImages[sub.id] ? fallbackImg : meta.image;
            return (
              <Link
                key={sub.id}
                href={subHref}
                prefetch={true}
                className={`luxury-3d-card luxury-card-hover group relative shrink-0 w-[43vw] max-w-[168px] md:w-auto md:max-w-none aspect-[3/4] rounded-2xl sm:rounded-3xl overflow-hidden border shadow-sm flex flex-col justify-end p-3 sm:p-4 cursor-pointer ${
                  isJewellery
                    ? "bg-[#181B24] border-[#DDE0EA] hover:border-[#C5A059]"
                    : "bg-[#111D32] border-[#E5DFD5] hover:border-[#A45D3D]"
                }`}
              >
                <Image
                  src={imgSrc}
                  alt={sub.name}
                  fill
                  sizes="(max-width: 768px) 44vw, (max-width: 1280px) 20vw, 17vw"
                  onError={() =>
                    setFailedImages((prev) =>
                      prev[sub.id] ? prev : { ...prev, [sub.id]: true }
                    )
                  }
                  className="object-cover transition-transform duration-700 ease-out group-hover:scale-108"
                />
                <div
                  className={`absolute inset-0 bg-gradient-to-t ${
                    isJewellery
                      ? "from-[#141720]/95 via-[#181B24]/38 to-transparent"
                      : "from-[#111D32]/95 via-[#111D32]/40 to-transparent"
                  }`}
                />

                <div className="relative z-10 space-y-1">
                  <span
                    className={`inline-block px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider shadow-2xs ${
                      isJewellery
                        ? "bg-[#1E232E]/90 text-[#F2E3BF] border border-[#D4B46A]/45"
                        : "bg-white text-[#111D32]"
                    }`}
                  >
                    {meta.tag}
                  </span>
                  <h3
                    className={`font-display text-xs sm:text-sm font-bold leading-snug line-clamp-2 transition-colors ${
                      isJewellery
                        ? "text-white group-hover:text-[#F2E3BF]"
                        : "text-white group-hover:text-[#F5E4D8]"
                    }`}
                  >
                    {sub.name}
                  </h3>
                  <p className="text-[10px] text-white/75 line-clamp-1 hidden sm:block">
                    {meta.subtitle}
                  </p>
                  <div
                    className={`pt-0.5 flex items-center gap-1 text-[10px] sm:text-xs font-bold group-hover:translate-x-1 transition-transform ${
                      isJewellery ? "text-[#D9BE80]" : "text-[#E6C4AD]"
                    }`}
                  >
                    <span>Explore</span>
                    <span>→</span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
