import { describe, it, expect, vi } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}));

vi.mock("next/image", () => ({
  default: (props: Record<string, unknown>) =>
    React.createElement("img", { src: String(props.src || ""), alt: String(props.alt || "") }),
}));

vi.mock("next/link", () => ({
  default: ({ children, href, ...rest }: { children: React.ReactNode; href: string }) =>
    React.createElement("a", { href, ...rest }, children),
}));

import ProductsManager from "@/components/admin/ProductsManager";
import { ToastProvider } from "@/components/providers/ToastProvider";

const SAMPLE_PRODUCTS = [
  {
    id: "prod_1",
    productId: "JYO-GAR-ESK-0001",
    listingId: "JYO-GAR-ESK-0001",
    name: "Mulberry Silk Festive Kurti",
    slug: "mulberry-silk-festive-kurti",
    brand: "JYOMERA Atelier",
    fabric: "Mulberry Silk",
    department: "Kurtis & Sets",
    material: "Mulberry Silk",
    specifications: null,
    status: "ACTIVE",
    category: { id: "cat_1", name: "Kurtis", slug: "kurtis", parentId: null, parent: null },
    variants: [
      {
        id: "var_1",
        sku: "JYO-GAR-ESK-0001-M",
        colour: "Emerald",
        size: "M",
        price: 3499,
        compareAtPrice: 4499,
        stockQuantity: 8,
        isActive: true,
      },
    ],
    images: [{ id: "img_1", imageUrl: "/placeholder-garment.jpg", altText: "Kurti" }],
    createdAt: new Date("2026-12-26T00:00:00Z").toISOString(),
  },
];

const SAMPLE_CATEGORIES = [
  { id: "cat_1", name: "Kurtis", slug: "kurtis", parentId: null, isActive: true },
];

describe("Admin ProductsManager SSR & Render Safety", () => {
  it("renders cleanly without runtime errors for garments store", () => {
    const html = renderToStaticMarkup(
      React.createElement(
        ToastProvider,
        null,
        React.createElement(ProductsManager, {
          initialProducts: SAMPLE_PRODUCTS,
          categories: SAMPLE_CATEGORIES,
          store: "garments",
        })
      )
    );
    expect(html).toContain("Catalog &amp; Products Manager");
    expect(html).toContain("Mulberry Silk Festive Kurti");
  });

  it("renders cleanly without runtime errors for jewellery store including segment filter & badges", () => {
    const html = renderToStaticMarkup(
      React.createElement(
        ToastProvider,
        null,
        React.createElement(ProductsManager, {
          initialProducts: [
            {
              ...SAMPLE_PRODUCTS[0],
              id: "jw_1",
              name: "24K Temple Kundan Choker",
              slug: "24k-temple-kundan-choker",
              department: "GOLD",
              specifications: { jewellery_segment: "GOLD" },
            },
          ],
          categories: [{ id: "jw_cat_1", name: "Necklaces & Bridal Sets", slug: "necklaces-bridal-sets", parentId: null, isActive: true }],
          store: "jewellery",
        })
      )
    );
    expect(html).toContain("Jewellery Catalog &amp; Products Manager");
    expect(html).toContain("24K Temple Kundan Choker");
    expect(html).toContain("GOLD");
  });
});
