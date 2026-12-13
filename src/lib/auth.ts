import crypto from "node:crypto";
import { cookies } from "next/headers";
import { getDb } from "./db";
import type { SessionUser, UserRole } from "./types";

const COOKIE_NAME = "utsav_session";

function getSecret(): string {
  return process.env.AUTH_SESSION_SECRET || "utsavspace-local-dev-secret-key-2026-change-in-prod";
}

interface TokenPayload {
  userId: string;
  exp: number;
}

export function signSessionToken(userId: string): string {
  const payload: TokenPayload = {
    userId,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7, // 7 days
  };
  const data = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", getSecret()).update(data).digest("base64url");
  return `${data}.${sig}`;
}

export function verifySessionToken(token: string): TokenPayload | null {
  try {
    const [data, sig] = token.split(".");
    if (!data || !sig) return null;
    const expected = crypto.createHmac("sha256", getSecret()).update(data).digest("base64url");
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const payload = JSON.parse(Buffer.from(data, "base64url").toString("utf8")) as TokenPayload;
    if (!payload.userId || payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function setSessionCookie(userId: string) {
  const cookieStore = await cookies();
  const token = signSessionToken(userId);
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NEXT_PUBLIC_APP_URL?.startsWith("https://") ?? false,
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}

export function getUserById(userId: string): SessionUser | null {
  const db = getDb();
  const user = db
    .prepare("SELECT id, name, email, mobile, avatar_url, status FROM users WHERE id = ?")
    .get(userId) as
    | {
        id: string;
        name: string;
        email: string;
        mobile: string;
        avatar_url: string | null;
        status: "active" | "suspended";
      }
    | undefined;

  if (!user) return null;

  const roleRows = db
    .prepare("SELECT role FROM user_roles WHERE user_id = ?")
    .all(userId) as { role: UserRole }[];
  const roles = roleRows.map((r) => r.role);

  const ownerRow = db
    .prepare(
      "SELECT id, business_name, gst_number, bio, contact_privacy, is_verified FROM hall_owners WHERE user_id = ?"
    )
    .get(userId) as
    | {
        id: string;
        business_name: string;
        gst_number: string | null;
        bio: string | null;
        contact_privacy: "public" | "masked" | "after_booking";
        is_verified: number;
      }
    | undefined;

  return {
    ...user,
    roles,
    owner_profile: ownerRow
      ? {
          id: ownerRow.id,
          business_name: ownerRow.business_name,
          gst_number: ownerRow.gst_number,
          bio: ownerRow.bio,
          contact_privacy: ownerRow.contact_privacy,
          is_verified: Boolean(ownerRow.is_verified),
        }
      : null,
  };
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;
  const payload = verifySessionToken(token);
  if (!payload) return null;
  const user = getUserById(payload.userId);
  if (!user || user.status === "suspended") return null;
  return user;
}

export async function requireUser(requiredRole?: UserRole): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new AuthError("Authentication required", 401);
  }
  if (requiredRole && !user.roles.includes(requiredRole) && !user.roles.includes("admin")) {
    throw new AuthError(`Access restricted to ${requiredRole} accounts`, 403);
  }
  return user;
}

export class AuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.status = status;
  }
}
