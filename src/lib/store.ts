import fs from "fs";
import path from "path";
import { Redis } from "@upstash/redis";

export interface SessionRecord {
  credits: number;
  email: string | null;
  updatedAt: string;
}

export interface EmailRecord {
  credits: number;
  sessionIds: string[];
  updatedAt: string;
}

export interface CreditOrderRecord {
  eventId: string;
  checkoutSessionId: string;
  sessionId: string | null;
  email: string | null;
  packId: string;
  creditsAdded: number;
  amountTotal: number | null;
  createdAt: string;
}

interface CreditsDatabase {
  sessions: Record<string, SessionRecord>;
  emails: Record<string, EmailRecord>;
  processedEvents: string[];
  processedCheckoutSessions: string[];
  orders: CreditOrderRecord[];
}

const DATA_DIR = path.join(process.cwd(), ".data");
const DB_PATH = path.join(DATA_DIR, "credits.json");
const IDEMPOTENCY_TTL_SECONDS = 60 * 60 * 24 * 90; // 90 days

const EMPTY_DB: CreditsDatabase = {
  sessions: {},
  emails: {},
  processedEvents: [],
  processedCheckoutSessions: [],
  orders: [],
};

let cachedRedis: Redis | null = null;
let cachedRedisKey: string | null = null;
let warnedVercelFallback = false;

function getRedisCredentials(): { url: string; token: string } | null {
  const url =
    process.env.UPSTASH_REDIS_REST_URL?.trim() ||
    process.env.KV_REST_API_URL?.trim() ||
    "";
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN?.trim() ||
    process.env.KV_REST_API_TOKEN?.trim() ||
    "";
  if (!url || !token) return null;
  return { url, token };
}

export function isRedisConfigured(): boolean {
  return getRedisCredentials() !== null;
}

export function getStorageBackend(): "redis" | "local-file" {
  return isRedisConfigured() ? "redis" : "local-file";
}

function getRedisClient(): Redis | null {
  const creds = getRedisCredentials();
  if (!creds) {
    if (process.env.VERCEL && !warnedVercelFallback) {
      warnedVercelFallback = true;
      console.warn(
        "[ListingSnap] UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN not set on Vercel. " +
          "Credits will NOT persist reliably across serverless instances until Upstash Redis is connected."
      );
    }
    return null;
  }
  const cacheKey = `${creds.url}::${creds.token.slice(0, 8)}`;
  if (!cachedRedis || cachedRedisKey !== cacheKey) {
    cachedRedis = new Redis({ url: creds.url, token: creds.token });
    cachedRedisKey = cacheKey;
  }
  return cachedRedis;
}

// Redis key builders
const rk = {
  sessionCredits: (sid: string) => `ls:session:${sid}:credits`,
  sessionEmail: (sid: string) => `ls:session:${sid}:email`,
  emailCredits: (email: string) => `ls:email:${email}:credits`,
  emailSessions: (email: string) => `ls:email:${email}:sessions`,
  stripeEvent: (eventId: string) => `ls:stripe:event:${eventId}`,
  stripeCheckout: (checkoutId: string) => `ls:stripe:checkout:${checkoutId}`,
  orders: () => `ls:orders`,
};

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function toSafeInt(val: unknown): number {
  const num = typeof val === "number" ? val : Number(val);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.floor(num));
}

// --- Local JSON file fallback (for local development without Redis) ---

function readDb(): CreditsDatabase {
  try {
    if (!fs.existsSync(DB_PATH)) {
      return structuredClone(EMPTY_DB);
    }
    const raw = fs.readFileSync(DB_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<CreditsDatabase>;
    return {
      sessions: parsed.sessions ?? {},
      emails: parsed.emails ?? {},
      processedEvents: parsed.processedEvents ?? [],
      processedCheckoutSessions: parsed.processedCheckoutSessions ?? [],
      orders: parsed.orders ?? [],
    };
  } catch {
    return structuredClone(EMPTY_DB);
  }
}

function writeDb(db: CreditsDatabase): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpPath = `${DB_PATH}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), { mode: 0o600 });
  fs.renameSync(tmpPath, DB_PATH);
}

// --- Public async store API ---

export async function getAccountBalance(sessionId: string): Promise<{
  credits: number;
  email: string | null;
}> {
  const redis = getRedisClient();
  if (redis) {
    const email = await redis.get<string>(rk.sessionEmail(sessionId));
    if (email) {
      const credits = await redis.get<number>(rk.emailCredits(email));
      return { credits: toSafeInt(credits), email };
    }
    const credits = await redis.get<number>(rk.sessionCredits(sessionId));
    return { credits: toSafeInt(credits), email: null };
  }

  const db = readDb();
  const session = db.sessions[sessionId];
  if (!session) {
    return { credits: 0, email: null };
  }
  if (session.email && db.emails[session.email]) {
    return {
      credits: Math.max(0, db.emails[session.email].credits),
      email: session.email,
    };
  }
  return {
    credits: Math.max(0, session.credits),
    email: session.email,
  };
}

export async function linkEmailToSession(
  sessionId: string,
  rawEmail: string
): Promise<{ credits: number; email: string }> {
  const email = normalizeEmail(rawEmail);
  const redis = getRedisClient();

  if (redis) {
    const previousEmail = await redis.get<string>(rk.sessionEmail(sessionId));
    let totalCredits: number;

    // Atomically move any unlinked anonymous session credits into the email wallet once
    if (previousEmail !== email) {
      const anonCredits = toSafeInt(
        await redis.getset<number>(rk.sessionCredits(sessionId), 0)
      );
      if (anonCredits > 0) {
        totalCredits = toSafeInt(
          await redis.incrby(rk.emailCredits(email), anonCredits)
        );
      } else {
        totalCredits = toSafeInt(
          await redis.get<number>(rk.emailCredits(email))
        );
      }
    } else {
      totalCredits = toSafeInt(
        await redis.get<number>(rk.emailCredits(email))
      );
    }

    await Promise.all([
      redis.set(rk.sessionEmail(sessionId), email),
      redis.sadd(rk.emailSessions(email), sessionId),
    ]);

    return { credits: totalCredits, email };
  }

  const now = new Date().toISOString();
  const db = readDb();

  const existingSession = db.sessions[sessionId] ?? {
    credits: 0,
    email: null,
    updatedAt: now,
  };
  const existingEmail = db.emails[email] ?? {
    credits: 0,
    sessionIds: [],
    updatedAt: now,
  };

  if (existingSession.email !== email && existingSession.credits > 0) {
    existingEmail.credits += existingSession.credits;
    existingSession.credits = 0;
  }

  if (!existingEmail.sessionIds.includes(sessionId)) {
    existingEmail.sessionIds.push(sessionId);
  }
  existingEmail.updatedAt = now;

  existingSession.email = email;
  existingSession.updatedAt = now;

  db.emails[email] = existingEmail;
  db.sessions[sessionId] = existingSession;
  writeDb(db);

  return { credits: existingEmail.credits, email };
}

export async function consumeCredit(sessionId: string): Promise<{
  ok: boolean;
  remaining: number;
}> {
  const redis = getRedisClient();
  if (redis) {
    const email = await redis.get<string>(rk.sessionEmail(sessionId));
    const key = email
      ? rk.emailCredits(email)
      : rk.sessionCredits(sessionId);

    // Atomic decrement with immediate rollback if balance drops below zero
    const next = await redis.decr(key);
    if (next < 0) {
      await redis.incr(key);
      return { ok: false, remaining: 0 };
    }
    return { ok: true, remaining: next };
  }

  const now = new Date().toISOString();
  const db = readDb();
  const session = db.sessions[sessionId];

  if (!session) {
    return { ok: false, remaining: 0 };
  }

  if (session.email && db.emails[session.email]) {
    const wallet = db.emails[session.email];
    if (wallet.credits < 1) {
      return { ok: false, remaining: 0 };
    }
    wallet.credits -= 1;
    wallet.updatedAt = now;
    writeDb(db);
    return { ok: true, remaining: wallet.credits };
  }

  if (session.credits < 1) {
    return { ok: false, remaining: 0 };
  }
  session.credits -= 1;
  session.updatedAt = now;
  writeDb(db);
  return { ok: true, remaining: session.credits };
}

export async function refundCredit(sessionId: string): Promise<number> {
  const redis = getRedisClient();
  if (redis) {
    const email = await redis.get<string>(rk.sessionEmail(sessionId));
    const key = email
      ? rk.emailCredits(email)
      : rk.sessionCredits(sessionId);
    const next = await redis.incr(key);
    return toSafeInt(next);
  }

  const now = new Date().toISOString();
  const db = readDb();
  const session = db.sessions[sessionId];
  if (!session) return 0;

  if (session.email && db.emails[session.email]) {
    db.emails[session.email].credits += 1;
    db.emails[session.email].updatedAt = now;
    writeDb(db);
    return db.emails[session.email].credits;
  }
  session.credits += 1;
  session.updatedAt = now;
  writeDb(db);
  return session.credits;
}

export async function grantCreditsFromStripe(params: {
  eventId: string;
  checkoutSessionId: string;
  sessionId: string | null;
  email: string | null;
  packId: string;
  credits: number;
  amountTotal: number | null;
}): Promise<{ alreadyProcessed: boolean; credits: number }> {
  const now = new Date().toISOString();
  const normalizedEmail = params.email ? normalizeEmail(params.email) : null;
  const redis = getRedisClient();

  if (redis) {
    // Atomic idempotency locks prevent double-crediting on webhook retries
    const [eventLock, checkoutLock] = await Promise.all([
      redis.set(rk.stripeEvent(params.eventId), "1", {
        nx: true,
        ex: IDEMPOTENCY_TTL_SECONDS,
      }),
      redis.set(rk.stripeCheckout(params.checkoutSessionId), "1", {
        nx: true,
        ex: IDEMPOTENCY_TTL_SECONDS,
      }),
    ]);

    if (!eventLock || !checkoutLock) {
      let current = 0;
      if (params.sessionId) {
        current = (await getAccountBalance(params.sessionId)).credits;
      } else if (normalizedEmail) {
        current = toSafeInt(
          await redis.get<number>(rk.emailCredits(normalizedEmail))
        );
      }
      return { alreadyProcessed: true, credits: current };
    }

    let newBalance = 0;

    if (normalizedEmail) {
      if (params.sessionId) {
        const prevEmail = await redis.get<string>(
          rk.sessionEmail(params.sessionId)
        );
        if (prevEmail !== normalizedEmail) {
          const anonCredits = toSafeInt(
            await redis.getset<number>(rk.sessionCredits(params.sessionId), 0)
          );
          if (anonCredits > 0) {
            await redis.incrby(rk.emailCredits(normalizedEmail), anonCredits);
          }
        }
        await Promise.all([
          redis.set(rk.sessionEmail(params.sessionId), normalizedEmail),
          redis.sadd(rk.emailSessions(normalizedEmail), params.sessionId),
        ]);
      }
      newBalance = toSafeInt(
        await redis.incrby(rk.emailCredits(normalizedEmail), params.credits)
      );
    } else if (params.sessionId) {
      const linkedEmail = await redis.get<string>(
        rk.sessionEmail(params.sessionId)
      );
      if (linkedEmail) {
        newBalance = toSafeInt(
          await redis.incrby(rk.emailCredits(linkedEmail), params.credits)
        );
      } else {
        newBalance = toSafeInt(
          await redis.incrby(
            rk.sessionCredits(params.sessionId),
            params.credits
          )
        );
      }
    }

    const order: CreditOrderRecord = {
      eventId: params.eventId,
      checkoutSessionId: params.checkoutSessionId,
      sessionId: params.sessionId,
      email: normalizedEmail,
      packId: params.packId,
      creditsAdded: params.credits,
      amountTotal: params.amountTotal,
      createdAt: now,
    };
    await redis.lpush(rk.orders(), JSON.stringify(order));
    await redis.ltrim(rk.orders(), 0, 499);

    return { alreadyProcessed: false, credits: newBalance };
  }

  // Local file fallback
  const db = readDb();

  if (
    db.processedEvents.includes(params.eventId) ||
    db.processedCheckoutSessions.includes(params.checkoutSessionId)
  ) {
    const bal = params.sessionId
      ? (await getAccountBalance(params.sessionId)).credits
      : normalizedEmail && db.emails[normalizedEmail]
        ? db.emails[normalizedEmail].credits
        : 0;
    return { alreadyProcessed: true, credits: bal };
  }

  let newBalance = 0;

  if (normalizedEmail) {
    const wallet = db.emails[normalizedEmail] ?? {
      credits: 0,
      sessionIds: [],
      updatedAt: now,
    };

    if (params.sessionId) {
      const sess = db.sessions[params.sessionId] ?? {
        credits: 0,
        email: normalizedEmail,
        updatedAt: now,
      };
      if (sess.email !== normalizedEmail && sess.credits > 0) {
        wallet.credits += sess.credits;
        sess.credits = 0;
      }
      sess.email = normalizedEmail;
      sess.updatedAt = now;
      db.sessions[params.sessionId] = sess;
      if (!wallet.sessionIds.includes(params.sessionId)) {
        wallet.sessionIds.push(params.sessionId);
      }
    }

    wallet.credits += params.credits;
    wallet.updatedAt = now;
    db.emails[normalizedEmail] = wallet;
    newBalance = wallet.credits;
  } else if (params.sessionId) {
    const sess = db.sessions[params.sessionId] ?? {
      credits: 0,
      email: null,
      updatedAt: now,
    };
    if (sess.email && db.emails[sess.email]) {
      db.emails[sess.email].credits += params.credits;
      db.emails[sess.email].updatedAt = now;
      newBalance = db.emails[sess.email].credits;
    } else {
      sess.credits += params.credits;
      sess.updatedAt = now;
      db.sessions[params.sessionId] = sess;
      newBalance = sess.credits;
    }
  }

  db.processedEvents.push(params.eventId);
  db.processedCheckoutSessions.push(params.checkoutSessionId);
  db.orders.push({
    eventId: params.eventId,
    checkoutSessionId: params.checkoutSessionId,
    sessionId: params.sessionId,
    email: normalizedEmail,
    packId: params.packId,
    creditsAdded: params.credits,
    amountTotal: params.amountTotal,
    createdAt: now,
  });

  writeDb(db);
  return { alreadyProcessed: false, credits: newBalance };
}

export async function isCheckoutSessionCredited(
  checkoutSessionId: string
): Promise<boolean> {
  const redis = getRedisClient();
  if (redis) {
    const exists = await redis.exists(rk.stripeCheckout(checkoutSessionId));
    return exists === 1;
  }
  const db = readDb();
  return db.processedCheckoutSessions.includes(checkoutSessionId);
}
