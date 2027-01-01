"use client";

import { useState, useEffect } from "react";
import { track } from "@vercel/analytics";
import { Sparkles, Loader2, CheckCircle2, Info, RotateCcw } from "lucide-react";
import type { ConditionId, MarketplaceId } from "@/lib/marketplaces";
import type { FullListingResult, PreviewResult } from "@/lib/types";
import { Header } from "./Header";
import { PhotoUploader, type UploadedPhoto } from "./PhotoUploader";
import { MarketplacePicker } from "./MarketplacePicker";
import { ListingResult } from "./ListingResult";
import { CreditsModal } from "./CreditsModal";

interface ListingSnapAppProps {
  initialCredits: number;
  initialEmail: string | null;
  stripeConfigured: boolean;
  geminiConfigured: boolean;
}

export function ListingSnapApp({
  initialCredits,
  initialEmail,
  stripeConfigured,
  geminiConfigured,
}: ListingSnapAppProps) {
  const [photos, setPhotos] = useState<UploadedPhoto[]>([]);
  const [sampleHint, setSampleHint] = useState<
    "denim_jacket" | "vintage_sneaker" | undefined
  >(undefined);
  const [marketplace, setMarketplace] = useState<MarketplaceId>("ebay");
  const [condition, setCondition] = useState<ConditionId>("good");

  const [preview, setPreview] = useState<PreviewResult | null>(null);
  const [fullListing, setFullListing] = useState<FullListingResult | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [loadingFull, setLoadingFull] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [credits, setCredits] = useState(initialCredits);
  const [email, setEmail] = useState<string | null>(initialEmail);
  const [modalOpen, setModalOpen] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);

  // Ensure signed session cookie exists and check Stripe redirect return state
  useEffect(() => {
    let cancelled = false;
    let pollTimer: number | undefined;

    const params = new URLSearchParams(window.location.search);
    const checkoutState = params.get("checkout");
    const checkoutSessionId = params.get("session_id");

    const run = async () => {
      try {
        const res = await fetch("/api/credits", { cache: "no-store" });
        if (res.ok && !cancelled) {
          const data = await res.json();
          setCredits(data.credits ?? 0);
          setEmail(data.email ?? null);
        }
      } catch {
        // Ignore transient network errors
      }

      if (cancelled) return;

      if (checkoutState === "cancel") {
        setBanner("Checkout canceled — no charges were made.");
        window.history.replaceState({}, "", "/");
        return;
      }

      if (checkoutState === "success" && checkoutSessionId) {
        let attempts = 0;
        setBanner("Confirming your payment with Stripe…");

        const poll = async () => {
          if (cancelled) return;
          attempts += 1;
          try {
            const res = await fetch(
              `/api/checkout/verify?session_id=${encodeURIComponent(
                checkoutSessionId
              )}`,
              { cache: "no-store" }
            );
            if (res.ok && !cancelled) {
              const data = await res.json();
              if (typeof data.credits === "number") {
                setCredits(data.credits);
              }
              if (data.email) setEmail(data.email);
              if (data.credited) {
                setBanner(
                  `Credits added! You now have ${data.credits} credits ready to use.`
                );
                window.history.replaceState({}, "", "/");
                return;
              }
            }
          } catch {
            // Keep polling briefly while webhook completes
          }
          if (attempts < 8 && !cancelled) {
            pollTimer = window.setTimeout(() => void poll(), 1500);
          } else if (!cancelled) {
            setBanner(
              "Payment received — credits may take a few seconds to appear via webhook."
            );
            window.history.replaceState({}, "", "/");
          }
        };

        await poll();
      }
    };

    void run();

    return () => {
      cancelled = true;
      if (pollTimer) window.clearTimeout(pollTimer);
    };
  }, []);

  const handlePreview = async (
    overridePhotos?: UploadedPhoto[],
    overrideSampleHint?: "denim_jacket" | "vintage_sneaker"
  ) => {
    const targetPhotos = overridePhotos ?? photos;
    const targetHint = overridePhotos ? overrideSampleHint : sampleHint;

    if (targetPhotos.length === 0) {
      setError("Upload at least 1 product photo first.");
      return;
    }

    setError(null);
    setFullListing(null);
    setLoadingPreview(true);
    try {
      const res = await fetch("/api/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          images: targetPhotos.map((p) => ({
            mimeType: p.mimeType,
            data: p.base64,
            name: p.name,
          })),
          marketplace,
          condition,
          sampleHint: targetHint,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        console.error("[ListingSnap] /api/preview failed:", res.status, data);
        setError(data.error || "Could not generate preview.");
        return;
      }
      const previewResult = data as PreviewResult;
      setPreview(previewResult);
      track("preview_generated", {
        marketplace: previewResult.marketplace,
        condition: previewResult.condition,
        mode: previewResult.mode,
        photoCount: targetPhotos.length,
        isSample: Boolean(targetHint),
      });
      // On mobile, gently scroll result into view
      if (window.innerWidth < 1024) {
        window.setTimeout(() => {
          document
            .getElementById("result-panel")
            ?.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 120);
      }
    } catch (err) {
      console.error("[ListingSnap] Network error during preview:", err);
      setError("Network error while analyzing photos. Please try again.");
    } finally {
      setLoadingPreview(false);
    }
  };

  const handlePhotosChange = (
    nextPhotos: UploadedPhoto[],
    hint?: "denim_jacket" | "vintage_sneaker"
  ) => {
    setPhotos(nextPhotos);
    setSampleHint(hint);
    setError(null);
    if (nextPhotos.length === 0) {
      setPreview(null);
      setFullListing(null);
      return;
    }
    if (hint) {
      void handlePreview(nextPhotos, hint);
    }
  };

  const handleMarketplaceChange = (nextMp: MarketplaceId) => {
    setMarketplace(nextMp);
    setError(null);
  };

  const handleGenerateFull = async () => {
    if (photos.length === 0) {
      setError("Upload at least 1 product photo first.");
      return;
    }
    if (credits < 1) {
      setModalOpen(true);
      return;
    }

    setError(null);
    setLoadingFull(true);
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          images: photos.map((p) => ({
            mimeType: p.mimeType,
            data: p.base64,
            name: p.name,
          })),
          marketplace,
          condition,
          sampleHint,
        }),
      });
      const data = await res.json();
      if (res.status === 402) {
        setCredits(data.credits ?? 0);
        setModalOpen(true);
        return;
      }
      if (!res.ok) {
        if (typeof data.credits === "number") setCredits(data.credits);
        setError(data.error || "Could not generate full listing.");
        return;
      }
      setFullListing(data.listing as FullListingResult);
      if (typeof data.credits === "number") setCredits(data.credits);
    } catch {
      setError("Network error while generating your full listing.");
    } finally {
      setLoadingFull(false);
    }
  };

  const handleReset = () => {
    setPhotos([]);
    setSampleHint(undefined);
    setPreview(null);
    setFullListing(null);
    setError(null);
  };

  return (
    <div id="top" className="min-h-screen flex flex-col bg-canvas">
      <Header
        credits={credits}
        email={email}
        onOpenCredits={() => setModalOpen(true)}
      />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-5 pb-28 sm:px-6 sm:pt-7 lg:pb-16">
        {/* Crisp Hero Intro */}
        <div className="mb-6 max-w-2xl sm:mb-7">
          <h1 className="text-[27px] font-bold leading-[1.15] tracking-[-0.03em] text-ink text-balance sm:text-[34px]">
            Snap your item. Get a listing ready to paste.
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-secondary sm:text-[15px]">
            Upload 1–3 product photos for eBay, Poshmark, Depop, or Facebook
            Marketplace. Preview your SEO title and 2 tags free before unlocking
            the full breakdown.
          </p>
        </div>

        {/* Status banner (Stripe return) */}
        {banner && (
          <div className="mb-6 flex items-center justify-between gap-3 rounded-xl border border-accent/25 bg-accent-soft px-4 py-3 text-xs font-medium text-accent">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {banner}
            </span>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="text-accent/80 hover:text-accent font-semibold cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Two-column desktop workbench / single-column mobile */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start lg:gap-8">
          {/* Left: Input Controls */}
          <div className="lg:col-span-6 space-y-6">
            <div className="card-surface rounded-2xl p-5 sm:p-6 space-y-6">
              <PhotoUploader
                photos={photos}
                onChange={handlePhotosChange}
                disabled={loadingPreview || loadingFull}
              />

              <hr className="border-border-soft" />

              <MarketplacePicker
                marketplace={marketplace}
                condition={condition}
                onMarketplaceChange={handleMarketplaceChange}
                onConditionChange={setCondition}
                disabled={loadingPreview || loadingFull}
              />

              {error && (
                <p
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
                >
                  {error}
                </p>
              )}

              {/* Action row */}
              <div className="hidden lg:flex items-center gap-2.5 pt-1">
                <button
                  id="generate-preview-btn"
                  type="button"
                  disabled={photos.length === 0 || loadingPreview || loadingFull}
                  onClick={() => void handlePreview()}
                  className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-accent-hover active:scale-[0.985] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                >
                  {loadingPreview ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Analyzing photos…</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      <span>{preview ? "Regenerate free preview" : "Generate free preview"}</span>
                    </>
                  )}
                </button>
                {photos.length > 0 && (
                  <button
                    id="reset-btn"
                    type="button"
                    onClick={handleReset}
                    aria-label="Clear photos and start over"
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-border-soft bg-surface text-ink-secondary hover:border-border-strong hover:text-ink cursor-pointer"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </button>
                )}
              </div>

              {!geminiConfigured && (
                <p className="flex items-start gap-2 rounded-xl bg-subtle/75 px-3 py-2.5 text-[11px] leading-relaxed text-ink-secondary">
                  <Info className="h-3.5 w-3.5 shrink-0 mt-0.5 text-ink-muted" />
                  <span>
                    Running in local demo preview mode until{" "}
                    <code className="font-mono text-ink">GEMINI_API_KEY</code> is
                    set in server env vars. Credit gating stays strictly enforced
                    on full generation.
                  </span>
                </p>
              )}
            </div>
          </div>

          {/* Right: Live Output Panel */}
          <div id="result-panel" className="lg:col-span-6 lg:sticky lg:top-24">
            <ListingResult
              preview={preview}
              fullListing={fullListing}
              loadingPreview={loadingPreview}
              loadingFull={loadingFull}
              credits={credits}
              onUnlockClick={() => setModalOpen(true)}
              onGenerateFull={() => void handleGenerateFull()}
            />
          </div>
        </div>
      </main>

      {/* Sticky mobile bottom action bar */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border-soft bg-canvas/95 px-4 py-3 backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-lg items-center gap-2">
          <button
            id="mobile-generate-preview-btn"
            type="button"
            disabled={photos.length === 0 || loadingPreview || loadingFull}
            onClick={() => void handlePreview()}
            className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-white shadow-sm transition-all hover:bg-accent-hover active:scale-[0.985] disabled:opacity-45 cursor-pointer"
          >
            {loadingPreview ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Analyzing photos…</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                <span>
                  {photos.length === 0
                    ? "Upload a photo to start"
                    : preview
                      ? "Refresh free preview"
                      : "Generate free preview"}
                </span>
              </>
            )}
          </button>
          {photos.length > 0 && (
            <button
              id="mobile-reset-btn"
              type="button"
              onClick={handleReset}
              aria-label="Clear photos"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-border-soft bg-surface text-ink-secondary cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Subtle footer */}
      <footer className="hidden lg:block border-t border-border-soft py-5 text-center text-xs text-ink-muted">
        ListingSnap · Ready-to-paste copy for eBay, Poshmark, Depop &amp; Facebook
        Marketplace · Gemini Vision API &amp; Stripe Checkout stay strictly
        server-side
      </footer>

      <CreditsModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        credits={credits}
        email={email}
        stripeConfigured={stripeConfigured}
        onEmailLinked={(nextCredits, nextEmail) => {
          setCredits(nextCredits);
          setEmail(nextEmail);
        }}
      />
    </div>
  );
}
