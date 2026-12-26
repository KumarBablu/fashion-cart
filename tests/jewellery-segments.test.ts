import { describe, it, expect } from "vitest";
import {
  JEWELLERY_SEGMENTS,
  getSegmentConfig,
  normalizeJewellerySegment,
  resolveProductJewellerySegment,
  segmentSlugToId,
} from "@/lib/jewellery/segments";
import { getStoreSwitchDestination } from "@/lib/utils/storeContext";

describe("JYOMERA Jewellery Segments (GOLD, SILVER, ARTIFICIAL)", () => {
  it("normalizes and maps segment slugs cleanly", () => {
    expect(JEWELLERY_SEGMENTS.map((s) => s.id)).toEqual(["GOLD", "SILVER", "ARTIFICIAL"]);
    expect(normalizeJewellerySegment("Gold")).toBe("gold");
    expect(normalizeJewellerySegment("SILVER")).toBe("silver");
    expect(normalizeJewellerySegment("artificial ")).toBe("artificial");
    expect(normalizeJewellerySegment("all")).toBeNull();
    expect(segmentSlugToId("gold")).toBe("GOLD");
    expect(segmentSlugToId("silver")).toBe("SILVER");
    expect(segmentSlugToId("artificial")).toBe("ARTIFICIAL");
    expect(getSegmentConfig("GOLD")?.title).toBe("Gold Jewellery");
  });

  it("prioritizes explicit admin department or specification selection over material/name hints", () => {
    expect(
      resolveProductJewellerySegment({
        department: "SILVER",
        name: "24K Gold Kundan Necklace",
        material: "22K Gold",
      })
    ).toBe("SILVER");

    expect(
      resolveProductJewellerySegment({
        specifications: { jewellery_segment: "ARTIFICIAL" },
        department: "GOLD",
        name: "Temple Gold Haar",
      })
    ).toBe("ARTIFICIAL");

    expect(
      resolveProductJewellerySegment({
        category: { name: "Silver" },
        name: "Everyday Bangle",
      })
    ).toBe("SILVER");
  });

  it("keeps untagged legacy or gold-plated/silver-plated artificial jewellery in ARTIFICIAL unless explicitly tagged GOLD or SILVER", () => {
    expect(
      resolveProductJewellerySegment({
        department: "Earrings & Jhumkas",
        material: "925 Sterling Silver Plated Brass",
        name: "Moonlit Rhodium Artificial Studs",
      })
    ).toBe("ARTIFICIAL");

    expect(
      resolveProductJewellerySegment({
        department: "Necklaces & Bridal Sets",
        material: "Gold Plated Brass",
        name: "Maharani Temple Kundan Choker",
        specifications: { plating: "24K Micron Gold Plated" },
      })
    ).toBe("ARTIFICIAL");

    expect(
      resolveProductJewellerySegment({
        department: "Earrings & Jhumkas",
        material: "Cubic Zirconia & Resin",
        name: "Luminous Pearl Drop Hoop",
      })
    ).toBe("ARTIFICIAL");
  });

  it("routes switching to Jewellery to the 3D segment selection page and drops stale segment params", () => {
    expect(getStoreSwitchDestination("jewellery", "/", new URLSearchParams(""))).toEqual({ href: "/jewellery" });
    expect(getStoreSwitchDestination("jewellery", "/garments", new URLSearchParams(""))).toEqual({
      href: "/jewellery",
    });
    expect(
      getStoreSwitchDestination("jewellery", "/shop", new URLSearchParams("store=garments&category=kurtis"))
    ).toEqual({ href: "/jewellery" });
    expect(
      getStoreSwitchDestination("garments", "/jewellery", new URLSearchParams("segment=gold"))
    ).toEqual({ href: "/garments" });
    expect(
      getStoreSwitchDestination("garments", "/shop", new URLSearchParams("store=jewellery&segment=gold&page=2"))
    ).toEqual({ href: "/shop?store=garments" });
  });
});
