import crypto from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { query, queryOne, withTransaction } from "@/lib/db";
import { isDatabaseConfigured } from "@/lib/env";
import { hashPassword, verifyPassword } from "@/lib/password";
import type { Profile } from "@/types/database";

export type UserRole = "admin" | "user";

export interface AuthenticatedUser {
  id: string;
  username: string;
  email: string;
  role: UserRole;
}

class AdminSetupError extends Error {}

const SESSION_COOKIE = "mqb_session";
const SESSION_DURATION_MS = 30 * 24 * 60 * 60 * 1000;
const USERNAME_PATTERN = /^[a-z0-9._-]{3,32}$/;
let adminBootstrap: Promise<void> | null = null;

function userEmail(username: string): string {
  return `${username}@users.myquestionbank.local`;
}

async function provisionAdminAccount(): Promise<void> {
  const configuredUsername = process.env.ADMIN_USERNAME?.trim().toLowerCase() ?? "";
  const configuredPassword = process.env.ADMIN_PASSWORD ?? "";
  const existingAdmin = await queryOne<{
    id: string;
    username: string;
    password_hash: string;
  }>(
    `SELECT id, username, password_hash
     FROM public.auth_users
     WHERE role = 'admin'
     ORDER BY created_at ASC
     LIMIT 1`
  );

  if (!configuredUsername && !configuredPassword) {
    if (existingAdmin?.password_hash.startsWith("scrypt$")) return;
    throw new AdminSetupError(
      "Set ADMIN_USERNAME and ADMIN_PASSWORD in .env.local to initialize the admin account."
    );
  }
  if (!configuredUsername || !configuredPassword) {
    throw new AdminSetupError("Set both ADMIN_USERNAME and ADMIN_PASSWORD in .env.local.");
  }
  if (!USERNAME_PATTERN.test(configuredUsername)) {
    throw new AdminSetupError(
      "ADMIN_USERNAME must be 3-32 characters: letters, numbers, dot, underscore, or hyphen."
    );
  }
  if (configuredPassword.length < 6 || configuredPassword.length > 128) {
    throw new AdminSetupError("ADMIN_PASSWORD must be between 6 and 128 characters.");
  }

  await withTransaction(async (client) => {
    await client.query("SELECT pg_advisory_xact_lock(1936225072)");
    const adminResult = await client.query<{
      id: string;
      username: string;
      password_hash: string;
    }>(
      `SELECT id, username, password_hash
       FROM public.auth_users
       WHERE role = 'admin'
       ORDER BY created_at ASC
       LIMIT 1
       FOR UPDATE`
    );
    const admin = adminResult.rows[0];
    const email = userEmail(configuredUsername);

    if (admin) {
      const passwordMatches =
        admin.username === configuredUsername &&
        (await verifyPassword(configuredPassword, admin.password_hash));

      if (!passwordMatches) {
        const usernameOwner = await client.query<{ id: string }>(
          `SELECT id FROM public.auth_users WHERE lower(username) = $1 AND id <> $2 LIMIT 1`,
          [configuredUsername, admin.id]
        );
        if (usernameOwner.rows[0]) {
          throw new AdminSetupError("ADMIN_USERNAME is already assigned to another account.");
        }

        const passwordHash = await hashPassword(configuredPassword);
        await client.query(
          `UPDATE public.auth_users
           SET username = $1, email = $2, password_hash = $3
           WHERE id = $4`,
          [configuredUsername, email, passwordHash, admin.id]
        );
        await client.query(`DELETE FROM public.auth_sessions WHERE user_id = $1`, [admin.id]);
      }

      const profile = await client.query<{ id: string; subjects_seeded: boolean }>(
        `SELECT id, subjects_seeded FROM public.profiles WHERE id = $1 FOR UPDATE`,
        [admin.id]
      );
      if (!profile.rows[0]) {
        await client.query(
          `INSERT INTO public.profiles (id, email, full_name, subjects_seeded)
           VALUES ($1, $2, $3, FALSE)`,
          [admin.id, email, configuredUsername]
        );
      } else if (!profile.rows[0].subjects_seeded) {
        await client.query(`SELECT public.seed_default_subjects_for_user($1)`, [admin.id]);
      }
      await client.query(`UPDATE public.profiles SET email = $1 WHERE id = $2`, [email, admin.id]);
      return;
    }

    const usernameOwner = await client.query<{ id: string }>(
      `SELECT id FROM public.auth_users WHERE lower(username) = $1 LIMIT 1`,
      [configuredUsername]
    );
    if (usernameOwner.rows[0]) {
      throw new AdminSetupError("ADMIN_USERNAME is already assigned to a non-admin account.");
    }

    const passwordHash = await hashPassword(configuredPassword);
    const user = await client.query<{ id: string }>(
      `INSERT INTO public.auth_users (username, email, password_hash, role, is_authenticated)
       VALUES ($1, $2, $3, 'admin', TRUE)
       RETURNING id`,
      [configuredUsername, email, passwordHash]
    );
    const adminId = user.rows[0].id;
    await client.query(
      `INSERT INTO public.profiles (id, email, full_name, subjects_seeded)
       VALUES ($1, $2, $3, FALSE)`,
      [adminId, email, configuredUsername]
    );
    await client.query(`SELECT public.seed_default_subjects_for_user($1)`, [adminId]);
  });
}

export async function ensureAdminAccount(): Promise<void> {
  if (!adminBootstrap) {
    adminBootstrap = provisionAdminAccount().catch((error: unknown) => {
      adminBootstrap = null;
      throw error;
    });
  }
  await adminBootstrap;
}

export async function getQuestionBankOwnerId(): Promise<string> {
  const admin = await queryOne<{ id: string }>(
    `SELECT id FROM public.auth_users WHERE role = 'admin' ORDER BY created_at ASC LIMIT 1`
  );
  if (!admin) {
    throw new Error("The shared question bank has no admin owner.");
  }
  return admin.id;
}

export async function createSession(userId: string): Promise<void> {
  const token = crypto.randomBytes(32).toString("hex");
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);
  await query(
    `INSERT INTO public.auth_sessions (user_id, token_hash, expires_at)
     VALUES ($1, $2, $3)`,
    [userId, tokenHash, expiresAt]
  );

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (token) {
    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    await query(`DELETE FROM public.auth_sessions WHERE token_hash = $1`, [tokenHash]);
  }
  cookieStore.delete(SESSION_COOKIE);
}

export async function getAuthenticatedContext(): Promise<{
  configured: boolean;
  user: AuthenticatedUser | null;
  profile: Profile | null;
  setupError: string | null;
}> {
  if (!isDatabaseConfigured()) {
    return { configured: false, user: null, profile: null, setupError: null };
  }

  try {
    await ensureAdminAccount();
  } catch (error) {
    if (error instanceof AdminSetupError) {
      return {
        configured: true,
        user: null,
        profile: null,
        setupError: error.message,
      };
    }
    throw error;
  }
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return { configured: true, user: null, profile: null, setupError: null };

  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  const row = await queryOne<{
    user_id: string;
    username: string;
    auth_email: string;
    role: UserRole;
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
       u.username,
       u.email AS auth_email,
       u.role,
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
     WHERE s.token_hash = $1
       AND s.expires_at > now()
       AND u.is_authenticated = TRUE
     LIMIT 1`,
    [tokenHash]
  );
  if (!row) return { configured: true, user: null, profile: null, setupError: null };

  return {
    configured: true,
    setupError: null,
    user: {
      id: row.user_id,
      username: row.username,
      email: row.auth_email,
      role: row.role,
    },
    profile: row.profile_id
      ? {
          id: row.profile_id,
          email: row.profile_email,
          full_name: row.full_name,
          preferred_language: row.preferred_language ?? "en",
          default_exam_duration: row.default_exam_duration ?? 20,
          subjects_seeded: row.subjects_seeded ?? true,
          created_at: row.profile_created_at ?? new Date().toISOString(),
          updated_at: row.profile_updated_at ?? new Date().toISOString(),
        }
      : null,
  };
}

export async function requireUser(): Promise<{
  user: AuthenticatedUser;
  profile: Profile | null;
}> {
  const ctx = await getAuthenticatedContext();
  if (!ctx.configured || !ctx.user) {
    if (!ctx.configured) {
      throw new Error(
        "Database is not configured. Set DATABASE_URL in .env.local and run pnpm db:migrate."
      );
    }
    redirect("/login");
  }
  return { user: ctx.user, profile: ctx.profile };
}

export async function requireAdmin(): Promise<{
  user: AuthenticatedUser;
  profile: Profile | null;
}> {
  const context = await requireUser();
  if (context.user.role !== "admin") {
    redirect("/dashboard");
  }
  return context;
}
