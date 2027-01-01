import { NextResponse } from "next/server";
import { z } from "zod";
import { CREDIT_PACKS } from "@/lib/marketplaces";
import {
  getOrCreateSessionId,
  isHttpsRequest,
  sessionCookieOptions,
} from "@/lib/session";
import { getAccountBalance, linkEmailToSession } from "@/lib/store";
import { getStripeClient, isStripeConfigured } from "@/lib/stripe";

const CheckoutSchema = z.object({
  packId: z.enum(["starter", "pro"]),
  email: z
    .string()
    .trim()
    .email("Please enter a valid email address.")
    .optional()
    .or(z.literal("")),
});

function getAppOrigin(req: Request): string {
  if (process.env.NEXT_PUBLIC_APP_URL) {
    return process.env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");
  }
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  const proto = req.headers.get("x-forwarded-proto") || "http";
  if (host) return `${proto}://${host}`;
  return new URL(req.url).origin;
}

export async function POST(req: Request) {
  const { sessionId, shouldSetCookie, token } = await getOrCreateSessionId();

  if (!isStripeConfigured()) {
    const res = NextResponse.json(
      {
        error:
          "Stripe Checkout is not configured yet. Add STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET in your server environment to enable payments.",
        code: "STRIPE_NOT_CONFIGURED",
      },
      { status: 503 }
    );
    if (shouldSetCookie) {
      res.cookies.set(sessionCookieOptions(token, isHttpsRequest(req)));
    }
    return res;
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = CheckoutSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid checkout request." },
      { status: 400 }
    );
  }

  // Strictly look up price & credits on the server
  const pack = CREDIT_PACKS[parsed.data.packId];
  const providedEmail = parsed.data.email?.trim() || "";
  let customerEmail: string | undefined;

  if (providedEmail) {
    await linkEmailToSession(sessionId, providedEmail);
    customerEmail = providedEmail.toLowerCase();
  } else {
    customerEmail = (await getAccountBalance(sessionId)).email ?? undefined;
  }

  try {
    const stripe = getStripeClient();
    const origin = getAppOrigin(req);

    const checkoutSession = await stripe.checkout.sessions.create({
      mode: "payment",
      customer_email: customerEmail,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "usd",
            unit_amount: pack.priceCents,
            product_data: {
              name: `ListingSnap ${pack.name} (${pack.credits} Credits)`,
              description: `${pack.credits} full AI resale listings with description, 10 tags, attributes, price range & photo tips.`,
            },
          },
        },
      ],
      metadata: {
        sessionId,
        email: customerEmail ?? "",
        packId: pack.id,
        credits: String(pack.credits),
      },
      success_url: `${origin}/?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/?checkout=cancel`,
    });

    const res = NextResponse.json({
      url: checkoutSession.url,
      checkoutSessionId: checkoutSession.id,
    });
    if (shouldSetCookie) {
      res.cookies.set(sessionCookieOptions(token, isHttpsRequest(req)));
    }
    return res;
  } catch (err) {
    console.error("Stripe checkout session error:", err);
    return NextResponse.json(
      { error: "Unable to start Stripe Checkout right now. Please try again." },
      { status: 500 }
    );
  }
}
