import { createHmac, timingSafeEqual, randomBytes, scryptSync } from "node:crypto";
import { pb, PbAppUser } from "@/lib/pocketbase";

const cookieName = "novel_helper_session";
const sessionMaxAge = 60 * 60 * 24 * 14;
const authSecret = process.env.AUTH_SECRET || "novel-helper-local-secret-change-me";

export interface AuthUser {
  id: string;
  email: string;
  displayName?: string;
}

function base64url(input: string) {
  return Buffer.from(input).toString("base64url");
}

function sign(payload: string) {
  return createHmac("sha256", authSecret).update(payload).digest("base64url");
}

function parseCookies(cookieHeader: string | null) {
  return Object.fromEntries(
    (cookieHeader ?? "")
      .split(";")
      .map((item) => item.trim())
      .filter(Boolean)
      .map((item) => {
        const index = item.indexOf("=");
        return index >= 0 ? [item.slice(0, index), decodeURIComponent(item.slice(index + 1))] : [item, ""];
      }),
  );
}

function toAuthUser(user: Pick<PbAppUser, "id" | "email" | "displayName">): AuthUser {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
  };
}

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) {
    return false;
  }

  const candidate = scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  return expected.length === candidate.length && timingSafeEqual(expected, candidate);
}

export function createSessionCookie(user: AuthUser) {
  const payload = base64url(JSON.stringify({
    userId: user.id,
    email: user.email,
    displayName: user.displayName ?? "",
    exp: Date.now() + sessionMaxAge * 1000,
  }));
  const token = `${payload}.${sign(payload)}`;

  return `${cookieName}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${sessionMaxAge}`;
}

export function clearSessionCookie() {
  return `${cookieName}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

export async function getAuthUser(request: Request): Promise<AuthUser | null> {
  const token = parseCookies(request.headers.get("cookie"))[cookieName];
  if (!token) {
    return null;
  }

  const [payload, signature] = token.split(".");
  if (!payload || !signature || sign(payload) !== signature) {
    return null;
  }

  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      userId?: string;
      email?: string;
      displayName?: string;
      exp?: number;
    };

    if (!data.userId || !data.email || !data.exp || data.exp < Date.now()) {
      return null;
    }

    return {
      id: data.userId,
      email: data.email,
      displayName: data.displayName,
    };
  } catch {
    return null;
  }
}

export async function requireAuth(request: Request) {
  const user = await getAuthUser(request);
  if (!user) {
    throw new Error("UNAUTHORIZED");
  }

  return user;
}

export async function assertProjectOwner(projectId: string, userId: string) {
  const profile = await pb.getProjectProfileById(projectId);
  if (profile.userId !== userId) {
    throw new Error("FORBIDDEN");
  }

  return profile;
}

export function publicUser(user: Pick<PbAppUser, "id" | "email" | "displayName">) {
  return toAuthUser(user);
}
