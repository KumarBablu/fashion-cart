export type JewellerySegment = "GOLD" | "SILVER" | "ARTIFICIAL";
export type JewellerySegmentSlug = "gold" | "silver" | "artificial";

export type JewellerySegmentConfig = {
  id: JewellerySegment;
  slug: JewellerySegmentSlug;
  title: string;
  shortLabel: string;
  kicker: string;
  badge: string;
  tagline: string;
  description: string;
  craftPoints: string[];
  heroImage: string;
  accentHex: string;
  surfaceBg: string;
  badgeBg: string;
  badgeText: string;
  cardBorder: string;
  ctaLabel: string;
};

export const JEWELLERY_SEGMENTS: JewellerySegmentConfig[] = [
  {
    id: "GOLD",
    slug: "gold",
    title: "Gold Jewellery",
    shortLabel: "Gold",
    kicker: "Sovereign Gold Vault",
    badge: "24K & 22K Gold Craft",
    tagline: "Bridal Kundan, Antique Temple Haar & Micro-Plated Gold",
    description:
      "Lustrous 24K and 22K gold-finished chokers, sacred temple haars, and heirloom bridal kadas crafted with warm metallic radiance.",
    craftPoints: ["24K & 22K Gold Finish", "Temple & Bridal Kundan", "Warm Heritage Polish"],
    heroImage:
      "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=1200&auto=format&fit=crop&q=85",
    accentHex: "#D4AF37",
    surfaceBg: "from-[#1A160B] via-[#2A2210] to-[#120F07]",
    badgeBg: "bg-gradient-to-r from-[#F3DF9E] via-[#D4AF37] to-[#B68D2C]",
    badgeText: "text-[#141006]",
    cardBorder: "border-[#D4AF37]/55 hover:border-[#F3DF9E]",
    ctaLabel: "Enter Gold House",
  },
  {
    id: "SILVER",
    slug: "silver",
    title: "Silver Jewellery",
    shortLabel: "Silver",
    kicker: "Sterling & Platinum Vault",
    badge: "925 Sterling & Rhodium",
    tagline: "Sterling 925 Minimalism, Rhodium Solitaires & Moonlit Drops",
    description:
      "Crisp 925 sterling silver earrings, rhodium-polished cocktail rings, and sculptural white-metal accents for refined poise.",
    craftPoints: ["925 Sterling Silver", "High-Lustre Rhodium", "Moonlit Everyday Wear"],
    heroImage:
      "https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?w=1200&auto=format&fit=crop&q=85",
    accentHex: "#CBD5E1",
    surfaceBg: "from-[#12161F] via-[#1E2533] to-[#0D1017]",
    badgeBg: "bg-gradient-to-r from-[#F8FAFC] via-[#CBD5E1] to-[#94A3B8]",
    badgeText: "text-[#0F172A]",
    cardBorder: "border-[#CBD5E1]/50 hover:border-white",
    ctaLabel: "Enter Silver House",
  },
  {
    id: "ARTIFICIAL",
    slug: "artificial",
    title: "Artificial Jewellery",
    shortLabel: "Artificial",
    kicker: "Statement & Fashion Atelier",
    badge: "Fashion, Pearl & CZ",
    tagline: "Handcrafted Pearl Studs, Crystal Drops & Contemporary Sets",
    description:
      "Featherlight statement earrings, Austrian pearl clusters, crystal hoops, and expressive party jewellery crafted in skin-safe alloy.",
    craftPoints: ["Cultured Pearls & CZ", "Featherlight Alloy", "Party & Festive Trends"],
    heroImage:
      "https://images.unsplash.com/photo-1630019852942-f89202989a59?w=1200&auto=format&fit=crop&q=85",
    accentHex: "#E6A897",
    surfaceBg: "from-[#1E141B] via-[#311F2A] to-[#140C11]",
    badgeBg: "bg-gradient-to-r from-[#FCE7DF] via-[#E6A897] to-[#C87D6B]",
    badgeText: "text-[#1E1117]",
    cardBorder: "border-[#E6A897]/50 hover:border-[#FCE7DF]",
    ctaLabel: "Enter Artificial House",
  },
];

export function normalizeJewellerySegment(raw?: string | null): JewellerySegmentSlug | null {
  const clean = (raw || "").trim().toLowerCase();
  if (!clean) return null;
  if (clean === "gold" || clean.startsWith("gold ")) return "gold";
  if (clean === "silver" || clean.startsWith("silver ")) return "silver";
  if (clean === "artificial" || clean.startsWith("artificial ")) return "artificial";
  return null;
}

export function segmentSlugToId(slug: JewellerySegmentSlug): JewellerySegment {
  if (slug === "silver") return "SILVER";
  if (slug === "artificial") return "ARTIFICIAL";
  return "GOLD";
}

export function getSegmentConfig(slug?: string | null): JewellerySegmentConfig | null {
  const norm = normalizeJewellerySegment(slug);
  if (!norm) return null;
  return JEWELLERY_SEGMENTS.find((s) => s.slug === norm) ?? null;
}

type SegmentClassifiableProduct = {
  department?: string | null;
  material?: string | null;
  name?: string | null;
  specifications?: unknown;
  category?: {
    name?: string | null;
    slug?: string | null;
    parent?: { name?: string | null; slug?: string | null } | null;
  } | null;
};

/**
 * Resolves whether a jewellery listing belongs to GOLD, SILVER, or ARTIFICIAL.
 * Explicit admin selections (`department` / `specifications.jewellery_segment` / category)
 * always take priority over material/title classification.
 */
export function resolveProductJewellerySegment(
  product: SegmentClassifiableProduct
): JewellerySegment {
  const specs =
    product.specifications && typeof product.specifications === "object"
      ? (product.specifications as Record<string, unknown>)
      : {};

  const explicitCandidates = [
    typeof specs.jewellery_segment === "string" ? specs.jewellery_segment : "",
    product.department || "",
    product.category?.slug || "",
    product.category?.name || "",
    product.category?.parent?.slug || "",
    product.category?.parent?.name || "",
  ];

  for (const candidate of explicitCandidates) {
    const normalized = normalizeJewellerySegment(candidate);
    if (normalized) return segmentSlugToId(normalized);
  }

  // Smart fallback classification for legacy products by metal/finish/title
  const plating = String(specs.plating || "").toLowerCase();
  const metalType = String(specs.metal_type || "").toLowerCase();
  const materialType = String(specs.material_type || product.material || "").toLowerCase();
  const nameLower = String(product.name || "").toLowerCase();
  const combined = `${nameLower} ${materialType} ${metalType} ${plating}`;

  // Silver / Sterling / Rhodium / White Silver
  if (
    combined.includes("925 sterling silver") ||
    combined.includes("sterling silver") ||
    combined.includes("rhodium") ||
    (combined.includes("silver") && !combined.includes("gold silver"))
  ) {
    return "SILVER";
  }

  // Heritage Gold Craft / 24K / 22K / Temple / Kundan / Gold-finish pieces
  if (
    nameLower.includes("gold") ||
    nameLower.includes("kundan") ||
    nameLower.includes("temple") ||
    nameLower.includes("chandbali") ||
    plating.includes("22k") ||
    plating.includes("24k") && (materialType === "" || materialType.includes("gold"))
  ) {
    return "GOLD";
  }

  // Fashion / Pearl / Crystal / Alloy / Artificial
  return "ARTIFICIAL";
}
