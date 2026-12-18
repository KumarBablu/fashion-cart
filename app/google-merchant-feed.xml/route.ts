import { NextResponse } from "next/server";
import { getDb, type StoreType } from "@/lib/db";
import { normalizeImageUrl } from "@/lib/utils/imageUrl";

export const dynamic = "force-dynamic";

type FeedVariant = {
  id: string;
  sku: string;
  colour: string;
  size: string;
  price: { toString(): string } | number | string;
  compareAtPrice: { toString(): string } | number | string | null;
  stockQuantity: number;
};

type FeedImage = {
  imageUrl: string;
  variantId: string | null;
  sortOrder: number;
};

type FeedProduct = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  department: string | null;
  subcategory: string | null;
  categoryPath: string | null;
  productType: string | null;
  brand: string | null;
  fabric: string | null;
  material: string | null;
  pattern: string | null;
  fit: string | null;
  occasion: string | null;
  category: { name: string; slug: string } | null;
  images: FeedImage[];
  variants: FeedVariant[];
};

function getBaseUrl(): string {
  const raw =
    process.env.NEXT_PUBLIC_APP_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : null) ||
    "https://fashioncartstore.vercel.app";
  return raw.replace(/\/+$/, "");
}

function escapeXml(value: string): string {
  return value
    // Strip characters disallowed in XML 1.0
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function cleanText(value: string | null | undefined, maxLength: number): string {
  if (!value) return "";
  const stripped = value
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (stripped.length <= maxLength) return stripped;
  return stripped.slice(0, maxLength - 3).trimEnd() + "...";
}

function toAbsoluteImageUrl(rawUrl: string | null | undefined, baseUrl: string): string | null {
  const normalized = normalizeImageUrl(rawUrl);
  if (!normalized || normalized.startsWith("data:")) return null;
  if (/^https?:\/\//i.test(normalized)) return normalized;
  if (normalized.startsWith("//")) return `https:${normalized}`;
  if (normalized.startsWith("/")) return `${baseUrl}${normalized}`;
  return null;
}

function inferGender(product: FeedProduct, store: StoreType): "female" | "male" | "unisex" {
  const haystack = [
    product.department,
    product.categoryPath,
    product.category?.name,
    product.subcategory,
    product.productType,
    product.name,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  if (/\b(women|woman|womens|ladies|female|girl|girls|saree|sari|kurti|lehenga|dupatta|salwar|anarkali|blouse|mangalsutra|maang tikka|jhumka)\b/.test(haystack)) {
    return "female";
  }
  if (/\b(men|man|mens|male|boy|boys|sherwani|boxer)\b/.test(haystack)) {
    return "male";
  }
  return store === "jewellery" ? "female" : "unisex";
}

function inferGoogleProductCategory(product: FeedProduct, store: StoreType): string {
  const haystack = [
    product.productType,
    product.subcategory,
    product.categoryPath,
    product.category?.name,
    product.name,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  if (store === "jewellery") {
    if (/\b(earring|jhumka|stud|chandbali|hoop)\b/.test(haystack)) return "194"; // Earrings
    if (/\b(necklace|choker|pendant|mangalsutra|haar|chain)\b/.test(haystack)) return "196"; // Necklaces
    if (/\b(ring)\b/.test(haystack) && !/\bearring/.test(haystack)) return "200"; // Rings
    if (/\b(bangle|bracelet|kada|cuff)\b/.test(haystack)) return "191"; // Bracelets
    if (/\b(anklet|payal)\b/.test(haystack)) return "189"; // Anklets
    return "188"; // Jewelry
  }

  if (/\b(saree|sari)\b/.test(haystack)) return "5424"; // Saris
  if (/\b(kurta|kurti|anarkali|tunic)\b/.test(haystack)) return "212"; // Shirts & Tops
  if (/\b(t-shirt|tee|polo)\b/.test(haystack)) return "212"; // Shirts & Tops
  if (/\b(shirt)\b/.test(haystack)) return "212"; // Shirts & Tops
  if (/\b(dress|gown|frock)\b/.test(haystack)) return "2271"; // Dresses
  if (/\b(jean|denim|trouser|pant|palazzo|legging|salwar)\b/.test(haystack)) return "204"; // Pants
  if (/\b(jacket|blazer|coat|hoodie|sweater|cardigan)\b/.test(haystack)) return "5598"; // Outerwear
  if (/\b(lehenga|skirt)\b/.test(haystack)) return "1581"; // Skirts
  return "1604"; // Clothing
}

function buildItemDescription(product: FeedProduct, store: StoreType): string {
  const existing = cleanText(product.description, 4500);
  if (existing.length >= 25) return existing;

  const details = [
    product.brand ? `Brand: ${product.brand}.` : null,
    product.material || product.fabric ? `Material: ${product.material || product.fabric}.` : null,
    product.pattern ? `Pattern: ${product.pattern}.` : null,
    product.fit ? `Fit: ${product.fit}.` : null,
    product.occasion ? `Occasion: ${product.occasion}.` : null,
  ]
    .filter(Boolean)
    .join(" ");

  const suffix =
    store === "jewellery"
      ? "Shop authentic fine jewellery at Fashion CART with fast delivery across India."
      : "Shop curated premium apparel at Fashion CART with fast delivery across India.";

  return cleanText([existing || product.name, details, suffix].filter(Boolean).join(" "), 5000);
}

function buildFeedItemId(prefix: string, sku: string, variantId: string): string {
  const cleanedSku = sku.replace(/[^a-zA-Z0-9._-]/g, "").trim();
  const candidate = cleanedSku ? `${prefix}-${cleanedSku}` : `${prefix}-${variantId}`;
  if (candidate.length <= 50) return candidate;
  return `${prefix}-${variantId}`.slice(0, 50);
}

function buildXmlItemsForStore(
  products: FeedProduct[],
  store: StoreType,
  baseUrl: string
): string[] {
  const prefix = store === "jewellery" ? "JW" : "GR";
  const storeLabel = store === "jewellery" ? "Jewellery" : "Garments";
  const items: string[] = [];

  for (const product of products) {
    if (!product.slug || !product.variants || product.variants.length === 0) continue;

    const productUrl =
      store === "jewellery"
        ? `${baseUrl}/products/${encodeURIComponent(product.slug)}?store=jewellery`
        : `${baseUrl}/products/${encodeURIComponent(product.slug)}`;

    const brand = cleanText(product.brand, 70) || "Fashion CART";
    const description = buildItemDescription(product, store);
    const gender = inferGender(product, store);
    const googleCategory = inferGoogleProductCategory(product, store);
    const productType = cleanText(
      product.categoryPath ||
        [storeLabel, product.category?.name, product.subcategory].filter(Boolean).join(" > "),
      750
    );
    const itemGroupId = `${prefix}-${product.id}`.slice(0, 50);

    // Pre-normalize all valid absolute product images in sort order
    const normalizedImages = product.images
      .map((img) => ({
        variantId: img.variantId,
        url: toAbsoluteImageUrl(img.imageUrl, baseUrl),
      }))
      .filter((img): img is { variantId: string | null; url: string } => Boolean(img.url));

    if (normalizedImages.length === 0) continue;

    const multiVariant = product.variants.length > 1;

    for (const variant of product.variants) {
      const sellingPrice = Number(variant.price);
      if (!Number.isFinite(sellingPrice) || sellingPrice <= 0) continue;

      const compareAt = variant.compareAtPrice ? Number(variant.compareAtPrice) : null;
      const onSale = Boolean(compareAt && Number.isFinite(compareAt) && compareAt > sellingPrice);
      const listPrice = onSale ? (compareAt as number) : sellingPrice;

      // Pick variant-specific image first, then fall back to product gallery
      const variantPrimary = normalizedImages.find((img) => img.variantId === variant.id);
      const orderedUniqueUrls = Array.from(
        new Set([
          ...(variantPrimary ? [variantPrimary.url] : []),
          ...normalizedImages.map((img) => img.url),
        ])
      );
      const primaryImage = orderedUniqueUrls[0];
      const additionalImages = orderedUniqueUrls.slice(1, 11);

      const colour = cleanText(variant.colour, 100);
      const size = cleanText(variant.size, 100);

      const titleParts = [cleanText(product.name, 120)];
      if (multiVariant) {
        if (colour && !product.name.toLowerCase().includes(colour.toLowerCase())) {
          titleParts.push(colour);
        }
        if (
          size &&
          !/^(free|one)\s*size$/i.test(size) &&
          !product.name.toLowerCase().includes(size.toLowerCase())
        ) {
          titleParts.push(`Size ${size}`);
        }
      }
      const title = cleanText(titleParts.join(" - "), 150);

      const availability = variant.stockQuantity > 0 ? "in_stock" : "out_of_stock";
      const shippingCost = sellingPrice >= 999 ? "0.00" : "49.00";
      const feedId = buildFeedItemId(prefix, variant.sku, variant.id);

      const lines = [
        "    <item>",
        `      <g:id>${escapeXml(feedId)}</g:id>`,
        `      <g:item_group_id>${escapeXml(itemGroupId)}</g:item_group_id>`,
        `      <g:title>${escapeXml(title)}</g:title>`,
        `      <g:description>${escapeXml(description)}</g:description>`,
        `      <g:link>${escapeXml(productUrl)}</g:link>`,
        `      <g:image_link>${escapeXml(primaryImage)}</g:image_link>`,
        ...additionalImages.map(
          (url) => `      <g:additional_image_link>${escapeXml(url)}</g:additional_image_link>`
        ),
        `      <g:availability>${availability}</g:availability>`,
        `      <g:price>${listPrice.toFixed(2)} INR</g:price>`,
        ...(onSale ? [`      <g:sale_price>${sellingPrice.toFixed(2)} INR</g:sale_price>`] : []),
        `      <g:brand>${escapeXml(brand)}</g:brand>`,
        "      <g:condition>new</g:condition>",
        "      <g:identifier_exists>false</g:identifier_exists>",
        `      <g:google_product_category>${googleCategory}</g:google_product_category>`,
        ...(productType ? [`      <g:product_type>${escapeXml(productType)}</g:product_type>`] : []),
        ...(colour ? [`      <g:color>${escapeXml(colour)}</g:color>`] : []),
        ...(size ? [`      <g:size>${escapeXml(size)}</g:size>`] : []),
        `      <g:gender>${gender}</g:gender>`,
        "      <g:age_group>adult</g:age_group>",
        "      <g:shipping>",
        "        <g:country>IN</g:country>",
        "        <g:service>Standard Delivery</g:service>",
        `        <g:price>${shippingCost} INR</g:price>`,
        "      </g:shipping>",
        "    </item>",
      ];

      items.push(lines.join("\n"));
    }
  }

  return items;
}

async function fetchStoreProducts(store: StoreType): Promise<FeedProduct[]> {
  return getDb(store)
    .product.findMany({
      where: { status: "ACTIVE" },
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        department: true,
        subcategory: true,
        categoryPath: true,
        productType: true,
        brand: true,
        fabric: true,
        material: true,
        pattern: true,
        fit: true,
        occasion: true,
        category: { select: { name: true, slug: true } },
        images: {
          orderBy: { sortOrder: "asc" },
          select: { imageUrl: true, variantId: true, sortOrder: true },
        },
        variants: {
          where: { isActive: true },
          orderBy: { price: "asc" },
          select: {
            id: true,
            sku: true,
            colour: true,
            size: true,
            price: true,
            compareAtPrice: true,
            stockQuantity: true,
          },
        },
      },
    })
    .catch((err) => {
      console.error(`[google-merchant-feed] Failed to load ${store} products:`, err);
      return [];
    });
}

export async function GET() {
  const baseUrl = getBaseUrl();

  const [garmentsProducts, jewelleryProducts] = await Promise.all([
    fetchStoreProducts("garments"),
    fetchStoreProducts("jewellery"),
  ]);

  const items = [
    ...buildXmlItemsForStore(garmentsProducts, "garments", baseUrl),
    ...buildXmlItemsForStore(jewelleryProducts, "jewellery", baseUrl),
  ];

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">',
    "  <channel>",
    "    <title>Fashion CART — Product Feed</title>",
    `    <link>${escapeXml(baseUrl)}</link>`,
    "    <description>Curated apparel, ethnic wear, and fine jewellery from Fashion CART.</description>",
    ...items,
    "  </channel>",
    "</rss>",
  ].join("\n");

  return new NextResponse(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
