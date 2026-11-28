import { createHash, randomBytes } from "node:crypto";
import { parse as parseCookieHeader } from "cookie";
import { and, eq, gt } from "drizzle-orm";
import type { Request, Response } from "express";
import { getDb } from "./db";
import { ocSessions, ocUsers, type OrbitUser } from "../drizzle/schema";

export const ORBIT_SESSION_COOKIE = "orbitcheck_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 14;
const cookieOptions = {
  httpOnly: true,
  path: "/",
  sameSite: "none" as const,
  secure: true,
};

function digest(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function readSessionToken(req: Request) {
  const cookies = parseCookieHeader(req.headers.cookie ?? "");
  return cookies[ORBIT_SESSION_COOKIE] ?? null;
}

export async function resolveOrbitUser(req: Request): Promise<OrbitUser | null> {
  const token = readSessionToken(req);
  if (!token) return null;
  const db = await getDb();
  if (!db) return null;
  const rows = await db
    .select({ user: ocUsers })
    .from(ocSessions)
    .innerJoin(ocUsers, eq(ocSessions.userId, ocUsers.id))
    .where(and(eq(ocSessions.tokenHash, digest(token)), gt(ocSessions.expiresAt, new Date()), eq(ocUsers.active, true)))
    .limit(1);
  return rows[0]?.user ?? null;
}

export async function createOrbitSession(userId: number, res: Response) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await db.insert(ocSessions).values({ userId, tokenHash: digest(token), expiresAt });
  res.cookie(ORBIT_SESSION_COOKIE, token, { ...cookieOptions, maxAge: SESSION_TTL_MS });
}

export async function destroyOrbitSession(req: Request, res: Response) {
  const token = readSessionToken(req);
  const db = await getDb();
  if (token && db) await db.delete(ocSessions).where(eq(ocSessions.tokenHash, digest(token)));
  res.clearCookie(ORBIT_SESSION_COOKIE, { ...cookieOptions, maxAge: 0 });
}

export async function destroyUserSessions(userId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  await db.delete(ocSessions).where(eq(ocSessions.userId, userId));
}

export function passwordHash(password: string) {
  return import("bcryptjs").then(({ hash }) => hash(password, 12));
}

export function passwordMatches(password: string, hash: string) {
  return import("bcryptjs").then(({ compare }) => compare(password, hash));
}

export function sessionCookieOptions() {
  return { ...cookieOptions };
}
