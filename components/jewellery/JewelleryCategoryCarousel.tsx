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
  const catSummary = categories
    .slice(0, 4)
    .map((c) => c.name)
    .join(", ");

  return (
    <LayeredCategoryCarousel
      store="jewellery"
      badgeLabel={segment ? `${segment.toUpperCase()} Collections` : "Curated Collections"}
      heading="Explore Jewellery Categories"
      subtitle={
        segment
          ? catSummary
            ? `Curated ${segment} pieces crafted across ${catSummary}.`
            : `Curated ${segment} fine jewellery silhouettes crafted with artisan detail.`
          : "From statement bridal sets to lightweight everyday essentials in gold, silver & artificial finishes."
      }
      headingId="explore-jewellery-categories-heading"
      categories={categories}
      products={products}
      segment={segment}
    />
  );
}
