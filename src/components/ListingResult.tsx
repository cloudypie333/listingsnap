"use client";

import { useState } from "react";
import {
  Lock,
  Sparkles,
  Tag,
  FileText,
  ListChecks,
  DollarSign,
  Lightbulb,
  Check,
  Loader2,
  ClipboardCheck,
  AlertTriangle,
} from "lucide-react";
import {
  MARKETPLACES,
  formatTagsForMarketplace,
  getConditionLabel,
} from "@/lib/marketplaces";
import type { FullListingResult, PreviewResult } from "@/lib/types";
import { CopyButton } from "./CopyButton";

interface ListingResultProps {
  preview: PreviewResult | null;
  fullListing: FullListingResult | null;
  loadingPreview: boolean;
  loadingFull: boolean;
  credits: number;
  onUnlockClick: () => void;
  onGenerateFull: () => void;
}

function CopyableTagChip({
  tag,
  asHashtag,
}: {
  tag: string;
  asHashtag: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const formatted = asHashtag
    ? `#${tag.toLowerCase().replace(/[^a-z0-9]+/g, "")}`
    : tag;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formatted);
    } catch {
      // Fallback ignored if blocked
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1200);
  };

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      title="Click to copy tag"
      className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-all active:scale-95 cursor-pointer ${
        copied
          ? "border-accent bg-accent-soft text-accent"
          : "border-border-soft bg-surface text-ink hover:border-accent/50 hover:bg-subtle/60"
      }`}
    >
      {copied && <Check className="h-3 w-3" strokeWidth={2.6} />}
      <span>{formatted}</span>
    </button>
  );
}

export function ListingResult({
  preview,
  fullListing,
  loadingPreview,
  loadingFull,
  credits,
  onUnlockClick,
  onGenerateFull,
}: ListingResultProps) {
  if (loadingPreview) {
    return (
      <div
        id="listing-loading-state"
        className="card-surface rounded-2xl p-5 sm:p-6 space-y-5"
      >
        <div className="flex items-center gap-2.5">
          <Loader2 className="h-4 w-4 animate-spin text-accent" />
          <span className="text-sm font-semibold text-ink">
            Analyzing product photos…
          </span>
        </div>
        <div className="space-y-3">
          <div className="h-3 w-28 rounded-full bg-subtle animate-pulse-soft" />
          <div className="h-14 w-full rounded-xl bg-subtle animate-pulse-soft" />
          <div className="flex gap-2">
            <div className="h-8 w-28 rounded-full bg-subtle animate-pulse-soft" />
            <div className="h-8 w-24 rounded-full bg-subtle animate-pulse-soft" />
          </div>
          <div className="h-40 w-full rounded-xl bg-subtle/70 animate-pulse-soft mt-2" />
        </div>
      </div>
    );
  }

  // Empty state before first preview
  if (!preview && !fullListing) {
    return (
      <div
        id="listing-empty-state"
        className="card-surface rounded-2xl p-5 sm:p-6"
      >
        <div className="flex items-center justify-between gap-2 pb-4 border-b border-border-soft">
          <div>
            <h2 className="text-sm font-semibold text-ink">Listing output</h2>
            <p className="text-xs text-ink-muted mt-0.5">
              Upload photos on the left to generate a free preview
            </p>
          </div>
          <span className="rounded-full bg-accent-soft px-2.5 py-1 text-[11px] font-semibold text-accent">
            Free preview
          </span>
        </div>

        <ul className="mt-4 space-y-3 text-xs text-ink-secondary">
          <li className="flex items-center justify-between gap-3 py-1">
            <span className="flex items-center gap-2.5 font-medium text-ink">
              <ClipboardCheck className="h-4 w-4 text-accent" />
              SEO Title (platform char limit)
            </span>
            <span className="text-[11px] font-semibold text-accent">Free</span>
          </li>
          <li className="flex items-center justify-between gap-3 py-1">
            <span className="flex items-center gap-2.5 font-medium text-ink">
              <Tag className="h-4 w-4 text-accent" />
              2 Top Search Tags
            </span>
            <span className="text-[11px] font-semibold text-accent">Free</span>
          </li>
          <li className="flex items-center justify-between gap-3 py-1 border-t border-border-soft/70 pt-3">
            <span className="flex items-center gap-2.5">
              <FileText className="h-4 w-4 text-ink-muted" />
              Formatted ready-to-paste description
            </span>
            <Lock className="h-3.5 w-3.5 text-ink-muted" />
          </li>
          <li className="flex items-center justify-between gap-3 py-1">
            <span className="flex items-center gap-2.5">
              <Tag className="h-4 w-4 text-ink-muted" />
              8 more high-intent search tags (10 total)
            </span>
            <Lock className="h-3.5 w-3.5 text-ink-muted" />
          </li>
          <li className="flex items-center justify-between gap-3 py-1">
            <span className="flex items-center gap-2.5">
              <ListChecks className="h-4 w-4 text-ink-muted" />
              Brand, color, size/category &amp; visible flaws
            </span>
            <Lock className="h-3.5 w-3.5 text-ink-muted" />
          </li>
          <li className="flex items-center justify-between gap-3 py-1">
            <span className="flex items-center gap-2.5">
              <DollarSign className="h-4 w-4 text-ink-muted" />
              Suggested resale price range
            </span>
            <Lock className="h-3.5 w-3.5 text-ink-muted" />
          </li>
          <li className="flex items-center justify-between gap-3 py-1">
            <span className="flex items-center gap-2.5">
              <Lightbulb className="h-4 w-4 text-ink-muted" />
              2 quick photo-improvement tips
            </span>
            <Lock className="h-3.5 w-3.5 text-ink-muted" />
          </li>
        </ul>
      </div>
    );
  }

  // Unlocked full listing
  if (fullListing) {
    const mp = MARKETPLACES[fullListing.marketplace];
    const formattedTags = formatTagsForMarketplace(
      fullListing.tags,
      fullListing.marketplace
    );
    const attributesBlock = [
      `Brand: ${fullListing.attributes.brand}`,
      `Color: ${fullListing.attributes.color}`,
      `Size / Category: ${fullListing.attributes.sizeOrCategory}`,
      `Condition: ${getConditionLabel(fullListing.condition)}`,
      `Visible Flaws: ${fullListing.attributes.visibleFlaws}`,
    ].join("\n");
    const priceText = `$${fullListing.priceRange.low}–$${fullListing.priceRange.high}`;
    const tipsText = fullListing.photoTips
      .map((t, i) => `${i + 1}. ${t}`)
      .join("\n");

    const entireListingText = [
      fullListing.title,
      "",
      fullListing.description,
      "",
      attributesBlock,
      "",
      `Tags: ${formattedTags}`,
      `Suggested Price: ${priceText}`,
    ].join("\n");

    return (
      <div
        id="full-listing-card"
        className="card-surface rounded-2xl overflow-hidden animate-reveal"
      >
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-soft bg-subtle/40 px-5 py-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${mp.badgeBg} ${mp.badgeText}`}
            >
              {mp.name}
            </span>
            <span className="text-[11px] font-medium text-ink-muted">
              {getConditionLabel(fullListing.condition)}
            </span>
            {fullListing.mode === "demo" && (
              <span className="rounded-full bg-[#fef5e7] border border-[#f2d59b] px-2 py-0.5 text-[10px] font-semibold text-[#92400e]">
                Demo output
              </span>
            )}
          </div>
          <CopyButton
            id="copy-all-listing-btn"
            text={entireListingText}
            label="Copy entire listing"
            copiedLabel="Listing copied"
            variant="primary"
          />
        </div>

        <div className="divide-y divide-border-soft">
          {/* SEO Title */}
          <div className="p-5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  SEO Title
                </span>
                <span className="font-mono text-[11px] text-ink-secondary tabular-nums bg-subtle px-2 py-0.5 rounded-md">
                  {fullListing.title.length} / {fullListing.titleLimit}
                </span>
              </div>
              <CopyButton
                id="copy-title-btn"
                text={fullListing.title}
                label="Copy title"
              />
            </div>
            <p className="text-[15px] font-semibold leading-snug text-ink">
              {fullListing.title}
            </p>
          </div>

          {/* Description */}
          <div className="p-5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Description
              </span>
              <CopyButton
                id="copy-description-btn"
                text={fullListing.description}
                label="Copy description"
              />
            </div>
            <div className="whitespace-pre-line rounded-xl bg-canvas border border-border-soft p-3.5 text-[13px] leading-relaxed text-ink">
              {fullListing.description}
            </div>
          </div>

          {/* 10 Search Tags */}
          <div className="p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  10 Search Tags
                </span>
                <span className="text-[11px] text-ink-muted">
                  ({mp.tagFormat === "hashtag" ? "hashtags" : "comma-separated"})
                </span>
              </div>
              <CopyButton
                id="copy-tags-btn"
                text={formattedTags}
                label="Copy all 10"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {fullListing.tags.map((tag) => (
                <CopyableTagChip
                  key={tag}
                  tag={tag}
                  asHashtag={mp.tagFormat === "hashtag"}
                />
              ))}
            </div>
          </div>

          {/* Key Attributes */}
          <div className="p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Key Attributes
              </span>
              <CopyButton
                id="copy-attributes-btn"
                text={attributesBlock}
                label="Copy details"
              />
            </div>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {[
                { label: "Brand", value: fullListing.attributes.brand },
                { label: "Color", value: fullListing.attributes.color },
                {
                  label: "Size / Category",
                  value: fullListing.attributes.sizeOrCategory,
                },
                {
                  label: "Visible Flaws",
                  value: fullListing.attributes.visibleFlaws,
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="flex items-start justify-between gap-2 rounded-xl border border-border-soft bg-canvas/70 px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <dt className="text-[11px] font-medium text-ink-muted">
                      {item.label}
                    </dt>
                    <dd className="text-xs font-semibold text-ink mt-0.5 leading-snug">
                      {item.value}
                    </dd>
                  </div>
                  <CopyButton
                    text={item.value}
                    label="Copy"
                    variant="ghost"
                    className="h-7 px-2 text-[11px]"
                  />
                </div>
              ))}
            </dl>
          </div>

          {/* Suggested Price Range */}
          <div className="p-5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Suggested Price Range
              </span>
              <CopyButton
                id="copy-price-btn"
                text={priceText}
                label="Copy price"
              />
            </div>
            <div className="flex flex-wrap items-baseline gap-3">
              <span className="font-mono text-2xl font-bold tracking-tight text-accent tabular-nums">
                {priceText}
              </span>
              <span className="text-xs text-ink-secondary">
                {fullListing.priceRange.currency}
              </span>
            </div>
            <p className="text-xs text-ink-secondary leading-relaxed">
              {fullListing.priceRange.rationale}
            </p>
          </div>

          {/* 2 Photo-Improvement Tips */}
          <div className="p-5 space-y-2.5 bg-[#fef5e7]/50">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#92400e]">
                <Lightbulb className="h-3.5 w-3.5" />2 Quick Photo Tips
              </span>
              <CopyButton
                id="copy-tips-btn"
                text={tipsText}
                label="Copy tips"
              />
            </div>
            <ol className="space-y-2 text-xs leading-relaxed text-[#78350f]">
              {fullListing.photoTips.map((tip, i) => (
                <li key={i} className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full bg-[#f2d59b] font-mono text-[10px] font-bold text-[#92400e]">
                    {i + 1}
                  </span>
                  <span>{tip}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    );
  }

  // Free Preview + Gated Full Output Card
  const activePreview = preview!;
  const mp = MARKETPLACES[activePreview.marketplace];
  const formattedPreviewTags = formatTagsForMarketplace(
    activePreview.previewTags,
    activePreview.marketplace
  );

  return (
    <div
      id="preview-result-card"
      className="card-surface rounded-2xl overflow-hidden animate-reveal"
    >
      {/* Header bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-soft bg-subtle/45 px-5 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${mp.badgeBg} ${mp.badgeText}`}
          >
            {mp.name}
          </span>
          <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent">
            Free preview
          </span>
          {activePreview.mode === "demo" && (
            <span
              title="Add GEMINI_API_KEY in .env.local for live Gemini Flash vision analysis"
              className="inline-flex items-center gap-1 rounded-full bg-[#fef5e7] border border-[#f2d59b] px-2 py-0.5 text-[10px] font-semibold text-[#92400e]"
            >
              <AlertTriangle className="h-2.5 w-2.5" />
              Demo preview
            </span>
          )}
        </div>
        <span className="text-[11px] font-medium text-ink-muted">
          {getConditionLabel(activePreview.condition)}
        </span>
      </div>

      {/* UNLOCKED: Generated Title */}
      <div className="p-5 space-y-2.5 border-b border-border-soft">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
              SEO Title
            </span>
            <span className="shrink-0 whitespace-nowrap font-mono text-[11px] font-medium text-ink-secondary tabular-nums bg-subtle px-2 py-0.5 rounded-md">
              {activePreview.title.length} / {activePreview.titleLimit} chars
            </span>
          </div>
          <CopyButton
            id="copy-preview-title-btn"
            text={activePreview.title}
            label="Copy title"
          />
        </div>
        <p
          id="preview-title-text"
          className="text-[16px] font-semibold leading-snug text-ink"
        >
          {activePreview.title}
        </p>
      </div>

      {/* UNLOCKED: 2 Preview Tags */}
      <div className="p-5 space-y-2.5 border-b border-border-soft">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
            2 of 10 Search Tags (Preview)
          </span>
          <CopyButton
            id="copy-preview-tags-btn"
            text={formattedPreviewTags}
            label="Copy tags"
          />
        </div>
        <div id="preview-tags-list" className="flex flex-wrap gap-2">
          {activePreview.previewTags.slice(0, 2).map((tag) => (
            <CopyableTagChip
              key={tag}
              tag={tag}
              asHashtag={mp.tagFormat === "hashtag"}
            />
          ))}
          <span className="inline-flex h-8 items-center gap-1 rounded-full border border-dashed border-border-strong px-3 text-xs font-medium text-ink-muted">
            <Lock className="h-3 w-3" />
            +8 tags locked
          </span>
        </div>
      </div>

      {/* GATED: Full listing teaser (no real data leaked in DOM or API payload) */}
      <div className="relative min-h-[270px] p-5 bg-canvas/55">
        <div aria-hidden="true" className="space-y-4 locked-shimmer">
          <div className="space-y-2">
            <div className="h-3 w-24 rounded bg-border-strong/70" />
            <div className="h-3.5 w-full rounded bg-border-strong/50" />
            <div className="h-3.5 w-11/12 rounded bg-border-strong/50" />
            <div className="h-3.5 w-4/5 rounded bg-border-strong/50" />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="h-12 rounded-xl bg-border-strong/40" />
            <div className="h-12 rounded-xl bg-border-strong/40" />
            <div className="h-12 rounded-xl bg-border-strong/40" />
            <div className="h-12 rounded-xl bg-border-strong/40" />
          </div>
          <div className="flex items-center gap-3">
            <div className="h-7 w-24 rounded bg-border-strong/60" />
            <div className="h-4 w-48 rounded bg-border-strong/40" />
          </div>
        </div>

        {/* Floating Unlock Card */}
        <div className="absolute inset-x-4 inset-y-4 flex items-center justify-center">
          <div className="w-full max-w-sm rounded-2xl border border-border-soft bg-surface/98 p-5 text-center shadow-lg">
            <div className="mx-auto mb-2.5 flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft text-accent">
              <Lock className="h-4.5 w-4.5" strokeWidth={2.2} />
            </div>
            <h3 className="text-sm font-bold text-ink">
              Unlock the full ready-to-paste listing
            </h3>
            <p className="mt-1 text-xs text-ink-secondary leading-relaxed">
              Get the formatted description, all 10 tags, brand/color/size/flaw
              breakdown, suggested price range &amp; 2 photo tips.
            </p>

            {credits > 0 ? (
              <button
                id="generate-full-listing-btn"
                type="button"
                disabled={loadingFull}
                onClick={onGenerateFull}
                className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-white shadow-sm transition-all hover:bg-accent-hover active:scale-[0.98] disabled:opacity-65 cursor-pointer"
              >
                {loadingFull ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Generating full listing…</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    <span>Generate Full Listing (1 credit)</span>
                  </>
                )}
              </button>
            ) : (
              <button
                id="unlock-credits-cta-btn"
                type="button"
                onClick={onUnlockClick}
                className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-white shadow-sm transition-all hover:bg-accent-hover active:scale-[0.98] cursor-pointer"
              >
                <Sparkles className="h-4 w-4" />
                <span>Unlock for $5 (10 credits)</span>
              </button>
            )}

            <p className="mt-2.5 text-[11px] text-ink-muted">
              {credits > 0
                ? `${credits} ${credits === 1 ? "credit" : "credits"} available in your wallet`
                : "Or $9 for 25 credits · Secure Stripe Checkout"}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
