"use client";

import { Camera, Plus, Ticket } from "lucide-react";

interface HeaderProps {
  credits: number;
  email: string | null;
  onOpenCredits: () => void;
}

export function Header({ credits, email, onOpenCredits }: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-border-soft bg-canvas/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
        <a
          href="#top"
          className="flex items-center gap-2.5 group focus:outline-none"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-white shadow-sm transition-transform duration-150 group-hover:scale-[1.03]">
            <Camera className="h-4.5 w-4.5" strokeWidth={2.1} />
          </div>
          <div className="flex flex-col leading-none">
            <span className="text-[17px] font-bold tracking-[-0.025em] text-ink">
              ListingSnap
            </span>
            <span className="text-[11px] font-medium text-ink-muted hidden sm:inline mt-0.5">
              Photo-to-listing studio
            </span>
          </div>
        </a>

        <div className="flex items-center gap-2">
          {email && (
            <span className="hidden md:inline-block max-w-[180px] truncate text-xs text-ink-muted px-2">
              {email}
            </span>
          )}
          <button
            id="header-credits-btn"
            type="button"
            onClick={onOpenCredits}
            className="inline-flex h-9 items-center gap-2 rounded-full border border-border-soft bg-surface pl-3 pr-2 text-xs font-semibold text-ink shadow-xs transition-all hover:border-border-strong hover:bg-subtle/60 active:scale-[0.98] cursor-pointer"
          >
            <Ticket className="h-3.5 w-3.5 text-accent" strokeWidth={2.2} />
            <span className="font-mono tabular-nums">
              {credits} {credits === 1 ? "credit" : "credits"}
            </span>
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-accent text-white">
              <Plus className="h-3 w-3" strokeWidth={2.8} />
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
