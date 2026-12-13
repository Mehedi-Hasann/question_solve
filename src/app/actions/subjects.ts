"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { queryOne, withTransaction } from "@/lib/db";
import { subjectSchema } from "@/lib/validations";
import { slugify } from "@/lib/utils";
import type { Subject } from "@/types/database";

export async function createSubjectAction(input: {
  name: string;
  description?: string | null;
  color?: string;
  icon?: string;
}): Promise<{ ok: true; data: Subject } | { ok: false; error: string }> {
  const parsed = subjectSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid subject input." };
  }

  const { user } = await requireAdmin();

  try {
    const maxRow = await queryOne<{ max_order: number | null }>(
      `SELECT MAX(sort_order)::int AS max_order FROM public.subjects WHERE user_id = $1`,
      [user.id]
    );
    const nextOrder = Number(maxRow?.max_order ?? 0) + 1;

    const inserted = await queryOne<Subject>(
      `INSERT INTO public.subjects (user_id, name, slug, description, color, icon, sort_order, is_default)
       VALUES ($1, $2, $3, $4, $5, $6, $7, FALSE)
       RETURNING *`,
      [
        user.id,
        parsed.data.name,
        slugify(parsed.data.name),
        parsed.data.description || null,
        parsed.data.color,
        parsed.data.icon,
        nextOrder,
      ]
    );

    if (!inserted) {
      return { ok: false, error: "Failed to create subject." };
    }

    revalidatePath("/dashboard");
    revalidatePath("/subjects");
    revalidatePath("/questions");
    return { ok: true, data: inserted };
  } catch (err: unknown) {
    const pgErr = err as { code?: string; message?: string };
    if (pgErr.code === "23505") {
      return { ok: false, error: "A subject with this name already exists." };
    }
    return { ok: false, error: pgErr.message ?? "Database error." };
  }
}

export async function updateSubjectAction(
  subjectId: string,
  input: {
    name: string;
    description?: string | null;
    color?: string;
    icon?: string;
  }
): Promise<{ ok: true; data: Subject } | { ok: false; error: string }> {
  const parsed = subjectSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid subject input." };
  }

  const { user } = await requireAdmin();

  try {
    const updated = await queryOne<Subject>(
      `UPDATE public.subjects
       SET name = $1, slug = $2, description = $3, color = $4, icon = $5
       WHERE id = $6 AND user_id = $7
       RETURNING *`,
      [
        parsed.data.name,
        slugify(parsed.data.name),
        parsed.data.description || null,
        parsed.data.color,
        parsed.data.icon,
        subjectId,
        user.id,
      ]
    );

    if (!updated) {
      return { ok: false, error: "Subject not found." };
    }

    revalidatePath("/dashboard");
    revalidatePath("/subjects");
    revalidatePath(`/subjects/${subjectId}`);
    revalidatePath("/questions");
    return { ok: true, data: updated };
  } catch (err: unknown) {
    const pgErr = err as { code?: string; message?: string };
    if (pgErr.code === "23505") {
      return { ok: false, error: "Another subject already uses this name." };
    }
    return { ok: false, error: pgErr.message ?? "Database error." };
  }
}

export async function deleteSubjectAction(
  subjectId: string,
  options?: { moveToSubjectId?: string | null }
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { user } = await requireAdmin();

  try {
    await withTransaction(async (client) => {
      if (options?.moveToSubjectId) {
        if (options.moveToSubjectId === subjectId) {
          throw new Error("Target subject must be different from the deleted subject.");
        }
        await client.query(
          `UPDATE public.questions
           SET subject_id = $1
           WHERE subject_id = $2 AND user_id = $3`,
          [options.moveToSubjectId, subjectId, user.id]
        );
      } else {
        await client.query(
          `DELETE FROM public.questions WHERE subject_id = $1 AND user_id = $2`,
          [subjectId, user.id]
        );
      }

      await client.query(
        `DELETE FROM public.subjects WHERE id = $1 AND user_id = $2`,
        [subjectId, user.id]
      );
    });

    revalidatePath("/dashboard");
    revalidatePath("/subjects");
    revalidatePath("/questions");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Delete failed." };
  }
}
