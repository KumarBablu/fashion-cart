"use client";

import StoreCategoryNav, {
  type NavCategory,
  type NavProduct,
} from "@/components/home/StoreCategoryNav";

export default function JewelleryCategoryNav({
  categories = [],
  featuredProducts = [],
  activeCategorySlug,
}: {
  categories?: NavCategory[];
  featuredProducts?: NavProduct[];
  activeCategorySlug?: string | null;
}) {
  return (
    <StoreCategoryNav
      store="jewellery"
      categories={categories}
      featuredProducts={featuredProducts}
      activeCategorySlug={activeCategorySlug}
    />
  );
}
