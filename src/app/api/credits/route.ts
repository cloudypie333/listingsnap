import { NextResponse } from "next/server";
import { z } from "zod";
import { isGeminiConfigured } from "@/lib/gemini";
import {
  getOrCreateSessionId,
  isHttpsRequest,
  sessionCookieOptions,
} from "@/lib/session";
import {
  getAccountBalance,
  getStorageBackend,
  linkEmailToSession,
} from "@/lib/store";
import { isStripeConfigured } from "@/lib/stripe";

export async function GET(req: Request) {
  const { sessionId, shouldSetCookie, token } = await getOrCreateSessionId();
  const { credits, email } = await getAccountBalance(sessionId);

  const res = NextResponse.json({
    credits,
    email,
    stripeConfigured: isStripeConfigured(),
    geminiConfigured: isGeminiConfigured(),
    storageBackend: getStorageBackend(),
  });

  if (shouldSetCookie) {
    res.cookies.set(sessionCookieOptions(token, isHttpsRequest(req)));
  }
  return res;
}

const LinkEmailSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
});

export async function POST(req: Request) {
  const { sessionId, shouldSetCookie, token } = await getOrCreateSessionId();

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = LinkEmailSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid email address." },
      { status: 400 }
    );
  }

  const { credits, email } = await linkEmailToSession(
    sessionId,
    parsed.data.email
  );

  const res = NextResponse.json({
    credits,
    email,
    stripeConfigured: isStripeConfigured(),
    geminiConfigured: isGeminiConfigured(),
    storageBackend: getStorageBackend(),
  });

  if (shouldSetCookie) {
    res.cookies.set(sessionCookieOptions(token, isHttpsRequest(req)));
  }
  return res;
}
