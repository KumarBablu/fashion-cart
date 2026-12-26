import { describe, it, expect } from "vitest";
import { buildWordSuggestions } from "@/lib/search/suggestions";

const GARMENT_SOURCE = {
  categories: [
    { name: "Silk Sarees", slug: "silk-sarees", parentId: null },
    { name: "Embroidered Silk Kurtis", slug: "embroidered-silk-kurtis", parentId: "1" },
  ],
  products: [
    {
      name: "Varanasi Mulberry Silk Saree",
      brand: "JYOMERA Atelier",
      material: "100% Pure Mulberry Silk",
      occasion: "Wedding & Festive",
      category: { name: "Silk Sarees", slug: "silk-sarees" },
    },
    {
      name: "Royal Kashmiri Embroidered Kurti Set",
      brand: "JYOMERA Atelier",
      material: "Chanderi Cotton",
      occasion: "Festive",
      category: { name: "Embroidered Silk Kurtis", slug: "embroidered-silk-kurtis" },
    },
  ],
};

const JEWELLERY_SOURCE = {
  categories: [
    { name: "Earrings & Jhumkas", slug: "earrings-jhumkas", parentId: null },
    { name: "Necklaces & Bridal Sets", slug: "necklaces-sets", parentId: null },
  ],
  products: [
    {
      name: "Estailo Pearl Drop Minimal Earrings",
      brand: "Estailo",
      material: "Freshwater Pearl & Brass",
      occasion: "Evening Gala",
      category: { name: "Earrings & Jhumkas", slug: "earrings-jhumkas" },
    },
  ],
};

describe("Word-Based Global Search Suggestions", () => {
  it("suggests Garments categories, titles, and materials when typing partial words", () => {
    const res = buildWordSuggestions("kur", GARMENT_SOURCE);
    expect(res.length).toBeGreaterThan(0);
    expect(res.some((s) => s.text.toLowerCase().includes("kurti"))).toBe(true);
  });

  it("suggests Jewellery categories and product word completions accurately", () => {
    const res = buildWordSuggestions("pea", JEWELLERY_SOURCE);
    expect(res.length).toBeGreaterThan(0);
    expect(res.some((s) => s.text.toLowerCase().includes("pearl"))).toBe(true);
  });

  it("handles multi-word partial prefix completions cleanly", () => {
    const res = buildWordSuggestions("mulberry si", GARMENT_SOURCE);
    expect(res.some((s) => s.text.toLowerCase().includes("silk"))).toBe(true);
  });
});
