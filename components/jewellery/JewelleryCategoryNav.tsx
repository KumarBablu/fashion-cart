"use client";

import StoreCategoryNav, {
  type NavCategory,
  type NavProduct,
} from "@/components/home/StoreCategoryNav";

import type { JewellerySegmentSlug } from "@/lib/jewellery/segments";

export default function JewelleryCategoryNav({
  categories = [],
  featuredProducts = [],
  activeCategorySlug,
  segment,
}: {
  categories?: NavCategory[];
  featuredProducts?: NavProduct[];
  activeCategorySlug?: string | null;
  segment?: JewellerySegmentSlug | null;
}) {
  return (
    <StoreCategoryNav
      store="jewellery"
      categories={categories}
      featuredProducts={featuredProducts}
      activeCategorySlug={activeCategorySlug}
      segment={segment}
    />
  );
}
