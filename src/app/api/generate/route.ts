import { NextResponse } from "next/server";
import { generateFullListing } from "@/lib/gemini";
import {
  getOrCreateSessionId,
  isHttpsRequest,
  sessionCookieOptions,
} from "@/lib/session";
import { consumeCredit, refundCredit } from "@/lib/store";
import { GenerateRequestSchema } from "@/lib/types";

export const maxDuration = 60;

export async function POST(req: Request) {
  const { sessionId, shouldSetCookie, token } = await getOrCreateSessionId();

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 }
    );
  }

  const parsed = GenerateRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          "Please upload 1–3 valid photos (JPEG, PNG, or WebP) and pick a marketplace and condition.",
      },
      { status: 400 }
    );
  }

  // Enforce server-side credit gate BEFORE calling Gemini Vision API
  const debit = await consumeCredit(sessionId);
  if (!debit.ok) {
    const res = NextResponse.json(
      {
        error: "You need at least 1 credit to generate the full listing.",
        code: "INSUFFICIENT_CREDITS",
        credits: debit.remaining,
      },
      { status: 402 }
    );
    if (shouldSetCookie) {
      res.cookies.set(sessionCookieOptions(token, isHttpsRequest(req)));
    }
    return res;
  }

  try {
    const listing = await generateFullListing(parsed.data);
    const res = NextResponse.json({
      listing,
      credits: debit.remaining,
    });
    if (shouldSetCookie) {
      res.cookies.set(sessionCookieOptions(token, isHttpsRequest(req)));
    }
    return res;
  } catch (err) {
    console.error("Full listing generation failed, refunding credit:", err);
    const refundedBalance = await refundCredit(sessionId);
    const res = NextResponse.json(
      {
        error:
          "Listing generation failed. Your credit has been refunded—please try again.",
        credits: refundedBalance,
      },
      { status: 502 }
    );
    if (shouldSetCookie) {
      res.cookies.set(sessionCookieOptions(token, isHttpsRequest(req)));
    }
    return res;
  }
}
