import { describe, it, expect } from "vitest";
import { deriveCategoryCode, formatListingPrefix } from "@/lib/products/listing-code";

describe("JYOMERA Listing ID & Category SKU Prefix Generator", () => {
  it("maps known Garments & Jewellery categories to deterministic codes", () => {
    expect(deriveCategoryCode("Embroidered Silk Kurtis")).toBe("ESK");
    expect(deriveCategoryCode("Mulberry Silk Sarees")).toBe("MSS");
    expect(deriveCategoryCode("T-Shirts")).toBe("TEE");
    expect(deriveCategoryCode("Bridal Accents & Naths")).toBe("BAN");
    expect(deriveCategoryCode("Men's Royal Jewellery")).toBe("MRJ");
    expect(deriveCategoryCode("Kundan Chokers")).toBe("KCH");
  });

  it("generates store-scoped JYO prefixes cleanly including custom new categories", () => {
    expect(formatListingPrefix("garments", "Cocktail & Midi Dresses")).toBe("JYO-GAR-CMD");
    expect(formatListingPrefix("jewellery", "Bridal Accents & Naths")).toBe("JYO-JW-BAN");
    expect(formatListingPrefix("jewellery", "Emerald Royal Polki Sets")).toBe("JYO-JW-ERP");
  });
});
