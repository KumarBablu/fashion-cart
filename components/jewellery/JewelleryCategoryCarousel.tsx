"use client";

import LayeredCategoryCarousel, {
  type CategorySlideItem,
  type CategoryProductPreview,
} from "@/components/home/LayeredCategoryCarousel";

export type { CategorySlideItem, CategoryProductPreview };

export default function JewelleryCategoryCarousel({
  categories = [],
  products = [],
  segment,
}: {
  categories: CategorySlideItem[];
  products?: CategoryProductPreview[];
  segment?: string | null;
}) {
  return (
    <LayeredCategoryCarousel
      store="jewellery"
      badgeLabel={segment ? `${segment.toUpperCase()} Collections` : "Curated Collections"}
      heading="Explore Jewellery Categories"
      subtitle={
        segment
          ? `Curated ${segment} pieces crafted across necklaces, jhumkas, kadas & rings.`
          : "From statement bridal sets to lightweight everyday essentials in gold, silver & artificial finishes."
      }
      headingId="explore-jewellery-categories-heading"
      categories={categories}
      products={products}
      segment={segment}
    />
  );
}
