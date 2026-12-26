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
  themeClass: string;
  ctaLabel: string;
};

export const JEWELLERY_SEGMENTS: JewellerySegmentConfig[] = [
  {
    id: "GOLD",
    slug: "gold",
    title: "Gold Jewellery",
    shortLabel: "Gold",
    kicker: "24K & 22K Heirloom Gold",
    badge: "24K & 22K Gold Craft",
    tagline: "Bridal Kundan, Antique Temple Haar & Micro-Plated Gold",
    description:
      "Lustrous 24K and 22K gold-finished chokers, sacred temple haars, and heirloom bridal kadas crafted with warm metallic radiance.",
    craftPoints: ["24K & 22K Gold Finish", "Temple & Bridal Kundan", "Warm Heritage Polish"],
    heroImage:
      "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=1200&auto=format&fit=crop&q=85",
    accentHex: "#F0C850",
    surfaceBg: "from-[#281E09] via-[#41300E] to-[#1A1304]",
    badgeBg: "bg-gradient-to-r from-[#FFF0B8] via-[#E5B83B] to-[#C8961E]",
    badgeText: "text-[#1E1402]",
    cardBorder: "border-[#E5B83B]/65 hover:border-[#FFF0B8]",
    themeClass: "theme-jewellery-gold",
    ctaLabel: "Explore Gold",
  },
  {
    id: "SILVER",
    slug: "silver",
    title: "Silver Jewellery",
    shortLabel: "Silver",
    kicker: "925 Sterling Silver",
    badge: "925 Sterling & Rhodium",
    tagline: "Sterling 925 Minimalism, Rhodium Solitaires & Moonlit Drops",
    description:
      "Crisp 925 sterling silver earrings, rhodium-polished cocktail rings, and sculptural white-metal accents for refined poise.",
    craftPoints: ["925 Sterling Silver", "High-Lustre Rhodium", "Moonlit Everyday Wear"],
    heroImage:
      "https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?w=1200&auto=format&fit=crop&q=85",
    accentHex: "#E2EEFF",
    surfaceBg: "from-[#1A2433] via-[#273549] to-[#121A26]",
    badgeBg: "bg-gradient-to-r from-[#FFFFFF] via-[#E2E8F0] to-[#CBD5E1]",
    badgeText: "text-[#0F172A]",
    cardBorder: "border-[#E2E8F0]/70 hover:border-white",
    themeClass: "theme-jewellery-silver",
    ctaLabel: "Explore Silver",
  },
  {
    id: "ARTIFICIAL",
    slug: "artificial",
    title: "Artificial Jewellery",
    shortLabel: "Artificial",
    kicker: "Handcrafted Fashion Jewellery",
    badge: "Fashion, Pearl & CZ",
    tagline: "Handcrafted Pearl Studs, Crystal Drops & Contemporary Sets",
    description:
      "Featherlight statement earrings, Austrian pearl clusters, crystal hoops, and expressive party jewellery crafted in skin-safe alloy.",
    craftPoints: ["Cultured Pearls & CZ", "Featherlight Alloy", "Party & Festive Trends"],
    heroImage:
      "https://images.unsplash.com/photo-1630019852942-f89202989a59?w=1200&auto=format&fit=crop&q=85",
    accentHex: "#F9A8D4",
    surfaceBg: "from-[#3B1026] via-[#591839] to-[#270918]",
    badgeBg: "bg-gradient-to-r from-[#FCE7F3] via-[#F472B6] to-[#EC4899]",
    badgeText: "text-[#3B0A22]",
    cardBorder: "border-[#F472B6]/65 hover:border-[#FBCFE8]",
    themeClass: "theme-jewellery-artificial",
    ctaLabel: "Explore Artificial",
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
 * Only explicit admin/CSV segment selections (`specifications.jewellery_segment`,
 * `department`, or segment-named category) resolve to GOLD or SILVER.
 * Untagged or legacy jewellery listings default strictly to ARTIFICIAL.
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

  // All untagged or legacy jewellery listings without explicit GOLD/SILVER tag belong to ARTIFICIAL
  return "ARTIFICIAL";
}

export function collectSegmentCategoryIds(
  products: Array<{ category?: { id?: string | null; parent?: { id?: string | null } | null } | null }>
): Set<string> {
  const ids = new Set<string>();
  for (const p of products) {
    if (p.category?.id) ids.add(p.category.id);
    if (p.category?.parent?.id) ids.add(p.category.parent.id);
  }
  return ids;
}

export function scopeCategoryTreeByIds<
  T extends { id: string; parentId?: string | null; children?: { id: string }[] }
>(categories: T[], matchingIds: Set<string>): T[] {
  if (matchingIds.size === 0) return [];
  return categories
    .filter(
      (cat) =>
        matchingIds.has(cat.id) ||
        (cat.children || []).some((ch) => matchingIds.has(ch.id))
    )
    .map((cat) => {
      if (!cat.children) return cat;
      const matchingSubs = cat.children.filter((ch) => matchingIds.has(ch.id));
      return {
        ...cat,
        children: matchingSubs.length > 0 ? matchingSubs : cat.children,
      };
    });
}

export function scopeFlatCategoriesByIds<
  T extends { id: string; parentId?: string | null }
>(categories: T[], matchingIds: Set<string>): T[] {
  if (matchingIds.size === 0) return [];
  return categories.filter(
    (c) =>
      matchingIds.has(c.id) ||
      (!c.parentId && categories.some((ch) => ch.parentId === c.id && matchingIds.has(ch.id)))
  );
}
