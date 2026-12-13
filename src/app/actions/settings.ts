"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin, requireUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { updateProfileSchema, type UpdateProfileInput } from "@/lib/validations";
import { DEFAULT_SUBJECTS } from "@/lib/constants";

export async function updateProfileAction(
  input: UpdateProfileInput
): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = updateProfileSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid settings." };
  }

  const { user } = await requireUser();
  try {
    await query(
      `UPDATE public.profiles
       SET full_name = $1, preferred_language = $2, default_exam_duration = $3
       WHERE id = $4`,
      [
        parsed.data.full_name,
        parsed.data.preferred_language,
        parsed.data.default_exam_duration,
        user.id,
      ]
    );

    revalidatePath("/settings");
    revalidatePath("/dashboard");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Update failed." };
  }
}

export async function restoreDefaultSubjectsAction(): Promise<
  { ok: true; addedCount: number } | { ok: false; error: string }
> {
  const { user } = await requireAdmin();

  try {
    const existing = await query<{ name: string }>(
      `SELECT name FROM public.subjects WHERE user_id = $1`,
      [user.id]
    );

    const existingNames = new Set(existing.map((s) => s.name.trim().toLowerCase()));
    const missing = DEFAULT_SUBJECTS.filter(
      (s) => !existingNames.has(s.name.trim().toLowerCase())
    );

    for (const s of missing) {
      await query(
        `INSERT INTO public.subjects (user_id, name, slug, description, color, icon, sort_order, is_default)
         VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE)
         ON CONFLICT (user_id, name) DO NOTHING`,
        [user.id, s.name, s.slug, s.description, s.color, s.icon, s.sort_order]
      );
    }

    revalidatePath("/dashboard");
    revalidatePath("/subjects");
    revalidatePath("/settings");
    return { ok: true, addedCount: missing.length };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Restore failed." };
  }
}
