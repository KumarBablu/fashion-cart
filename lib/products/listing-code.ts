const KNOWN_CATEGORY_CODES: Record<string, string> = {
  "embroidered silk kurtis": "ESK",
  "mulberry silk sarees": "MSS",
  "velvet & silk kurti sets": "VKS",
  "anarkali & gala gowns": "AGG",
  "kurta sets": "KTS",
  "kurtas & tunics": "KTN",
  kurti: "KUR",
  "t-shirts": "TEE",
  "pure french linen shirts": "FLS",
  "mandarin collar shirts": "MCS",
  "stretch denim & chinos": "SDC",
  "cocktail & midi dresses": "CMD",
  "party wear & silk tops": "PST",
  "junior festive & ethnic wear": "JFE",
  "everyday combed cotton sets": "ECC",
  "western & contemporary": "WST",
  "kids & special edits": "KID",
  women: "WMN",
  men: "MEN",
  "necklaces & bridal sets": "NBS",
  "kundan chokers": "KCH",
  "temple antique haar": "TAH",
  "earrings & jhumkas": "ERJ",
  "royal jhumkas": "RJH",
  chandbalis: "CHB",
  "stud earrings": "STE",
  "bangles & kadas": "BNK",
  "openable kadas": "OPK",
  "finger rings & solitaires": "FRS",
  "cocktail rings": "CKR",
  "bridal accents & naths": "BAN",
  "maang tikka & matha patti": "MTM",
  "men's royal jewellery": "MRJ",
  "royal kalgi & brooches": "RKB",
};

/**
 * Derives a clean 3-letter uppercase taxonomy code from any category or subcategory name.
 */
export function deriveCategoryCode(categoryName?: string | null): string {
  const cleaned = (categoryName || "").trim();
  if (!cleaned) return "GEN";

  const preset = KNOWN_CATEGORY_CODES[cleaned.toLowerCase()];
  if (preset) return preset;

  const words = cleaned
    .replace(/&/g, " ")
    .replace(/[^a-zA-Z0-9\s]/g, "")
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0 && !["and", "the", "of", "for", "with"].includes(w.toLowerCase()));

  if (words.length >= 3) {
    return `${words[0][0]}${words[1][0]}${words[2][0]}`.toUpperCase();
  }
  if (words.length === 2) {
    const first = words[0];
    const second = words[1];
    return `${first[0]}${second[0]}${(second[1] || first[1] || "X")}`.toUpperCase().slice(0, 3);
  }
  const single = words[0] || "GEN";
  if (single.length >= 3) {
    const consonants = single.slice(1).replace(/[aeiou]/gi, "");
    return `${single[0]}${consonants}${single.slice(1)}`.toUpperCase().slice(0, 3);
  }
  return single.toUpperCase().padEnd(3, "X").slice(0, 3);
}

/**
 * Builds the JYOMERA listing code prefix for a store + category name, e.g. "JYO-GAR-ESK" or "JYO-JW-BAN".
 */
export function formatListingPrefix(
  store: "garments" | "jewellery",
  categoryName?: string | null
): string {
  const storeCode = store === "jewellery" ? "JW" : "GAR";
  const catCode = deriveCategoryCode(categoryName);
  return `JYO-${storeCode}-${catCode}`;
}

/**
 * Resolves the target category metadata and computes unique JYOMERA listingId & productId
 * matching the store and tagged category/subcategory.
 */
export async function generateCategoryListingIdentifiers(
  db: any,
  store: "garments" | "jewellery",
  categoryId: string,
  options?: {
    excludeProductId?: string;
    preferredCategoryName?: string | null;
  }
): Promise<{
  listingId: string;
  productId: string;
  department: string;
  subcategory: string;
  categoryPath: string;
  prefix: string;
}> {
  const category = await db.category.findUnique({
    where: { id: categoryId },
    include: { parent: { select: { id: true, name: true, slug: true } } },
  });

  const department = category?.parent?.name || category?.name || (store === "jewellery" ? "Jewellery" : "Women");
  const subcategory = category?.name || options?.preferredCategoryName || department;
  const categoryPath = category?.parent ? `${department} > ${subcategory}` : subcategory;

  const prefix = formatListingPrefix(store, subcategory);

  // Find existing codes under this prefix in order to assign the next clean numeric sequence
  const existing = await db.product.findMany({
    where: {
      ...(options?.excludeProductId ? { id: { not: options.excludeProductId } } : {}),
      OR: [
        { listingId: { startsWith: `${prefix}-` } },
        { productId: { startsWith: `${prefix}-` } },
      ],
    },
    select: { listingId: true, productId: true },
  });

  let maxNum = 0;
  const used = new Set<string>();
  const numRegex = new RegExp(`^${prefix}-(\\d+)$`);

  for (const row of existing) {
    for (const val of [row.listingId, row.productId]) {
      if (!val) continue;
      used.add(val);
      const m = val.match(numRegex);
      if (m) {
        const n = parseInt(m[1], 10);
        if (n > maxNum) maxNum = n;
      }
    }
  }

  let nextSeq = maxNum + 1;
  let candidate = `${prefix}-${String(nextSeq).padStart(4, "0")}`;
  while (used.has(candidate)) {
    nextSeq += 1;
    candidate = `${prefix}-${String(nextSeq).padStart(4, "0")}`;
  }

  return {
    listingId: candidate,
    productId: candidate,
    department,
    subcategory,
    categoryPath,
    prefix,
  };
}
