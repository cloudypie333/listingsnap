export type MarketplaceId = "ebay" | "poshmark" | "depop" | "facebook";

export type ConditionId =
  | "new_with_tags"
  | "like_new"
  | "good"
  | "fair"
  | "for_parts";

export type CreditPackId = "starter" | "pro";

export interface MarketplaceConfig {
  id: MarketplaceId;
  name: string;
  shortName: string;
  titleLimit: number;
  tagFormat: "comma" | "hashtag";
  toneHint: string;
  accentClass: string;
  badgeBg: string;
  badgeText: string;
  guidelines: string;
}

export const MARKETPLACES: Record<MarketplaceId, MarketplaceConfig> = {
  ebay: {
    id: "ebay",
    name: "eBay",
    shortName: "eBay",
    titleLimit: 80,
    tagFormat: "comma",
    toneHint: "Keyword-rich, structured item specifics, factual condition notes.",
    accentClass: "border-[#0064D2] bg-[#0064D2]/5",
    badgeBg: "bg-[#EEF4FC]",
    badgeText: "text-[#0051AA]",
    guidelines:
      "Lead with Brand, Item Type, Model/Style, Size, Color, and Material. Avoid emojis, ALL CAPS hype words, or punctuation spam. Keep it factual and search-friendly.",
  },
  poshmark: {
    id: "poshmark",
    name: "Poshmark",
    shortName: "Poshmark",
    titleLimit: 80,
    tagFormat: "hashtag",
    toneHint: "Boutique-friendly, clear fit & fabric details, bundle-ready.",
    accentClass: "border-[#8C2D46] bg-[#8C2D46]/5",
    badgeBg: "bg-[#FBF0F3]",
    badgeText: "text-[#7A233A]",
    guidelines:
      "Lead with Brand + Style Name + Size + Color. Warm, helpful closet tone with bulleted details, fit notes, care/flaws, and quick shipping mention.",
  },
  depop: {
    id: "depop",
    name: "Depop",
    shortName: "Depop",
    titleLimit: 60,
    tagFormat: "hashtag",
    toneHint: "Short punchy hook, aesthetic/era keywords, hashtag-ready.",
    accentClass: "border-[#D92D20] bg-[#D92D20]/5",
    badgeBg: "bg-[#FEF2F2]",
    badgeText: "text-[#B42318]",
    guidelines:
      "Keep the headline concise and style-led (era, silhouette, vibe). Mention visible wear honestly, note flat measurements to add, and use aesthetic tags buyers search.",
  },
  facebook: {
    id: "facebook",
    name: "Facebook Marketplace",
    shortName: "Facebook",
    titleLimit: 100,
    tagFormat: "comma",
    toneHint: "Plainspoken, pickup-ready, clear condition and sizing.",
    accentClass: "border-[#1877F2] bg-[#1877F2]/5",
    badgeBg: "bg-[#EFF6FF]",
    badgeText: "text-[#145DBB]",
    guidelines:
      "Straightforward local-buyer language: exact item name, condition, size/dimensions, smoke-free note placeholder if appropriate, and local pickup / cash or digital pay cue.",
  },
};

export const MARKETPLACE_LIST: MarketplaceConfig[] = [
  MARKETPLACES.ebay,
  MARKETPLACES.poshmark,
  MARKETPLACES.depop,
  MARKETPLACES.facebook,
];

export interface ConditionOption {
  id: ConditionId;
  label: string;
  shortLabel: string;
  description: string;
}

export const CONDITIONS: ConditionOption[] = [
  {
    id: "new_with_tags",
    label: "New with tags",
    shortLabel: "NWT",
    description: "Unworn/unused with original tags or sealed box.",
  },
  {
    id: "like_new",
    label: "Like new",
    shortLabel: "Like new",
    description: "Used once or twice, no visible wear or flaws.",
  },
  {
    id: "good",
    label: "Good",
    shortLabel: "Good",
    description: "Light normal wear, fully functional, minor signs.",
  },
  {
    id: "fair",
    label: "Fair",
    shortLabel: "Fair",
    description: "Noticeable wear, fading, scuffs, or small flaws.",
  },
  {
    id: "for_parts",
    label: "For parts / As-is",
    shortLabel: "As-is",
    description: "Needs repair, missing parts, or sold for project.",
  },
];

export function getConditionLabel(id: ConditionId): string {
  return CONDITIONS.find((c) => c.id === id)?.label ?? "Good";
}

export interface CreditPack {
  id: CreditPackId;
  name: string;
  credits: number;
  priceCents: number;
  priceDisplay: string;
  perCreditDisplay: string;
  badge?: string;
  description: string;
}

export const CREDIT_PACKS: Record<CreditPackId, CreditPack> = {
  starter: {
    id: "starter",
    name: "Starter Pack",
    credits: 10,
    priceCents: 500,
    priceDisplay: "$5",
    perCreditDisplay: "$0.50 / listing",
    description: "Great for clearing out a weekend closet pile.",
  },
  pro: {
    id: "pro",
    name: "Seller Pack",
    credits: 25,
    priceCents: 900,
    priceDisplay: "$9",
    perCreditDisplay: "$0.36 / listing",
    badge: "Best value · Save 28%",
    description: "Built for active resellers listing every week.",
  },
};

export const CREDIT_PACK_LIST: CreditPack[] = [
  CREDIT_PACKS.starter,
  CREDIT_PACKS.pro,
];

export function formatTagsForMarketplace(
  tags: string[],
  marketplace: MarketplaceId
): string {
  const cfg = MARKETPLACES[marketplace];
  if (cfg.tagFormat === "hashtag") {
    return tags
      .map((t) => {
        const cleaned = t
          .trim()
          .replace(/^#+/, "")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "");
        return cleaned ? `#${cleaned}` : "";
      })
      .filter(Boolean)
      .join(" ");
  }
  return tags
    .map((t) => t.trim().replace(/^#+/, ""))
    .filter(Boolean)
    .join(", ");
}

export function clampTitle(title: string, marketplace: MarketplaceId): string {
  const limit = MARKETPLACES[marketplace].titleLimit;
  const normalized = title.replace(/\s+/g, " ").trim();
  if (normalized.length <= limit) return normalized;
  const sliced = normalized.slice(0, limit);
  const lastSpace = sliced.lastIndexOf(" ");
  if (lastSpace > limit * 0.6) {
    return sliced.slice(0, lastSpace).trim();
  }
  return sliced.trim();
}
