import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import { connectDB } from "@/lib/db/connect";
import { Admin } from "@/models/Admin";
import { AdminActivity } from "@/models/AdminActivity";
import { signPayload, verifySignedPayload } from "@/lib/security/crypto";
import type { AdminRole } from "@/types";

export const ADMIN_COOKIE_NAME = "grabio_admin_session";
const ADMIN_SESSION_TTL_SECONDS = 12 * 60 * 60; // 12 hours

export interface AdminSession {
  adminId: string | null;
  email: string;
  name: string;
  role: AdminRole;
}

export class AdminAuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.status = status;
  }
}

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 12);
}

export async function verifyPassword(
  plain: string,
  hash: string
): Promise<boolean> {
  if (!plain || !hash) return false;
  return bcrypt.compare(plain, hash);
}

function resolveEnvPasswordHash(): string | undefined {
  const b64 = process.env.ADMIN_PASSWORD_HASH_B64?.trim();
  if (b64) {
    try {
      const decoded = Buffer.from(b64, "base64").toString("utf8").trim();
      if (decoded.startsWith("$2")) return decoded;
    } catch {
      // Ignore malformed base64
    }
  }

  const raw = process.env.ADMIN_PASSWORD_HASH?.trim();
  if (!raw) return undefined;

  // Strip optional surrounding quotes if passed literally
  const unquoted = raw.replace(/^['"]|['"]$/g, "");
  if (!unquoted.startsWith("$2")) {
    console.warn(
      "[GRABIO ADMIN AUTH] ADMIN_PASSWORD_HASH does not look like a bcrypt hash ($2b$...). Run: npm run hash-password -- \"YourPassword\""
    );
    return undefined;
  }
  return unquoted;
}

export async function authenticateAdmin(
  email: string,
  password: string
): Promise<AdminSession | null> {
  const normalizedEmail = email.trim().toLowerCase();
  let dbUnavailableError: unknown = null;

  // 1. Check MongoDB Admin accounts (isolated so a transient DB outage still lets env-admin check run)
  try {
    await connectDB();
    const dbAdmin = await Admin.findOne({
      email: normalizedEmail,
      isActive: true,
    });

    if (dbAdmin) {
      const valid = await verifyPassword(password, dbAdmin.passwordHash);
      if (!valid) return null;

      await Admin.updateOne(
        { _id: dbAdmin._id },
        { $set: { lastLoginAt: new Date() } }
      );

      return {
        adminId: String(dbAdmin._id),
        email: dbAdmin.email,
        name: dbAdmin.name,
        role: dbAdmin.role,
      };
    }
  } catch (err) {
    dbUnavailableError = err;
    console.error("MongoDB admin lookup failed:", err);
  }

  // 2. Check environment-configured admin credentials
  const envEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const envHash = resolveEnvPasswordHash();

  if (envEmail && envHash && normalizedEmail === envEmail) {
    const valid = await verifyPassword(password, envHash);
    if (!valid) return null;

    return {
      adminId: null,
      email: envEmail,
      name: "Store Administrator",
      role: "super_admin",
    };
  }

  if (dbUnavailableError) {
    throw new AdminAuthError(
      "Database unavailable. Check your MongoDB Atlas Network Access IP whitelist.",
      503
    );
  }

  return null;
}

export function attachAdminCookie(
  response: NextResponse,
  session: AdminSession
): void {
  const token = signPayload(
    {
      adminId: session.adminId,
      email: session.email,
      name: session.name,
      role: session.role,
    },
    ADMIN_SESSION_TTL_SECONDS
  );

  response.cookies.set(ADMIN_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ADMIN_SESSION_TTL_SECONDS,
  });
}

export function clearAdminCookie(response: NextResponse): void {
  response.cookies.set(ADMIN_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function getAdminSession(): Promise<AdminSession | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  const payload = verifySignedPayload<{
    adminId?: string | null;
    email?: string;
    name?: string;
    role?: AdminRole;
  }>(token);

  if (!payload || !payload.email || !payload.role) {
    return null;
  }

  return {
    adminId: payload.adminId ?? null,
    email: payload.email,
    name: payload.name ?? "Admin",
    role: payload.role,
  };
}

export async function requireAdmin(
  allowedRoles: AdminRole[] = ["super_admin", "admin", "manager"]
): Promise<AdminSession> {
  const session = await getAdminSession();
  if (!session) {
    throw new AdminAuthError("Admin authentication required", 401);
  }
  if (!allowedRoles.includes(session.role)) {
    throw new AdminAuthError("Insufficient admin permissions", 403);
  }
  return session;
}

export async function logAdminActivity(params: {
  admin: AdminSession;
  action: string;
  entityType: "Product" | "Category" | "Order" | "Admin" | "Auth";
  entityId?: string;
  summary: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
}): Promise<void> {
  try {
    await connectDB();
    await AdminActivity.create({
      adminId: params.admin.adminId,
      adminEmail: params.admin.email,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId,
      summary: params.summary,
      metadata: params.metadata,
      ipAddress: params.ipAddress,
    });
  } catch (err) {
    console.error("Failed to write AdminActivity log:", err);
  }
}
