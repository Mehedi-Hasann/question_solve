import crypto from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { query, queryOne, withTransaction } from "@/lib/db";
import { getAuthSecret, isDatabaseConfigured } from "@/lib/env";
import { DEFAULT_SUBJECTS } from "@/lib/constants";
import type { Profile } from "@/types/database";

export const SESSION_COOKIE_NAME = "mqb_session";
const SESSION_DURATION_DAYS = 30;

export interface AuthenticatedUser {
  id: string;
  email: string;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(":");
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, "hex");
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

function hashSessionToken(token: string): string {
  return crypto.createHmac("sha256", getAuthSecret()).update(token).digest("hex");
}

export async function createSessionCookie(userId: string): Promise<void> {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_DURATION_DAYS * 24 * 60 * 60 * 1000);

  await query(
    `INSERT INTO public.auth_sessions (user_id, token_hash, expires_at)
     VALUES ($1, $2, $3)`,
    [userId, tokenHash, expiresAt.toISOString()]
  );

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroyCurrentSession(): Promise<void> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (rawToken && isDatabaseConfigured()) {
    const tokenHash = hashSessionToken(rawToken);
    await query(`DELETE FROM public.auth_sessions WHERE token_hash = $1`, [tokenHash]);
  }

  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getAuthenticatedContext(): Promise<{
  configured: boolean;
  user: AuthenticatedUser | null;
  profile: Profile | null;
}> {
  if (!isDatabaseConfigured()) {
    return { configured: false, user: null, profile: null };
  }

  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) {
    return { configured: true, user: null, profile: null };
  }

  const tokenHash = hashSessionToken(rawToken);
  const row = await queryOne<{
    user_id: string;
    user_email: string;
    profile_id: string | null;
    profile_email: string | null;
    full_name: string | null;
    preferred_language: "en" | "bn" | null;
    default_exam_duration: number | null;
    subjects_seeded: boolean | null;
    profile_created_at: string | null;
    profile_updated_at: string | null;
  }>(
    `SELECT
       u.id AS user_id,
       u.email AS user_email,
       p.id AS profile_id,
       p.email AS profile_email,
       p.full_name,
       p.preferred_language,
       p.default_exam_duration,
       p.subjects_seeded,
       p.created_at AS profile_created_at,
       p.updated_at AS profile_updated_at
     FROM public.auth_sessions s
     JOIN public.auth_users u ON u.id = s.user_id
     LEFT JOIN public.profiles p ON p.id = u.id
     WHERE s.token_hash = $1 AND s.expires_at > now()
     LIMIT 1`,
    [tokenHash]
  );

  if (!row) {
    return { configured: true, user: null, profile: null };
  }

  const user: AuthenticatedUser = { id: row.user_id, email: row.user_email };

  if (row.profile_id && row.subjects_seeded) {
    return {
      configured: true,
      user,
      profile: {
        id: row.profile_id,
        email: row.profile_email,
        full_name: row.full_name,
        preferred_language: row.preferred_language ?? "en",
        default_exam_duration: row.default_exam_duration ?? 20,
        subjects_seeded: true,
        created_at: row.profile_created_at ?? new Date().toISOString(),
        updated_at: row.profile_updated_at ?? new Date().toISOString(),
      },
    };
  }

  const profile = await ensureUserBootstrap(user.id, user.email);
  return { configured: true, user, profile };
}

export async function requireUser(): Promise<{
  user: AuthenticatedUser;
  profile: Profile | null;
}> {
  const ctx = await getAuthenticatedContext();
  if (!ctx.configured) {
    redirect("/login?setup=missing");
  }
  if (!ctx.user) {
    redirect("/login");
  }
  return { user: ctx.user, profile: ctx.profile };
}

export async function ensureUserBootstrap(
  userId: string,
  email: string,
  fullName?: string
): Promise<Profile | null> {
  let profile = await queryOne<Profile>(`SELECT * FROM public.profiles WHERE id = $1`, [userId]);

  if (!profile) {
    const resolvedName = fullName?.trim() || email.split("@")[0] || "Owner";
    profile = await queryOne<Profile>(
      `INSERT INTO public.profiles (id, email, full_name)
       VALUES ($1, $2, $3)
       ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email
       RETURNING *`,
      [userId, email, resolvedName]
    );
  }

  if (profile && !profile.subjects_seeded) {
    await withTransaction(async (client) => {
      const countRes = await client.query<{ cnt: string }>(
        `SELECT COUNT(*)::text AS cnt FROM public.subjects WHERE user_id = $1`,
        [userId]
      );
      const count = Number(countRes.rows[0]?.cnt ?? "0");

      if (count === 0) {
        for (const s of DEFAULT_SUBJECTS) {
          await client.query(
            `INSERT INTO public.subjects (user_id, name, slug, description, color, icon, sort_order, is_default)
             VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE)
             ON CONFLICT (user_id, name) DO NOTHING`,
            [userId, s.name, s.slug, s.description, s.color, s.icon, s.sort_order]
          );
        }
      }

      const upd = await client.query<Profile>(
        `UPDATE public.profiles SET subjects_seeded = TRUE WHERE id = $1 RETURNING *`,
        [userId]
      );
      if (upd.rows[0]) {
        profile = upd.rows[0];
      }
    });
  }

  return profile;
}
