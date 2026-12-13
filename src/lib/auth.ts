import crypto from "node:crypto";
import { queryOne, withTransaction } from "@/lib/db";
import { isDatabaseConfigured } from "@/lib/env";
import { DEFAULT_SUBJECTS } from "@/lib/constants";
import type { Profile } from "@/types/database";

export interface AuthenticatedUser {
  id: string;
  email: string;
}

const DEFAULT_OWNER_EMAIL = "owner@myquestionbank.local";
const DEFAULT_OWNER_NAME = "Personal Workspace";

async function createDefaultOwner(): Promise<Profile> {
  const randomPasswordHash = crypto.randomBytes(32).toString("hex");

  return withTransaction(async (client) => {
    // Re-check inside transaction to avoid race condition on parallel initial requests
    const existing = await client.query<Profile>(
      `SELECT * FROM public.profiles ORDER BY created_at ASC LIMIT 1`
    );
    if (existing.rows[0]) {
      return existing.rows[0];
    }

    const userRes = await client.query<{ id: string }>(
      `INSERT INTO public.auth_users (email, password_hash)
       VALUES ($1, $2)
       ON CONFLICT (email) DO UPDATE SET email = EXCLUDED.email
       RETURNING id`,
      [DEFAULT_OWNER_EMAIL, randomPasswordHash]
    );
    const ownerId = userRes.rows[0].id;

    const profRes = await client.query<Profile>(
      `INSERT INTO public.profiles (id, email, full_name, subjects_seeded)
       VALUES ($1, $2, $3, TRUE)
       ON CONFLICT (id) DO UPDATE SET full_name = COALESCE(public.profiles.full_name, EXCLUDED.full_name)
       RETURNING *`,
      [ownerId, DEFAULT_OWNER_EMAIL, DEFAULT_OWNER_NAME]
    );

    const countRes = await client.query<{ cnt: string }>(
      `SELECT COUNT(*)::text AS cnt FROM public.subjects WHERE user_id = $1`,
      [ownerId]
    );
    if (Number(countRes.rows[0]?.cnt ?? "0") === 0) {
      for (const s of DEFAULT_SUBJECTS) {
        await client.query(
          `INSERT INTO public.subjects (user_id, name, slug, description, color, icon, sort_order, is_default)
           VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE)
           ON CONFLICT (user_id, name) DO NOTHING`,
          [ownerId, s.name, s.slug, s.description, s.color, s.icon, s.sort_order]
        );
      }
    }

    return profRes.rows[0];
  });
}

export async function ensureUserBootstrap(
  userId: string,
  email: string,
  fullName?: string
): Promise<Profile | null> {
  let profile = await queryOne<Profile>(`SELECT * FROM public.profiles WHERE id = $1`, [userId]);

  if (!profile) {
    const resolvedName = fullName?.trim() || DEFAULT_OWNER_NAME;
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

export async function getAuthenticatedContext(): Promise<{
  configured: boolean;
  user: AuthenticatedUser | null;
  profile: Profile | null;
}> {
  if (!isDatabaseConfigured()) {
    return { configured: false, user: null, profile: null };
  }

  let profile = await queryOne<Profile>(
    `SELECT * FROM public.profiles ORDER BY created_at ASC LIMIT 1`
  );

  if (!profile) {
    profile = await createDefaultOwner();
  } else if (!profile.subjects_seeded) {
    profile = await ensureUserBootstrap(
      profile.id,
      profile.email ?? DEFAULT_OWNER_EMAIL,
      profile.full_name ?? DEFAULT_OWNER_NAME
    );
  }

  if (!profile) {
    return { configured: true, user: null, profile: null };
  }

  return {
    configured: true,
    user: {
      id: profile.id,
      email: profile.email ?? DEFAULT_OWNER_EMAIL,
    },
    profile,
  };
}

export async function requireUser(): Promise<{
  user: AuthenticatedUser;
  profile: Profile | null;
}> {
  const ctx = await getAuthenticatedContext();
  if (!ctx.configured || !ctx.user) {
    throw new Error(
      "Database is not configured. Set DATABASE_URL in .env.local and run pnpm db:migrate."
    );
  }
  return { user: ctx.user, profile: ctx.profile };
}
