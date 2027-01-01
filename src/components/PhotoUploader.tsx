"use client";

import { useRef, useState, useCallback } from "react";
import { ImagePlus, X, Camera, Sparkles, Loader2 } from "lucide-react";

export interface UploadedPhoto {
  id: string;
  previewUrl: string;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  base64: string;
  name: string;
}

interface PhotoUploaderProps {
  photos: UploadedPhoto[];
  onChange: (photos: UploadedPhoto[], sampleHint?: "denim_jacket" | "vintage_sneaker") => void;
  maxPhotos?: number;
  disabled?: boolean;
}

const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_RAW_BYTES = 10 * 1024 * 1024;
const MAX_DIMENSION = 1280;

function createPhotoId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `photo-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("FileReader returned non-string result."));
    };
    reader.onerror = () => reject(reader.error ?? new Error("FileReader failed."));
    reader.readAsDataURL(blob);
  });
}

function normalizeMimeType(type: string): "image/jpeg" | "image/png" | "image/webp" {
  if (type === "image/png") return "image/png";
  if (type === "image/webp") return "image/webp";
  return "image/jpeg";
}

async function compressToJpeg(file: Blob, fileName: string): Promise<UploadedPhoto> {
  const sourceDataUrl = await blobToDataUrl(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error(`Could not decode image: ${fileName}`));
      el.src = sourceDataUrl;
    });

    const scale = Math.min(
      1,
      MAX_DIMENSION / Math.max(img.naturalWidth || 1, img.naturalHeight || 1)
    );
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D context unavailable.");

    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
    const base64 = dataUrl.split(",")[1] ?? "";
    if (!base64) throw new Error("Canvas produced empty image data.");

    return {
      id: createPhotoId(),
      previewUrl: dataUrl,
      mimeType: "image/jpeg",
      base64,
      name: fileName,
    };
  } catch (err) {
    // Fallback to original data URL if canvas compression is unavailable in a restricted iframe
    console.warn("[ListingSnap] Canvas compression skipped, using original image:", err);
    const base64 = sourceDataUrl.split(",")[1] ?? "";
    if (!base64) throw err;
    return {
      id: createPhotoId(),
      previewUrl: sourceDataUrl,
      mimeType: normalizeMimeType(file.type),
      base64,
      name: fileName,
    };
  }
}

export function PhotoUploader({
  photos,
  onChange,
  maxPhotos = 3,
  disabled = false,
}: PhotoUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [loadingSample, setLoadingSample] = useState<
    "denim_jacket" | "vintage_sneaker" | null
  >(null);

  const remainingSlots = maxPhotos - photos.length;

  const processFiles = useCallback(
    async (fileList: FileList | File[]) => {
      setError(null);
      const files = Array.from(fileList);
      if (files.length === 0) return;

      const available = maxPhotos - photos.length;
      if (available <= 0) {
        setError(`You can upload up to ${maxPhotos} photos per listing.`);
        return;
      }

      const selected = files.slice(0, available);
      const invalid = selected.find((f) => !ACCEPTED_TYPES.includes(f.type));
      if (invalid) {
        setError("Please use JPEG, PNG, or WebP photos.");
        return;
      }
      const tooLarge = selected.find((f) => f.size > MAX_RAW_BYTES);
      if (tooLarge) {
        setError("Each photo must be under 10 MB.");
        return;
      }

      setProcessing(true);
      try {
        const nextPhotos = await Promise.all(
          selected.map((f) => compressToJpeg(f, f.name))
        );
        if (files.length > available) {
          setError(`Added the first ${available} photo(s); max is ${maxPhotos}.`);
        }
        onChange([...photos, ...nextPhotos], undefined);
      } catch (err) {
        console.error("[ListingSnap] Failed to process uploaded photo:", err);
        setError("Could not process one of the selected photos. Try another file.");
      } finally {
        setProcessing(false);
        if (inputRef.current) inputRef.current.value = "";
      }
    },
    [maxPhotos, onChange, photos]
  );

  const loadSample = useCallback(
    async (sample: "denim_jacket" | "vintage_sneaker") => {
      if (disabled || processing) return;
      setError(null);
      setProcessing(true);
      setLoadingSample(sample);
      try {
        const items =
          sample === "denim_jacket"
            ? [
                { url: "/samples/denim-front.jpg", name: "denim-jacket-front.jpg" },
                { url: "/samples/denim-detail.jpg", name: "denim-jacket-detail.jpg" },
              ]
            : [{ url: "/samples/sneaker-side.jpg", name: "vintage-sneaker.jpg" }];

        const loaded = await Promise.all(
          items.map(async (item) => {
            const res = await fetch(item.url, { cache: "no-store" });
            if (!res.ok) {
              throw new Error(`Failed to fetch ${item.url} (HTTP ${res.status})`);
            }
            const blob = await res.blob();
            return compressToJpeg(blob, item.name);
          })
        );
        onChange(loaded, sample);
      } catch (err) {
        console.error("[ListingSnap] Sample photo load failed:", err);
        const detail = err instanceof Error ? err.message : "Unknown error";
        setError(`Could not load sample photos (${detail}).`);
      } finally {
        setProcessing(false);
        setLoadingSample(null);
      }
    },
    [disabled, onChange, processing]
  );

  const removePhoto = (id: string) => {
    setError(null);
    onChange(
      photos.filter((p) => p.id !== id),
      undefined
    );
  };

  return (
    <section aria-labelledby="photos-heading" className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h2
            id="photos-heading"
            className="text-sm font-semibold tracking-[-0.01em] text-ink"
          >
            1. Product photos
          </h2>
          <p className="text-xs text-ink-muted mt-0.5">
            Front view, tag close-up, and any flaws (1–{maxPhotos} shots)
          </p>
        </div>
        <span className="shrink-0 whitespace-nowrap font-mono text-xs font-medium text-ink-secondary tabular-nums bg-subtle px-2.5 py-1 rounded-full">
          {photos.length} / {maxPhotos}
        </span>
      </div>

      <input
        ref={inputRef}
        id="photo-file-input"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        disabled={disabled || remainingSlots <= 0}
        className="sr-only"
        onChange={(e) => {
          if (e.target.files) {
            void processFiles(e.target.files);
          }
        }}
      />

      {photos.length === 0 ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (!disabled) setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            if (!disabled) void processFiles(e.dataTransfer.files);
          }}
          onClick={() => !disabled && inputRef.current?.click()}
          role="button"
          tabIndex={0}
          id="photo-dropzone"
          onKeyDown={(e) => {
            if ((e.key === "Enter" || e.key === " ") && !disabled) {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          className={`flex min-h-[164px] flex-col items-center justify-center rounded-2xl border-2 border-dashed px-5 py-6 text-center transition-all cursor-pointer ${
            dragging
              ? "border-accent bg-accent-soft/60 scale-[1.005]"
              : "border-border-strong/80 bg-subtle/40 hover:border-accent/60 hover:bg-subtle/70"
          }`}
        >
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-surface border border-border-soft shadow-xs text-accent">
            {processing ? (
              <Camera className="h-5 w-5 animate-pulse-soft" />
            ) : (
              <ImagePlus className="h-5 w-5" strokeWidth={1.9} />
            )}
          </div>
          <p className="text-sm font-semibold text-ink">
            {processing ? "Optimizing photos…" : "Tap to upload or drag photos here"}
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            JPEG, PNG, or WebP · Auto-compressed for fast mobile uploads
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
          {photos.map((photo, index) => (
            <div
              key={photo.id}
              className="group relative aspect-square overflow-hidden rounded-xl border border-border-soft bg-subtle"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photo.previewUrl}
                alt={`Product photo ${index + 1}`}
                className="h-full w-full object-cover"
              />
              {index === 0 && (
                <span className="absolute left-1.5 bottom-1.5 rounded-md bg-ink/80 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-white backdrop-blur-xs">
                  Cover
                </span>
              )}
              <button
                type="button"
                onClick={() => removePhoto(photo.id)}
                disabled={disabled}
                aria-label={`Remove photo ${index + 1}`}
                className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-ink/75 text-white shadow-xs transition-all hover:bg-red-600 active:scale-95 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" strokeWidth={2.5} />
              </button>
            </div>
          ))}

          {remainingSlots > 0 && (
            <button
              type="button"
              id="add-more-photos-btn"
              onClick={() => inputRef.current?.click()}
              disabled={disabled || processing}
              className="flex aspect-square flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-border-strong/70 bg-subtle/40 text-ink-secondary transition-all hover:border-accent/60 hover:bg-accent-soft/40 hover:text-accent cursor-pointer"
            >
              <ImagePlus className="h-5 w-5" strokeWidth={1.8} />
              <span className="text-[11px] font-semibold">
                {processing ? "Adding…" : "Add photo"}
              </span>
            </button>
          )}
        </div>
      )}

      {/* Quick sample pills */}
      <div className="flex flex-wrap items-center gap-2 pt-0.5">
        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-muted">
          <Sparkles className="h-3 w-3" />
          No photo handy?
        </span>
        <button
          id="sample-jacket-btn"
          type="button"
          disabled={disabled || processing}
          onClick={() => void loadSample("denim_jacket")}
          className="inline-flex h-7 items-center gap-1.5 rounded-full border border-border-soft bg-surface px-2.5 text-[11px] font-medium text-ink-secondary transition-colors hover:border-border-strong hover:text-ink cursor-pointer disabled:opacity-60"
        >
          {loadingSample === "denim_jacket" && (
            <Loader2 className="h-3 w-3 animate-spin text-accent" />
          )}
          <span>
            {loadingSample === "denim_jacket"
              ? "Loading jacket…"
              : "Try denim jacket (2)"}
          </span>
        </button>
        <button
          id="sample-sneaker-btn"
          type="button"
          disabled={disabled || processing}
          onClick={() => void loadSample("vintage_sneaker")}
          className="inline-flex h-7 items-center gap-1.5 rounded-full border border-border-soft bg-surface px-2.5 text-[11px] font-medium text-ink-secondary transition-colors hover:border-border-strong hover:text-ink cursor-pointer disabled:opacity-60"
        >
          {loadingSample === "vintage_sneaker" && (
            <Loader2 className="h-3 w-3 animate-spin text-accent" />
          )}
          <span>
            {loadingSample === "vintage_sneaker"
              ? "Loading sneaker…"
              : "Try suede sneaker (1)"}
          </span>
        </button>
      </div>

      {error && (
        <p role="alert" className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          {error}
        </p>
      )}
    </section>
  );
}
