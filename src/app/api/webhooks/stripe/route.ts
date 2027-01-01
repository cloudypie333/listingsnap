import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { CREDIT_PACKS, type CreditPackId } from "@/lib/marketplaces";
import { grantCreditsFromStripe } from "@/lib/store";
import { getStripeClient, isWebhookConfigured } from "@/lib/stripe";

export async function POST(req: Request) {
  if (!isWebhookConfigured()) {
    return NextResponse.json(
      { error: "STRIPE_WEBHOOK_SECRET is not configured." },
      { status: 503 }
    );
  }

  const signature = req.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json(
      { error: "Missing stripe-signature header." },
      { status: 400 }
    );
  }

  const rawBody = await req.text();
  let event: Stripe.Event;

  try {
    const stripe = getStripeClient();
    event = stripe.webhooks.constructEvent(
      rawBody,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET!
    );
  } catch (err) {
    console.error("Stripe webhook signature verification failed:", err);
    return NextResponse.json(
      { error: "Invalid webhook signature." },
      { status: 400 }
    );
  }

  if (
    event.type === "checkout.session.completed" ||
    event.type === "checkout.session.async_payment_succeeded"
  ) {
    const session = event.data.object as Stripe.Checkout.Session;

    if (session.payment_status !== "paid") {
      return NextResponse.json({ received: true, status: "awaiting_payment" });
    }

    const packId = (session.metadata?.packId || "") as CreditPackId;
    const serverPack = CREDIT_PACKS[packId];
    const metaCredits = Number.parseInt(session.metadata?.credits || "", 10);
    const creditsToGrant = serverPack
      ? serverPack.credits
      : Number.isFinite(metaCredits) && metaCredits > 0
        ? metaCredits
        : 0;

    if (creditsToGrant <= 0) {
      console.error("Stripe webhook missing valid credits metadata:", session.id);
      return NextResponse.json(
        { error: "Invalid credit pack metadata." },
        { status: 400 }
      );
    }

    const sessionId = session.metadata?.sessionId || null;
    const email =
      session.metadata?.email ||
      session.customer_details?.email ||
      session.customer_email ||
      null;

    const result = await grantCreditsFromStripe({
      eventId: event.id,
      checkoutSessionId: session.id,
      sessionId,
      email,
      packId: packId || "unknown",
      credits: creditsToGrant,
      amountTotal: session.amount_total,
    });

    return NextResponse.json({
      received: true,
      alreadyProcessed: result.alreadyProcessed,
      credits: result.credits,
    });
  }

  return NextResponse.json({ received: true });
}
