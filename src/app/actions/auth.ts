"use server";

import { redirect } from "next/navigation";
import { createSession, destroySession, ensureAdminAccount } from "@/lib/auth";
import { queryOne, withTransaction } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/password";
import { authCredentialsSchema } from "@/lib/validations";

export async function loginAction(input: {
  username: string;
  password: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = authCredentialsSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Enter a valid username and password." };
  }

  try {
    await ensureAdminAccount();
    const username = parsed.data.username.toLowerCase();
    const user = await queryOne<{
      id: string;
      password_hash: string;
      is_authenticated: boolean;
    }>(
      `SELECT id, password_hash, is_authenticated
       FROM public.auth_users
       WHERE lower(username) = $1
       LIMIT 1`,
      [username]
    );
    if (!user || !(await verifyPassword(parsed.data.password, user.password_hash))) {
      return { ok: false, error: "Username or password is incorrect." };
    }
    if (!user.is_authenticated) {
      return {
        ok: false,
        error: "Your account is awaiting activation. Please contact the administrator.",
      };
    }

    await createSession(user.id);
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Could not log in.",
    };
  }
}

export async function signupAction(input: {
  username: string;
  password: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = authCredentialsSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Enter a valid username and password." };
  }

  try {
    await ensureAdminAccount();
    const username = parsed.data.username.toLowerCase();
    const email = `${username}@users.myquestionbank.local`;
    const passwordHash = await hashPassword(parsed.data.password);
    await withTransaction(async (client) => {
      const inserted = await client.query<{ id: string }>(
        `INSERT INTO public.auth_users (username, email, password_hash, role)
         VALUES ($1, $2, $3, 'user')
         RETURNING id`,
        [username, email, passwordHash]
      );
      const id = inserted.rows[0].id;
      await client.query(
        `INSERT INTO public.profiles (id, email, full_name, subjects_seeded)
         VALUES ($1, $2, $3, TRUE)`,
        [id, email, username]
      );
    });

    return { ok: true };
  } catch (error) {
    const databaseError = error as { code?: string };
    if (databaseError.code === "23505") {
      return { ok: false, error: "That username is already taken." };
    }
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Could not create your account.",
    };
  }
}

export async function logoutAction(): Promise<void> {
  await destroySession();
  redirect("/login");
}
