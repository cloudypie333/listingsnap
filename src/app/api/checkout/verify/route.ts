import { NextResponse } from "next/server";
import {
  getOrCreateSessionId,
  isHttpsRequest,
  sessionCookieOptions,
} from "@/lib/session";
import { getAccountBalance, isCheckoutSessionCredited } from "@/lib/store";

export async function GET(req: Request) {
  const { sessionId, shouldSetCookie, token } = await getOrCreateSessionId();
  const url = new URL(req.url);
  const checkoutSessionId = url.searchParams.get("session_id")?.trim() || "";

  if (!checkoutSessionId) {
    return NextResponse.json(
      { error: "Missing session_id parameter." },
      { status: 400 }
    );
  }

  // Strictly read webhook-processed state; never mint credits on redirect URL alone
  const credited = await isCheckoutSessionCredited(checkoutSessionId);
  const { credits, email } = await getAccountBalance(sessionId);

  const res = NextResponse.json({
    credited,
    credits,
    email,
  });

  if (shouldSetCookie) {
    res.cookies.set(sessionCookieOptions(token, isHttpsRequest(req)));
  }
  return res;
}
