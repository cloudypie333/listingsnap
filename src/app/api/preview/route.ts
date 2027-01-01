import { NextResponse } from "next/server";
import { generatePreviewListing } from "@/lib/gemini";
import {
  getOrCreateSessionId,
  isHttpsRequest,
  sessionCookieOptions,
} from "@/lib/session";
import { GenerateRequestSchema } from "@/lib/types";

export const maxDuration = 30;

export async function POST(req: Request) {
  const { shouldSetCookie, token } = await getOrCreateSessionId();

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

  try {
    const preview = await generatePreviewListing(parsed.data);

    // Strictly return ONLY title and 2 preview tags
    const res = NextResponse.json({
      id: preview.id,
      marketplace: preview.marketplace,
      condition: preview.condition,
      title: preview.title,
      titleLimit: preview.titleLimit,
      previewTags: preview.previewTags.slice(0, 2),
      mode: preview.mode,
      createdAt: preview.createdAt,
    });

    if (shouldSetCookie) {
      res.cookies.set(sessionCookieOptions(token, isHttpsRequest(req)));
    }
    return res;
  } catch (err) {
    console.error("Preview generation failed:", err);
    return NextResponse.json(
      { error: "Could not analyze those photos right now. Please try again." },
      { status: 502 }
    );
  }
}
