# ListingSnap

Mobile-first Next.js web app that turns 1–3 uploaded product photos into a ready-to-paste resale listing for **eBay**, **Poshmark**, **Depop**, or **Facebook Marketplace**.

## Features

- **1–3 Photo Upload (Mobile-First):** Drag-and-drop or tap to upload JPEG/PNG/WebP photos with automatic client-side compression (max 1280px JPEG) and one-click sample demos that load photos and generate a free preview immediately.
- **Marketplace-Aware Formatting:** Respects platform title limits and tag styles:
  - eBay: ≤ 80 chars, comma-separated tags
  - Poshmark: ≤ 80 chars, `#hashtags`
  - Depop: ≤ 60 chars, `#hashtags`
  - Facebook Marketplace: ≤ 100 chars, comma-separated tags
- **Gemini Flash Vision Backend (`src/lib/gemini.ts`):** Strictly server-side API calls returning structured JSON via `responseSchema`:
  - SEO title (clamped to platform limit)
  - Formatted ready-to-paste description
  - 10 search tags
  - Key attributes (brand, color, size/category, visible flaws)
  - Suggested price range (`low`, `high`, `currency`, `rationale`)
  - 2 quick photo-improvement tips
- **Credit-Gated Full Output + Free Preview:**
  - `POST /api/preview` returns **only** the generated SEO title and 2 preview tags.
  - `POST /api/generate` atomically deducts 1 credit **before** calling Gemini Flash (HTTP `402` when empty) and refunds on failure.
- **Persistent Credits Store (`src/lib/store.ts`):**
  - Uses **Upstash Redis** (free tier via Vercel Marketplace) automatically when `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` (or legacy `KV_REST_API_URL` + `KV_REST_API_TOKEN`) are set, with atomic credit decrements and 90-day Stripe webhook idempotency locks.
  - Falls back to local `.data/credits.json` during local development when Redis env vars are unset.
- **Stripe Checkout & Verified Webhook:**
  - Server-authoritative pricing: **$5 for 10 credits** (`starter`), **$9 for 25 credits** (`pro`).
  - `POST /api/webhooks/stripe` verifies `stripe-signature` against the raw body and idempotently credits the user's HMAC-signed session and/or email wallet.
  - `GET /api/checkout/verify` checks webhook fulfillment status without trusting redirect URLs.
- **Vercel Analytics (`@vercel/analytics`):**
  - `<Analytics />` mounted in `src/app/layout.tsx`.
  - Custom events: `preview_generated` (`marketplace`, `condition`, `mode`, `photoCount`, `isSample`) and `checkout_clicked` (`packId`, `credits`, `priceDollars`, `stripeConfigured`).
- **Copy-to-Clipboard Everywhere:** One-tap copy buttons for title, description, all 10 tags (and individual tag chips), attributes, price range, photo tips, and entire listing.

## Quick Start (Local)

```bash
npm install
cp .env.example .env.local
# Add GEMINI_API_KEY, STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, SESSION_SECRET
npm run dev
```

### Local Stripe Webhook Forwarding

```bash
stripe listen --forward-to localhost:3000/api/webhooks/stripe
```

Copy the printed `whsec_...` signing secret into `STRIPE_WEBHOOK_SECRET` in `.env.local`.

## Deploying to Vercel

1. Push this repo to GitHub.
2. Go to **vercel.com/new**, import the repository, and click **Deploy** (demo preview works immediately with zero API keys).
3. In your Vercel project dashboard, open **Storage → Browse Marketplace → Upstash Redis → Create** (free tier) and connect it to your project—Vercel auto-populates `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`.
4. Open **Analytics → Enable** in your Vercel project to start receiving pageviews plus `preview_generated` and `checkout_clicked` custom events.
5. Add the remaining environment variables under **Settings → Environment Variables**:

| Variable | Required on Vercel | Purpose |
| --- | --- | --- |
| `UPSTASH_REDIS_REST_URL` | **Yes** (auto-added by Upstash) | Upstash Redis REST endpoint for persistent credits |
| `UPSTASH_REDIS_REST_TOKEN` | **Yes** (auto-added by Upstash) | Upstash Redis auth token |
| `SESSION_SECRET` | **Yes** | Strong random string (`openssl rand -hex 32`) for HMAC session cookies |
| `GEMINI_API_KEY` | For live AI | Google Gemini Flash vision API key (labeled demo preview if omitted) |
| `GEMINI_MODEL` | No | Defaults to `gemini-2.5-flash` |
| `STRIPE_SECRET_KEY` | For payments | Stripe secret key for Checkout sessions |
| `STRIPE_WEBHOOK_SECRET` | For payments | Signing secret for `https://<your-app>.vercel.app/api/webhooks/stripe` |
| `NEXT_PUBLIC_APP_URL` | Optional | Public URL (e.g. `https://<your-app>.vercel.app`) for Stripe redirects |
