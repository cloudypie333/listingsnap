"use client";

import { useState, useCallback } from "react";
import { Check, Copy } from "lucide-react";

interface CopyButtonProps {
  text: string;
  label?: string;
  copiedLabel?: string;
  id?: string;
  variant?: "ghost" | "subtle" | "primary";
  size?: "sm" | "md";
  className?: string;
}

export function CopyButton({
  text,
  label = "Copy",
  copiedLabel = "Copied",
  id,
  variant = "subtle",
  size = "sm",
  className = "",
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }, [text]);

  const variantStyles = {
    ghost: copied
      ? "text-accent bg-accent-soft"
      : "text-ink-secondary hover:text-ink hover:bg-subtle",
    subtle: copied
      ? "bg-accent-soft text-accent border border-accent/25"
      : "bg-subtle/80 text-ink-secondary border border-border-soft hover:border-border-strong hover:text-ink",
    primary: copied
      ? "bg-accent-hover text-white"
      : "bg-accent text-white hover:bg-accent-hover",
  }[variant];

  const sizeStyles =
    size === "sm"
      ? "h-8 px-2.5 text-xs gap-1.5"
      : "h-10 px-4 text-sm gap-2 font-medium";

  return (
    <button
      id={id}
      type="button"
      onClick={handleCopy}
      aria-label={copied ? `${copiedLabel} to clipboard` : `${label} to clipboard`}
      className={`inline-flex shrink-0 items-center justify-center rounded-lg font-medium transition-all duration-150 active:scale-[0.97] cursor-pointer ${sizeStyles} ${variantStyles} ${className}`}
    >
      {copied ? (
        <>
          <Check className="h-3.5 w-3.5" strokeWidth={2.4} />
          <span>{copiedLabel}</span>
        </>
      ) : (
        <>
          <Copy className="h-3.5 w-3.5" strokeWidth={2} />
          <span>{label}</span>
        </>
      )}
    </button>
  );
}
