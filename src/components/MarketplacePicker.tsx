"use client";

import {
  CONDITIONS,
  MARKETPLACE_LIST,
  type ConditionId,
  type MarketplaceId,
} from "@/lib/marketplaces";
import { Check } from "lucide-react";

interface MarketplacePickerProps {
  marketplace: MarketplaceId;
  condition: ConditionId;
  onMarketplaceChange: (id: MarketplaceId) => void;
  onConditionChange: (id: ConditionId) => void;
  disabled?: boolean;
}

export function MarketplacePicker({
  marketplace,
  condition,
  onMarketplaceChange,
  onConditionChange,
  disabled = false,
}: MarketplacePickerProps) {
  const selectedCondition = CONDITIONS.find((c) => c.id === condition);

  return (
    <div className="space-y-6">
      {/* Marketplace selector */}
      <section aria-labelledby="marketplace-heading" className="space-y-2.5">
        <div className="flex items-baseline justify-between">
          <h2
            id="marketplace-heading"
            className="text-sm font-semibold tracking-[-0.01em] text-ink"
          >
            2. Marketplace
          </h2>
          <span className="text-[11px] text-ink-muted">
            Tailors title limit &amp; tag style
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {MARKETPLACE_LIST.map((mp) => {
            const active = mp.id === marketplace;
            return (
              <button
                key={mp.id}
                id={`marketplace-${mp.id}`}
                type="button"
                disabled={disabled}
                onClick={() => onMarketplaceChange(mp.id)}
                aria-pressed={active}
                className={`relative flex flex-col items-start rounded-xl border px-3.5 py-3 text-left transition-all cursor-pointer active:scale-[0.985] disabled:opacity-60 ${
                  active
                    ? "border-accent bg-accent-soft/65 shadow-xs"
                    : "border-border-soft bg-surface hover:border-border-strong hover:bg-subtle/50"
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-ink">
                    {mp.shortName}
                  </span>
                  {active ? (
                    <span className="flex h-4.5 w-4.5 items-center justify-center rounded-full bg-accent text-white">
                      <Check className="h-3 w-3" strokeWidth={2.8} />
                    </span>
                  ) : (
                    <span className="font-mono text-[10px] font-medium text-ink-muted">
                      {mp.titleLimit}c
                    </span>
                  )}
                </div>
                <span className="mt-1 font-mono text-[11px] text-ink-secondary">
                  ≤ {mp.titleLimit} char title ·{" "}
                  {mp.tagFormat === "hashtag" ? "#tags" : "CSV tags"}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Condition selector */}
      <section aria-labelledby="condition-heading" className="space-y-2.5">
        <div className="flex items-baseline justify-between">
          <h2
            id="condition-heading"
            className="text-sm font-semibold tracking-[-0.01em] text-ink"
          >
            3. Condition
          </h2>
          {selectedCondition && (
            <span className="text-[11px] text-ink-muted truncate max-w-[60%] text-right">
              {selectedCondition.description}
            </span>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {CONDITIONS.map((opt) => {
            const active = opt.id === condition;
            return (
              <button
                key={opt.id}
                id={`condition-${opt.id}`}
                type="button"
                disabled={disabled}
                onClick={() => onConditionChange(opt.id)}
                aria-pressed={active}
                className={`min-h-[38px] rounded-full border px-3.5 text-xs font-semibold transition-all cursor-pointer active:scale-[0.97] disabled:opacity-60 ${
                  active
                    ? "border-ink bg-ink text-white shadow-xs"
                    : "border-border-soft bg-surface text-ink-secondary hover:border-border-strong hover:text-ink"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
