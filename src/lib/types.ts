import { z } from "zod";
import type { ConditionId, MarketplaceId } from "./marketplaces";

export const MarketplaceSchema = z.enum(["ebay", "poshmark", "depop", "facebook"]);

export const ConditionSchema = z.enum([
  "new_with_tags",
  "like_new",
  "good",
  "fair",
  "for_parts",
]);

export const ImagePayloadSchema = z.object({
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  // Raw base64 without data URL prefix (or stripped server-side)
  data: z.string().min(100).max(5_500_000),
  name: z.string().max(120).optional(),
});

export const GenerateRequestSchema = z.object({
  images: z.array(ImagePayloadSchema).min(1).max(3),
  marketplace: MarketplaceSchema,
  condition: ConditionSchema,
  sampleHint: z.enum(["denim_jacket", "vintage_sneaker"]).optional(),
});

export interface PreviewResult {
  id: string;
  marketplace: MarketplaceId;
  condition: ConditionId;
  title: string;
  titleLimit: number;
  previewTags: [string, string] | string[];
  mode: "gemini" | "demo";
  createdAt: string;
}

export interface ListingAttributes {
  brand: string;
  color: string;
  sizeOrCategory: string;
  visibleFlaws: string;
}

export interface PriceRange {
  low: number;
  high: number;
  currency: string;
  rationale: string;
}

export interface FullListingResult {
  id: string;
  marketplace: MarketplaceId;
  condition: ConditionId;
  title: string;
  titleLimit: number;
  description: string;
  tags: string[];
  attributes: ListingAttributes;
  priceRange: PriceRange;
  photoTips: string[];
  mode: "gemini" | "demo";
  createdAt: string;
}

export interface CreditsStatusResponse {
  credits: number;
  email: string | null;
  stripeConfigured: boolean;
  geminiConfigured: boolean;
}
