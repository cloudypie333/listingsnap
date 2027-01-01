import crypto from "crypto";
import {
  MARKETPLACES,
  clampTitle,
  getConditionLabel,
  type ConditionId,
  type MarketplaceId,
} from "./marketplaces";
import type { FullListingResult, PreviewResult } from "./types";

interface ImageInput {
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  data: string;
}

const DEFAULT_MODEL = "gemini-2.5-flash";

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

function getGeminiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
}

function cleanBase64(data: string): string {
  const idx = data.indexOf("base64,");
  return idx >= 0 ? data.slice(idx + 7) : data;
}

async function callGeminiJson<T>(params: {
  images: ImageInput[];
  prompt: string;
  responseSchema: Record<string, unknown>;
  maxOutputTokens?: number;
}): Promise<T> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured");
  }

  const model = getGeminiModel();
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const parts: Array<Record<string, unknown>> = [{ text: params.prompt }];
  for (const img of params.images) {
    parts.push({
      inline_data: {
        mime_type: img.mimeType,
        data: cleanBase64(img.data),
      },
    });
  }

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts }],
      generationConfig: {
        temperature: 0.4,
        maxOutputTokens: params.maxOutputTokens ?? 1200,
        responseMimeType: "application/json",
        responseSchema: params.responseSchema,
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "Unknown Gemini error");
    throw new Error(`Gemini API error (${res.status}): ${errText.slice(0, 300)}`);
  }

  const json = (await res.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };

  const text = json.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error("Gemini API returned an empty response.");
  }

  return JSON.parse(text) as T;
}

function buildDemoListingData(
  marketplace: MarketplaceId,
  condition: ConditionId,
  sampleHint?: "denim_jacket" | "vintage_sneaker"
): Omit<FullListingResult, "id" | "createdAt" | "mode" | "titleLimit"> {
  const condLabel = getConditionLabel(condition);
  const isSneaker = sampleHint === "vintage_sneaker";

  if (isSneaker) {
    const titles: Record<MarketplaceId, string> = {
      ebay: `Retro Cream Forest Green Suede Low-Top Running Sneaker Athletic Shoe ${condLabel}`,
      poshmark: `Retro Cream & Forest Green Suede Mesh Runner Sneaker - ${condLabel}`,
      depop: `retro forest green cream suede runner sneakers`,
      facebook: `Retro Cream & Forest Green Suede Low-Top Running Sneaker (${condLabel})`,
    };
    const prices: Record<ConditionId, [number, number]> = {
      new_with_tags: [68, 95],
      like_new: [48, 70],
      good: [32, 52],
      fair: [18, 30],
      for_parts: [10, 18],
    };
    const [low, high] = prices[condition];

    return {
      marketplace,
      condition,
      title: clampTitle(titles[marketplace], marketplace),
      description: buildDemoDescription({
        marketplace,
        condLabel,
        summary:
          "Classic retro low-top runner featuring cream breathable mesh panels, forest-green suede overlays, off-white cotton laces, and a gum rubber waffle outsole.",
        details: [
          "Colorway: Cream / Off-White with Forest Green suede trim",
          "Material: Suede leather & woven mesh upper, rubber outsole",
          "Closure: Lace-up low-top silhouette",
          "Condition note: Light midsole creasing and minor scuff on outer foam consistent with normal wear",
        ],
      }),
      tags: [
        "retro runner",
        "suede sneakers",
        "forest green",
        "cream sneaker",
        "low top shoe",
        "gum sole",
        "vintage style",
        "neutral athletic",
        "everyday sneaker",
        "streetwear shoe",
      ],
      attributes: {
        brand: "Unbranded (add tag brand)",
        color: "Cream / Forest Green",
        sizeOrCategory: "Athletic Shoes · Add shoe size",
        visibleFlaws:
          "Light midsole creasing and a small faint scuff on the white lateral foam edge.",
      },
      priceRange: {
        low,
        high,
        currency: "USD",
        rationale: `Based on unbranded retro suede runners in ${condLabel.toLowerCase()} condition; adjust up if a recognizable brand tag is visible.`,
      },
      photoTips: [
        "Add a clear top-down photo of both shoes side by side plus a sole tread shot so buyers can verify remaining grip.",
        "Photograph the inside tongue size tag in bright daylight to confirm exact US/EU sizing and brand.",
      ],
    };
  }

  const titles: Record<MarketplaceId, string> = {
    ebay: `Vintage 90s Indigo Denim Trucker Jacket Medium Wash Brass Buttons ${condLabel}`,
    poshmark: `Vintage Faded Medium Wash Indigo Denim Trucker Jacket Brass Buttons`,
    depop: `vintage 90s faded indigo denim trucker jacket`,
    facebook: `Vintage Faded Indigo Denim Trucker Jacket - Brass Buttons (${condLabel})`,
  };
  const prices: Record<ConditionId, [number, number]> = {
    new_with_tags: [75, 110],
    like_new: [55, 85],
    good: [38, 62],
    fair: [22, 36],
    for_parts: [12, 22],
  };
  const [low, high] = prices[condition];

  return {
    marketplace,
    condition,
    title: clampTitle(titles[marketplace], marketplace),
    description: buildDemoDescription({
      marketplace,
      condLabel,
      summary:
        "Timeless vintage medium-wash indigo denim trucker jacket with authentic seam fading, twin button-flap chest pockets, welt hand pockets, and aged brass shank buttons.",
      details: [
        "Color / Wash: Medium-light faded indigo blue",
        "Hardware: Brass-tone shank buttons with contrast tobacco stitching",
        "Features: Classic point collar, two chest flap pockets, lower slit pockets",
        "Condition note: Authentic light fade and subtle fraying along cuff edges; tan leather neck patch shows no visible print",
      ],
    }),
    tags: [
      "vintage denim",
      "trucker jacket",
      "90s jean jacket",
      "faded indigo",
      "brass buttons",
      "medium wash",
      "workwear style",
      "classic outerwear",
      "retro jacket",
      "unisex denim",
    ],
    attributes: {
      brand: "Unmarked (blank leather patch)",
      color: "Medium-Wash Indigo Blue",
      sizeOrCategory: "Outerwear / Trucker Jacket · Add size",
      visibleFlaws:
        "Natural light fading along collar/seams and minor wear at cuff hems; leather neck patch is blank.",
    },
    priceRange: {
      low,
      high,
      currency: "USD",
      rationale: `Typical resale range for classic cotton trucker jackets in ${condLabel.toLowerCase()} condition; brand verification from the inner care tag can boost pricing.`,
    },
    photoTips: [
      "Add a flat-lay photo with a measuring tape showing pit-to-pit width and shoulder-to-hem length to cut down on buyer questions.",
      "Capture the inside care/fabric tag and a back-of-jacket view so shoppers can confirm 100% cotton content and fit.",
    ],
  };
}

function buildDemoDescription(params: {
  marketplace: MarketplaceId;
  condLabel: string;
  summary: string;
  details: string[];
}): string {
  const bullets = params.details.map((d) => `• ${d}`).join("\n");
  switch (params.marketplace) {
    case "ebay":
      return `${params.summary}\n\nItem Details:\n${bullets}\n• Condition: ${params.condLabel}\n\nPlease review all photos closely for exact color and condition details. Ships carefully packaged within 1–2 business days.`;
    case "poshmark":
      return `${params.summary}\n\nDetails:\n${bullets}\n• Condition: ${params.condLabel}\n\nMeasurements: [Add pit-to-pit / length or insole measurement]\nBundle to save on shipping! Open to reasonable offers.`;
    case "depop":
      return `${params.summary.toLowerCase()}\n\n${bullets}\n• condition: ${params.condLabel.toLowerCase()}\n\nflat measurements available on request — feel free to message with any questions before buying. ships fast!`;
    case "facebook":
      return `${params.summary}\n\nDetails:\n${bullets}\n• Condition: ${params.condLabel}\n\nReady for local pickup (cash or digital pay accepted). Message if you'd like exact measurements or additional photos!`;
  }
}

export async function generatePreviewListing(params: {
  images: ImageInput[];
  marketplace: MarketplaceId;
  condition: ConditionId;
  sampleHint?: "denim_jacket" | "vintage_sneaker";
}): Promise<PreviewResult> {
  const cfg = MARKETPLACES[params.marketplace];
  const condLabel = getConditionLabel(params.condition);

  if (!isGeminiConfigured()) {
    const demo = buildDemoListingData(
      params.marketplace,
      params.condition,
      params.sampleHint
    );
    return {
      id: crypto.randomUUID(),
      marketplace: params.marketplace,
      condition: params.condition,
      title: demo.title,
      titleLimit: cfg.titleLimit,
      previewTags: demo.tags.slice(0, 2),
      mode: "demo",
      createdAt: new Date().toISOString(),
    };
  }

  const prompt = [
    `You are an expert resale copywriter for ${cfg.name}.`,
    `Analyze the attached product photo(s) carefully. Stated condition: "${condLabel}".`,
    `Platform title limit: STRICTLY <= ${cfg.titleLimit} characters.`,
    `Style guidelines: ${cfg.guidelines}`,
    `Return ONLY a JSON object with:`,
    `- "title": an SEO-optimized listing title strictly under ${cfg.titleLimit} characters (do not invent brands or sizes you cannot see).`,
    `- "previewTags": exactly 2 concise, high-intent search tags (plain phrases, no # symbol).`,
  ].join("\n");

  const data = await callGeminiJson<{
    title: string;
    previewTags: string[];
  }>({
    images: params.images,
    prompt,
    maxOutputTokens: 250,
    responseSchema: {
      type: "OBJECT",
      required: ["title", "previewTags"],
      properties: {
        title: { type: "STRING" },
        previewTags: {
          type: "ARRAY",
          items: { type: "STRING" },
          minItems: 2,
          maxItems: 2,
        },
      },
    },
  });

  return {
    id: crypto.randomUUID(),
    marketplace: params.marketplace,
    condition: params.condition,
    title: clampTitle(data.title, params.marketplace),
    titleLimit: cfg.titleLimit,
    previewTags: (data.previewTags ?? []).slice(0, 2),
    mode: "gemini",
    createdAt: new Date().toISOString(),
  };
}

export async function generateFullListing(params: {
  images: ImageInput[];
  marketplace: MarketplaceId;
  condition: ConditionId;
  sampleHint?: "denim_jacket" | "vintage_sneaker";
}): Promise<FullListingResult> {
  const cfg = MARKETPLACES[params.marketplace];
  const condLabel = getConditionLabel(params.condition);

  if (!isGeminiConfigured()) {
    const demo = buildDemoListingData(
      params.marketplace,
      params.condition,
      params.sampleHint
    );
    return {
      ...demo,
      id: crypto.randomUUID(),
      titleLimit: cfg.titleLimit,
      mode: "demo",
      createdAt: new Date().toISOString(),
    };
  }

  const prompt = [
    `You are an expert resale lister helping a seller create a ready-to-paste listing for ${cfg.name}.`,
    `Analyze the attached 1–3 product photo(s) closely. Seller-selected condition: "${condLabel}".`,
    `STRICT title character limit: ${cfg.titleLimit} characters max.`,
    `Marketplace style guidelines: ${cfg.guidelines}`,
    `Never fabricate a brand name, exact size, or material tag that isn't visible—use honest labels like "Unmarked (check inner tag)" or "Add size" when uncertain.`,
    `Return JSON with:`,
    `- title: SEO title strictly <= ${cfg.titleLimit} chars`,
    `- description: formatted, ready-to-paste listing body tailored to ${cfg.name} with bulleted specs and clean line breaks`,
    `- tags: exactly 10 high-converting buyer search tags (short phrases, no # symbols)`,
    `- attributes: { brand, color, sizeOrCategory, visibleFlaws } (honestly note visible scuffs/wear/fading or "None visible in photos")`,
    `- priceRange: { low, high, currency: "USD", rationale } (realistic secondary-market resale range as integers)`,
    `- photoTips: exactly 2 concise, actionable photo-improvement tips specific to these exact images (lighting, angle, missing tag/measurement shots)`,
  ].join("\n");

  const raw = await callGeminiJson<{
    title: string;
    description: string;
    tags: string[];
    attributes: {
      brand: string;
      color: string;
      sizeOrCategory: string;
      visibleFlaws: string;
    };
    priceRange: {
      low: number;
      high: number;
      currency: string;
      rationale: string;
    };
    photoTips: string[];
  }>({
    images: params.images,
    prompt,
    maxOutputTokens: 1600,
    responseSchema: {
      type: "OBJECT",
      required: [
        "title",
        "description",
        "tags",
        "attributes",
        "priceRange",
        "photoTips",
      ],
      properties: {
        title: { type: "STRING" },
        description: { type: "STRING" },
        tags: {
          type: "ARRAY",
          items: { type: "STRING" },
          minItems: 10,
          maxItems: 10,
        },
        attributes: {
          type: "OBJECT",
          required: ["brand", "color", "sizeOrCategory", "visibleFlaws"],
          properties: {
            brand: { type: "STRING" },
            color: { type: "STRING" },
            sizeOrCategory: { type: "STRING" },
            visibleFlaws: { type: "STRING" },
          },
        },
        priceRange: {
          type: "OBJECT",
          required: ["low", "high", "currency", "rationale"],
          properties: {
            low: { type: "NUMBER" },
            high: { type: "NUMBER" },
            currency: { type: "STRING" },
            rationale: { type: "STRING" },
          },
        },
        photoTips: {
          type: "ARRAY",
          items: { type: "STRING" },
          minItems: 2,
          maxItems: 2,
        },
      },
    },
  });

  const low = Math.max(1, Math.round(raw.priceRange.low));
  const high = Math.max(low, Math.round(raw.priceRange.high));

  return {
    id: crypto.randomUUID(),
    marketplace: params.marketplace,
    condition: params.condition,
    title: clampTitle(raw.title, params.marketplace),
    titleLimit: cfg.titleLimit,
    description: raw.description.trim(),
    tags: (raw.tags ?? []).slice(0, 10).map((t) => t.trim().replace(/^#+/, "")),
    attributes: raw.attributes,
    priceRange: {
      low,
      high,
      currency: raw.priceRange.currency || "USD",
      rationale: raw.priceRange.rationale,
    },
    photoTips: (raw.photoTips ?? []).slice(0, 2),
    mode: "gemini",
    createdAt: new Date().toISOString(),
  };
}
