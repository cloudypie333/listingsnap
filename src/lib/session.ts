import crypto from "crypto";
import fs from "fs";
import path from "path";
import { cookies } from "next/headers";

export const SESSION_COOKIE_NAME = "listingsnap_sid";

const DATA_DIR = path.join(process.cwd(), ".data");
const SECRET_FILE = path.join(DATA_DIR, ".session_secret");

let cachedSecret: string | null = null;
let warnedMissingSecret = false;

function getSessionSecret(): string {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16) {
    return process.env.SESSION_SECRET;
  }
  if (cachedSecret) return cachedSecret;

  if (process.env.VERCEL && !warnedMissingSecret) {
    warnedMissingSecret = true;
    console.warn(
      "[ListingSnap] SESSION_SECRET is not set on Vercel (or is under 16 chars). " +
        "Set a strong random SESSION_SECRET in Vercel Environment Variables so signed session cookies verify across serverless instances."
    );
  }

  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    if (fs.existsSync(SECRET_FILE)) {
      const existing = fs.readFileSync(SECRET_FILE, "utf8").trim();
      if (existing.length >= 32) {
        cachedSecret = existing;
        return cachedSecret;
      }
    }
    const generated = crypto.randomBytes(32).toString("hex");
    fs.writeFileSync(SECRET_FILE, generated, { mode: 0o600 });
    cachedSecret = generated;
    return cachedSecret;
  } catch {
    cachedSecret = crypto.randomBytes(32).toString("hex");
    return cachedSecret;
  }
}

function sign(sessionId: string): string {
  return crypto
    .createHmac("sha256", getSessionSecret())
    .update(sessionId)
    .digest("base64url");
}

function verifyToken(token: string): string | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [sid, sig] = parts;
  if (!sid || !sig || !/^[a-f0-9-]{36}$/i.test(sid)) return null;

  const expected = sign(sid);
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  return sid;
}

export function createSignedToken(sessionId: string): string {
  return `${sessionId}.${sign(sessionId)}`;
}

export async function getOrCreateSessionId(): Promise<{
  sessionId: string;
  shouldSetCookie: boolean;
  token: string;
}> {
  const store = await cookies();
  const raw = store.get(SESSION_COOKIE_NAME)?.value;
  if (raw) {
    const verified = verifyToken(raw);
    if (verified) {
      return { sessionId: verified, shouldSetCookie: false, token: raw };
    }
  }
  const sessionId = crypto.randomUUID();
  const token = createSignedToken(sessionId);
  return { sessionId, shouldSetCookie: true, token };
}

export function isHttpsRequest(req: Request): boolean {
  const forwarded = req.headers.get("x-forwarded-proto");
  if (forwarded) return forwarded.split(",")[0].trim() === "https";
  try {
    return new URL(req.url).protocol === "https:";
  } catch {
    return process.env.NODE_ENV === "production";
  }
}

export function sessionCookieOptions(token: string, isHttps = false) {
  return {
    name: SESSION_COOKIE_NAME,
    value: token,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: isHttps,
    path: "/",
    maxAge: 60 * 60 * 24 * 180, // 180 days
  };
}
