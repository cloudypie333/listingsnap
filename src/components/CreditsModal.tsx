"use client";

import { useState } from "react";
import { track } from "@vercel/analytics";
import {
  X,
  Lock,
  Check,
  Loader2,
  Mail,
  AlertCircle,
  ShieldCheck,
} from "lucide-react";
import {
  CREDIT_PACKS,
  CREDIT_PACK_LIST,
  type CreditPackId,
} from "@/lib/marketplaces";

interface CreditsModalProps {
  open: boolean;
  onClose: () => void;
  credits: number;
  email: string | null;
  stripeConfigured: boolean;
  onEmailLinked: (nextCredits: number, email: string) => void;
}

export function CreditsModal({
  open,
  onClose,
  credits,
  email,
  stripeConfigured,
  onEmailLinked,
}: CreditsModalProps) {
  const [selectedPack, setSelectedPack] = useState<CreditPackId>("pro");
  const [emailInput, setEmailInput] = useState(email ?? "");
  const [loading, setLoading] = useState(false);
  const [syncingEmail, setSyncingEmail] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (!open) return null;

  const handleSyncEmail = async () => {
    const trimmed = emailInput.trim();
    if (!trimmed) return;
    setError(null);
    setNotice(null);
    setSyncingEmail(true);
    try {
      const res = await fetch("/api/credits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not link email.");
        return;
      }
      onEmailLinked(data.credits, data.email);
      setNotice(`Synced wallet for ${data.email} (${data.credits} credits).`);
    } catch {
      setError("Network error while syncing email.");
    } finally {
      setSyncingEmail(false);
    }
  };

  const handleCheckout = async () => {
    const pack = CREDIT_PACKS[selectedPack];
    track("checkout_clicked", {
      packId: pack.id,
      credits: pack.credits,
      priceDollars: pack.priceCents / 100,
      stripeConfigured,
    });

    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          packId: selectedPack,
          email: emailInput.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not start Stripe Checkout.");
        return;
      }
      if (data.url) {
        window.location.href = data.url;
      } else {
        setError("Stripe did not return a checkout URL.");
      }
    } catch {
      setError("Unable to reach checkout server. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="credits-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center p-0 sm:p-4"
    >
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-ink/40 backdrop-blur-[2px] transition-opacity"
      />

      {/* Sheet / Dialog */}
      <div className="relative w-full max-w-md rounded-t-3xl sm:rounded-2xl bg-surface border border-border-soft shadow-2xl p-5 sm:p-6 animate-reveal max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="credits-modal-title"
              className="text-lg font-bold tracking-[-0.02em] text-ink"
            >
              Add ListingSnap credits
            </h2>
            <p className="mt-1 text-xs text-ink-secondary">
              You currently have{" "}
              <strong className="font-mono text-ink tabular-nums">
                {credits}
              </strong>{" "}
              {credits === 1 ? "credit" : "credits"}. 1 credit unlocks one full
              listing with description, 10 tags, attributes, price &amp; photo tips.
            </p>
          </div>
          <button
            id="close-credits-modal-btn"
            type="button"
            onClick={onClose}
            aria-label="Close credits dialog"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-subtle text-ink-secondary hover:text-ink cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Credit pack options */}
        <div className="mt-5 space-y-2.5">
          {CREDIT_PACK_LIST.map((pack) => {
            const active = selectedPack === pack.id;
            return (
              <button
                key={pack.id}
                id={`pack-${pack.id}`}
                type="button"
                onClick={() => setSelectedPack(pack.id)}
                className={`relative flex w-full items-center justify-between gap-3 rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                  active
                    ? "border-accent bg-accent-soft/60 ring-1 ring-accent/20"
                    : "border-border-soft bg-canvas/60 hover:border-border-strong"
                }`}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-ink">
                      {pack.credits} Credits
                    </span>
                    {pack.badge && (
                      <span className="rounded-full bg-accent px-2 py-0.5 text-[10px] font-semibold text-white">
                        {pack.badge}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-ink-secondary">
                    {pack.description}
                  </p>
                </div>

                <div className="text-right shrink-0">
                  <div className="font-mono text-xl font-bold text-ink tabular-nums">
                    {pack.priceDisplay}
                  </div>
                  <div className="font-mono text-[10px] text-ink-muted">
                    {pack.perCreditDisplay}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Optional Email Binding */}
        <div className="mt-5 space-y-1.5">
          <label
            htmlFor="wallet-email-input"
            className="flex items-center gap-1.5 text-xs font-medium text-ink-secondary"
          >
            <Mail className="h-3.5 w-3.5" />
            Email for receipt &amp; cross-device credits (optional)
          </label>
          <div className="flex gap-2">
            <input
              id="wallet-email-input"
              type="email"
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              placeholder="seller@example.com"
              className="h-10 min-w-0 flex-1 rounded-xl border border-border-soft bg-canvas px-3 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:bg-surface focus:outline-none"
            />
            <button
              id="sync-email-btn"
              type="button"
              onClick={() => void handleSyncEmail()}
              disabled={syncingEmail || !emailInput.trim()}
              className="h-10 shrink-0 rounded-xl border border-border-soft bg-subtle px-3 text-xs font-semibold text-ink-secondary transition-colors hover:border-border-strong hover:text-ink disabled:opacity-45 cursor-pointer"
            >
              {syncingEmail ? "Syncing…" : "Restore"}
            </button>
          </div>
        </div>

        {/* Status messages */}
        {!stripeConfigured && (
          <div className="mt-4 flex gap-2.5 rounded-xl border border-[#f2d59b] bg-[#fef5e7] p-3 text-xs text-[#92400e]">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Stripe keys not connected in this environment</p>
              <p className="mt-0.5 opacity-90">
                Add <code className="font-mono">STRIPE_SECRET_KEY</code> and{" "}
                <code className="font-mono">STRIPE_WEBHOOK_SECRET</code> to{" "}
                <code className="font-mono">.env.local</code> to activate live
                Stripe Checkout &amp; webhook crediting.
              </p>
            </div>
          </div>
        )}

        {error && (
          <p
            role="alert"
            className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
          >
            {error}
          </p>
        )}

        {notice && (
          <p className="mt-3 flex items-center gap-1.5 rounded-xl border border-accent/20 bg-accent-soft px-3 py-2 text-xs font-medium text-accent">
            <Check className="h-3.5 w-3.5" />
            {notice}
          </p>
        )}

        {/* Primary checkout button */}
        <button
          id="stripe-checkout-btn"
          type="button"
          onClick={() => void handleCheckout()}
          disabled={loading}
          className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-accent text-sm font-semibold text-white shadow-sm transition-all hover:bg-accent-hover active:scale-[0.985] disabled:opacity-65 cursor-pointer"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Redirecting to Stripe…</span>
            </>
          ) : (
            <>
              <Lock className="h-4 w-4" strokeWidth={2.2} />
              <span>
                Continue to Stripe ·{" "}
                {selectedPack === "pro" ? "$9 (25 credits)" : "$5 (10 credits)"}
              </span>
            </>
          )}
        </button>

        <div className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-ink-muted">
          <ShieldCheck className="h-3.5 w-3.5 text-accent" />
          <span>One-time payment · Credits added via verified Stripe webhook</span>
        </div>
      </div>
    </div>
  );
}
