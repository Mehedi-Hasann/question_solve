import { NextResponse } from "next/server";
import { z } from "zod";
import { queryOne, withTransaction } from "@/lib/db";
import { createSessionCookie, hashPassword } from "@/lib/auth";
import { DEFAULT_SUBJECTS } from "@/lib/constants";
import { isDatabaseConfigured } from "@/lib/env";

const signupSchema = z.object({
  fullName: z.string().trim().min(1, "Full name is required").max(120),
  email: z.string().trim().email("Please enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "DATABASE_URL is not configured." },
      { status: 500 }
    );
  }

  try {
    const body = await request.json();
    const parsed = signupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid signup input" },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const existing = await queryOne<{ id: string }>(
      `SELECT id FROM public.auth_users WHERE lower(email) = $1 LIMIT 1`,
      [email]
    );

    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const passwordHash = hashPassword(parsed.data.password);

    const userId = await withTransaction(async (client) => {
      const userRes = await client.query<{ id: string }>(
        `INSERT INTO public.auth_users (email, password_hash)
         VALUES ($1, $2)
         RETURNING id`,
        [email, passwordHash]
      );
      const newId = userRes.rows[0].id;

      await client.query(
        `INSERT INTO public.profiles (id, email, full_name, subjects_seeded)
         VALUES ($1, $2, $3, TRUE)`,
        [newId, email, parsed.data.fullName]
      );

      for (const s of DEFAULT_SUBJECTS) {
        await client.query(
          `INSERT INTO public.subjects (user_id, name, slug, description, color, icon, sort_order, is_default)
           VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE)
           ON CONFLICT (user_id, name) DO NOTHING`,
          [newId, s.name, s.slug, s.description, s.color, s.icon, s.sort_order]
        );
      }

      return newId;
    });

    await createSessionCookie(userId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Sign up failed." },
      { status: 500 }
    );
  }
}
