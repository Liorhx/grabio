import crypto from "crypto";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import { connectDB } from "@/lib/db/connect";
import { GuestSession } from "@/models/GuestSession";
import {
  generateOpaqueToken,
  hmacSha256,
  signPayload,
  verifySignedPayload,
} from "@/lib/security/crypto";
import {
  GUEST_SESSION_TTL_DAYS,
  GUEST_SESSION_TTL_SECONDS,
} from "@/types";

export const GUEST_COOKIE_NAME = "grabio_guest_session";
export const RECOVERY_COOKIE_NAME = "grabio_order_recovery";

const REFRESH_THRESHOLD_MS = 60 * 60 * 1000; // Refresh DB expiry when >1h since lastSeenAt

export interface ValidGuestSession {
  guestId: string;
  sessionId: string;
  expiresAt: Date;
  needsRefresh: boolean;
}

function getCookieOptions(maxAgeSeconds: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: maxAgeSeconds,
  };
}

export function attachGuestCookie(
  response: NextResponse,
  rawToken: string
): void {
  response.cookies.set(
    GUEST_COOKIE_NAME,
    rawToken,
    getCookieOptions(GUEST_SESSION_TTL_SECONDS)
  );
}

/**
 * Validates the existing HttpOnly guest session cookie against MongoDB.
 * Never trusts any guestId supplied by the client.
 */
export async function getValidGuestSessionFromToken(
  rawToken: string | undefined | null
): Promise<ValidGuestSession | null> {
  if (!rawToken || typeof rawToken !== "string" || rawToken.length < 16) {
    return null;
  }

  await connectDB();
  const tokenHash = hmacSha256(rawToken);
  const now = new Date();

  const session = await GuestSession.findOne({
    tokenHash,
    expiresAt: { $gt: now },
  }).lean();

  if (!session) {
    return null;
  }

  const lastSeenMs = session.lastSeenAt
    ? new Date(session.lastSeenAt).getTime()
    : 0;
  const needsRefresh = Date.now() - lastSeenMs > REFRESH_THRESHOLD_MS;

  return {
    guestId: session.guestId,
    sessionId: String(session._id),
    expiresAt: new Date(session.expiresAt),
    needsRefresh,
  };
}

export async function getValidGuestSession(): Promise<ValidGuestSession | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(GUEST_COOKIE_NAME)?.value;
  return getValidGuestSessionFromToken(rawToken);
}

/**
 * Reuses a valid guest session (refreshing expiry to 90 days on eligible visits)
 * or creates a brand-new cryptographically secure guest session in MongoDB.
 */
export async function ensureGuestSession(userAgent?: string | null): Promise<{
  guestId: string;
  rawToken: string;
  expiresAt: Date;
  isNew: boolean;
  refreshed: boolean;
}> {
  const cookieStore = await cookies();
  const existingToken = cookieStore.get(GUEST_COOKIE_NAME)?.value;
  const existing = await getValidGuestSessionFromToken(existingToken);

  const now = new Date();
  const newExpiresAt = new Date(
    now.getTime() + GUEST_SESSION_TTL_DAYS * 24 * 60 * 60 * 1000
  );

  if (existing && existingToken) {
    if (existing.needsRefresh) {
      await GuestSession.updateOne(
        { _id: existing.sessionId },
        { $set: { expiresAt: newExpiresAt, lastSeenAt: now } }
      );
      return {
        guestId: existing.guestId,
        rawToken: existingToken,
        expiresAt: newExpiresAt,
        isNew: false,
        refreshed: true,
      };
    }

    return {
      guestId: existing.guestId,
      rawToken: existingToken,
      expiresAt: existing.expiresAt,
      isNew: false,
      refreshed: false,
    };
  }

  await connectDB();
  const guestId = `gst_${crypto.randomUUID()}`;
  const rawToken = generateOpaqueToken(32);
  const tokenHash = hmacSha256(rawToken);
  const userAgentHash = userAgent ? hmacSha256(userAgent) : undefined;

  await GuestSession.create({
    guestId,
    tokenHash,
    expiresAt: newExpiresAt,
    lastSeenAt: now,
    userAgentHash,
  });

  return {
    guestId,
    rawToken,
    expiresAt: newExpiresAt,
    isNew: true,
    refreshed: true,
  };
}

export async function getRecoveredOrderNumbers(): Promise<string[]> {
  const cookieStore = await cookies();
  const token = cookieStore.get(RECOVERY_COOKIE_NAME)?.value;
  const payload = verifySignedPayload<{ orders?: string[] }>(token);
  if (!payload || !Array.isArray(payload.orders)) {
    return [];
  }
  return payload.orders.filter((o): o is string => typeof o === "string");
}

export function attachRecoveryCookie(
  response: NextResponse,
  orderNumbers: string[]
): void {
  const unique = Array.from(new Set(orderNumbers.map((o) => o.toUpperCase()))).slice(
    0,
    10
  );
  const signed = signPayload({ orders: unique }, 2 * 60 * 60); // 2 hours
  response.cookies.set(RECOVERY_COOKIE_NAME, signed, getCookieOptions(2 * 60 * 60));
}
