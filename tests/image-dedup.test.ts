import { describe, it, expect } from "vitest";
import {
  deduplicateImageUrls,
  deduplicateProductImages,
  getImageDedupeKey,
} from "@/lib/utils/imageUrl";

describe("Product Listing Image Deduplication", () => {
  it("normalizes and removes duplicate URLs including proxy-wrapped duplicates", () => {
    const urls = [
      "https://cdn.zeptonow.com/production/ik-seo/cms/product_variant/img1.jpeg",
      "https://cdn.zeptonow.com/production/ik-seo/cms/product_variant/img1.jpeg ",
      "/api/proxy-image?url=https%3A%2F%2Fcdn.zeptonow.com%2Fproduction%2Fik-seo%2Fcms%2Fproduct_variant%2Fimg1.jpeg",
      "https://cdn.zeptonow.com/production/ik-seo/cms/product_variant/img2.jpeg",
      "",
      null,
    ];

    const deduped = deduplicateImageUrls(urls);
    expect(deduped).toEqual([
      "https://cdn.zeptonow.com/production/ik-seo/cms/product_variant/img1.jpeg",
      "https://cdn.zeptonow.com/production/ik-seo/cms/product_variant/img2.jpeg",
    ]);
  });

  it("preserves metadata of first image record when deduplicating product image objects", () => {
    const records = [
      { id: "1", imageUrl: "https://example.com/a.jpg", altText: "Angle 1", variantId: null },
      { id: "2", imageUrl: "https://example.com/a.jpg", altText: "Duplicate Angle 1", variantId: null },
      { id: "3", imageUrl: "https://example.com/b.jpg", altText: "Angle 2", variantId: null },
      { id: "4", imageUrl: "https://example.com/b.jpg", altText: "Duplicate Angle 2", variantId: null },
    ];

    const deduped = deduplicateProductImages(records);
    expect(deduped.map((r) => r.id)).toEqual(["1", "3"]);
    expect(deduped.map((r) => getImageDedupeKey(r.imageUrl))).toEqual([
      "https://example.com/a.jpg",
      "https://example.com/b.jpg",
    ]);
  });
});
