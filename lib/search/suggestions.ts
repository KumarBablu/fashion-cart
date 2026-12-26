export type SearchSuggestionItem = {
  text: string;
  kind: "query" | "category" | "material" | "brand";
  subtitle?: string;
  categorySlug?: string;
};

export type SearchSuggestSource = {
  products: {
    name: string;
    brand?: string | null;
    material?: string | null;
    fabric?: string | null;
    occasion?: string | null;
    category?: { name: string; slug: string; parent?: { name: string; slug: string } | null } | null;
  }[];
  categories: {
    name: string;
    slug: string;
    parentId?: string | null;
  }[];
};

const STOP_WORDS = new Set(["and", "with", "the", "for", "set", "style", "women", "men", "one", "size", "os", "of", "in", "on", "at", "by", "to", "a", "an"]);
const TRAILING_CONNECTORS = new Set(["of", "and", "with", "for", "the", "in", "on", "at", "by", "to", "a", "an"]);

/**
 * Generates contextual word-based search suggestions dynamically from the
 * active store's live products and categories based on the typed prefix/word.
 */
export function buildWordSuggestions(
  rawQuery: string,
  source: SearchSuggestSource,
  maxSuggestions = 8
): SearchSuggestionItem[] {
  const clean = rawQuery.trim().toLowerCase();
  if (!clean) return [];

  const tokens = clean.split(/\s+/).filter(Boolean);
  const lastToken = tokens[tokens.length - 1] || clean;

  const seen = new Set<string>();
  const scored: { score: number; item: SearchSuggestionItem }[] = [];

  const addCandidate = (score: number, item: SearchSuggestionItem) => {
    const key = `${item.kind}:${item.text.toLowerCase()}`;
    if (!item.text.trim() || seen.has(key)) return;
    seen.add(key);
    scored.push({ score, item });
  };

  // 1. Category / Subcategory matches
  for (const cat of source.categories) {
    const nameLower = cat.name.toLowerCase();
    const words = nameLower.split(/[\s&,/]+/).filter(Boolean);
    if (nameLower.startsWith(clean)) {
      addCandidate(120, { text: cat.name, kind: "category", subtitle: "Collection", categorySlug: cat.slug });
    } else if (words.some((w) => w.startsWith(lastToken))) {
      addCandidate(105, { text: cat.name, kind: "category", subtitle: "Collection", categorySlug: cat.slug });
    } else if (nameLower.includes(clean)) {
      addCandidate(90, { text: cat.name, kind: "category", subtitle: "Collection", categorySlug: cat.slug });
    }
  }

  // 2. Product phrase & word completions from live catalog titles
  for (const prod of source.products) {
    const name = prod.name.trim();
    const nameLower = name.toLowerCase();
    const words = name.split(/[\s,/()-]+/).filter((w) => w.length >= 2);

    // Full or partial title prefix match
    if (nameLower.startsWith(clean)) {
      addCandidate(95, {
        text: name.length > 42 ? words.slice(0, 4).join(" ") : name,
        kind: "query",
        subtitle: prod.category?.name || "Featured Match",
      });
    }

    // Two-word & single-word completions anchored at typed token
    for (let i = 0; i < words.length; i++) {
      const wLower = words[i].toLowerCase();
      if (STOP_WORDS.has(wLower) || wLower.length < 2) continue;

      if (wLower.startsWith(lastToken)) {
        const cleanWord = words[i].replace(/[^a-zA-Z0-9'-]/g, "");
        if (cleanWord.length >= 3) {
          // Next two words contextual phrase (e.g. "pearl" -> "Pearl Drop Earrings")
          const twoWord = words.slice(i, i + 2).join(" ");
          const threeWord = words.slice(i, i + 3).join(" ");
          if (words[i + 1] && !STOP_WORDS.has(words[i + 1].toLowerCase())) {
            const cleanedTwo = twoWord.trim();
            const lastTwoWord = words[i + 1].toLowerCase();
            if (!TRAILING_CONNECTORS.has(lastTwoWord)) {
              addCandidate(86, {
                text: tokens.length > 1 ? `${tokens.slice(0, -1).join(" ")} ${cleanedTwo}` : cleanedTwo,
                kind: "query",
                subtitle: prod.category?.name || "Popular Match",
              });
            }
          }
          addCandidate(82, {
            text: tokens.length > 1 ? `${tokens.slice(0, -1).join(" ")} ${cleanWord}` : cleanWord,
            kind: "query",
            subtitle: "Keyword",
          });
          if (words[i + 2] && threeWord.length <= 36 && !TRAILING_CONNECTORS.has(words[i + 2].toLowerCase())) {
            addCandidate(78, {
              text: threeWord,
              kind: "query",
              subtitle: prod.category?.name || "Style Match",
            });
          }
        }
      }
    }

    // Material / Fabric / Occasion / Brand suggestions matching the typed word
    const attrCandidates: { val?: string | null; kind: SearchSuggestionItem["kind"]; label: string }[] = [
      { val: prod.material || prod.fabric, kind: "material", label: "Material & Finish" },
      { val: prod.occasion, kind: "query", label: "Occasion" },
      { val: prod.brand, kind: "brand", label: "Maison / Brand" },
    ];

    for (const attr of attrCandidates) {
      if (!attr.val) continue;
      const cleanVal = attr.val.trim();
      const lowerVal = cleanVal.toLowerCase();
      if (
        lowerVal.startsWith(clean) ||
        lowerVal.split(/[\s&,/]+/).some((part) => part.startsWith(lastToken))
      ) {
        addCandidate(78, { text: cleanVal, kind: attr.kind, subtitle: attr.label });
      }
    }
  }

  return scored
    .sort((a, b) => b.score - a.score || a.item.text.length - b.item.text.length)
    .slice(0, maxSuggestions)
    .map((s) => s.item);
}
