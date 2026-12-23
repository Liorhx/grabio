import crypto from "crypto";

const DEV_FALLBACK_SECRET = "grabio-dev-only-ephemeral-secret-change-in-production-32chars";

export function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (secret && secret.length >= 32) {
    return secret;
  }
  if (process.env.NODE_ENV === "production" && !process.env.VITEST) {
    throw new Error(
      "SESSION_SECRET must be set to a cryptographically strong value (>= 32 chars) in production."
    );
  }
  return secret && secret.length > 0 ? secret.padEnd(32, "0") : DEV_FALLBACK_SECRET;
}

export function hmacSha256(value: string): string {
  return crypto
    .createHmac("sha256", getSessionSecret())
    .update(value)
    .digest("hex");
}

export function generateOpaqueToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("base64url");
}

export function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  const bufA = Buffer.from(a, "hex");
  const bufB = Buffer.from(b, "hex");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function signPayload<T extends Record<string, unknown>>(
  payload: T,
  ttlSeconds: number
): string {
  const data = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(data), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySignedPayload<T extends Record<string, unknown>>(
  token: string | undefined | null
): (T & { exp: number }) | null {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  const expectedSig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(encoded)
    .digest("base64url");

  const a = Buffer.from(providedSig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as T & { exp?: number };
    if (
      typeof parsed.exp !== "number" ||
      parsed.exp <= Math.floor(Date.now() / 1000)
    ) {
      return null;
    }
    return parsed as T & { exp: number };
  } catch {
    return null;
  }
}

export function normalizeIndianPhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  let normalized = digits;
  if (digits.length === 12 && digits.startsWith("91")) {
    normalized = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith("0")) {
    normalized = digits.slice(1);
  }
  if (/^[6-9]\d{9}$/.test(normalized)) {
    return normalized;
  }
  return null;
}

export function hashPhone(normalizedPhone: string): string {
  return hmacSha256(`phone:${normalizedPhone}`);
}

export function maskPhone(phone: string): string {
  if (phone.length < 4) return "******";
  return `${phone.slice(0, 2)}******${phone.slice(-2)}`;
}
