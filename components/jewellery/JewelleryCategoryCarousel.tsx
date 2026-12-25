"use client";

import LayeredCategoryCarousel, {
  type CategorySlideItem,
  type CategoryProductPreview,
} from "@/components/home/LayeredCategoryCarousel";

export type { CategorySlideItem, CategoryProductPreview };

export default function JewelleryCategoryCarousel({
  categories = [],
  products = [],
}: {
  categories: CategorySlideItem[];
  products?: CategoryProductPreview[];
}) {
  return (
    <LayeredCategoryCarousel
      store="jewellery"
      badgeLabel="Curated Collections"
      heading="Explore Jewellery Categories"
      subtitle="From statement bridal sets to lightweight everyday essentials in gold and silver tones."
      headingId="explore-jewellery-categories-heading"
      categories={categories}
      products={products}
    />
  );
}
