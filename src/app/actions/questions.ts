"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getQuestionBankOwnerId, requireAdmin, requireUser } from "@/lib/auth";
import { queryOne, withTransaction } from "@/lib/db";
import { questionSchema, type QuestionInput } from "@/lib/validations";
import { summarizeRemainingExamQuestions } from "@/lib/exam-engine";
import { normalizeQuestionText, slugify } from "@/lib/utils";
import type { ParsedImportQuestion } from "@/lib/import-export";
import type { Question } from "@/types/database";

export async function checkDuplicateQuestionAction(
  subjectId: string,
  questionText: string,
  excludeQuestionId?: string
): Promise<{ isDuplicate: boolean; matchCount: number }> {
  const normalized = normalizeQuestionText(questionText);
  if (!normalized || !subjectId) {
    return { isDuplicate: false, matchCount: 0 };
  }

  await requireUser();
  const ownerId = await getQuestionBankOwnerId();
  const row = excludeQuestionId
    ? await queryOne<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt
         FROM public.questions
         WHERE user_id = $1 AND subject_id = $2 AND normalized_question = $3 AND id <> $4`,
        [ownerId, subjectId, normalized, excludeQuestionId]
      )
    : await queryOne<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt
         FROM public.questions
         WHERE user_id = $1 AND subject_id = $2 AND normalized_question = $3`,
        [ownerId, subjectId, normalized]
      );

  const matchCount = Number(row?.cnt ?? 0);
  return { isDuplicate: matchCount > 0, matchCount };
}

export async function createQuestionAction(
  input: QuestionInput
): Promise<{ ok: true; data: Question } | { ok: false; error: string }> {
  const parsed = questionSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid question input." };
  }

  const { user } = await requireAdmin();
  const d = parsed.data;

  try {
    const inserted = await queryOne<Question>(
      `INSERT INTO public.questions (
         user_id, subject_id, question_text, question_type,
         option_a, option_b, option_c, option_d,
         correct_answer, explanation, difficulty, topic
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       RETURNING *`,
      [
        user.id,
        d.subject_id,
        d.question_text,
        d.question_type,
        d.question_type === "mcq" ? d.option_a : null,
        d.question_type === "mcq" ? d.option_b : null,
        d.question_type === "mcq" ? d.option_c : null,
        d.question_type === "mcq" ? d.option_d : null,
        d.question_type === "mcq" ? d.correct_answer.toUpperCase() : d.correct_answer,
        d.explanation || null,
        d.difficulty,
        d.topic || null,
      ]
    );

    if (!inserted) {
      return { ok: false, error: "Failed to save question." };
    }

    revalidatePath("/dashboard");
    revalidatePath("/subjects");
    revalidatePath(`/subjects/${d.subject_id}`);
    revalidatePath("/questions");
    return { ok: true, data: inserted };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Database error." };
  }
}

export async function updateQuestionAction(
  questionId: string,
  input: QuestionInput
): Promise<{ ok: true; data: Question } | { ok: false; error: string }> {
  const parsed = questionSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid question input." };
  }

  const { user } = await requireAdmin();
  const d = parsed.data;

  try {
    const updated = await queryOne<Question>(
      `UPDATE public.questions
       SET subject_id = $1,
           question_text = $2,
           question_type = $3,
           option_a = $4,
           option_b = $5,
           option_c = $6,
           option_d = $7,
           correct_answer = $8,
           explanation = $9,
           difficulty = $10,
           topic = $11
       WHERE id = $12 AND user_id = $13
       RETURNING *`,
      [
        d.subject_id,
        d.question_text,
        d.question_type,
        d.question_type === "mcq" ? d.option_a : null,
        d.question_type === "mcq" ? d.option_b : null,
        d.question_type === "mcq" ? d.option_c : null,
        d.question_type === "mcq" ? d.option_d : null,
        d.question_type === "mcq" ? d.correct_answer.toUpperCase() : d.correct_answer,
        d.explanation || null,
        d.difficulty,
        d.topic || null,
        questionId,
        user.id,
      ]
    );

    if (!updated) {
      return { ok: false, error: "Question not found." };
    }

    revalidatePath("/dashboard");
    revalidatePath("/subjects");
    revalidatePath(`/subjects/${d.subject_id}`);
    revalidatePath("/questions");
    return { ok: true, data: updated };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Database error." };
  }
}

export async function deleteQuestionAction(
  questionId: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { user } = await requireAdmin();

  try {
    const deleted = await queryOne<{ subject_id: string }>(
      `DELETE FROM public.questions
       WHERE id = $1 AND user_id = $2
       RETURNING subject_id`,
      [questionId, user.id]
    );

    revalidatePath("/dashboard");
    revalidatePath("/subjects");
    if (deleted?.subject_id) {
      revalidatePath(`/subjects/${deleted.subject_id}`);
    }
    revalidatePath("/questions");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Database error." };
  }
}

export async function deleteTopicAction(
  subjectId: string,
  topic: string
): Promise<
  | { ok: true; deletedQuestionCount: number; deletedExamQuestionCount: number }
  | { ok: false; error: string }
> {
  const parsedSubjectId = z.string().uuid().safeParse(subjectId);
  const parsedTopic = z.string().trim().min(1).max(150).safeParse(topic);
  if (!parsedSubjectId.success || !parsedTopic.success) {
    return { ok: false, error: "Invalid subject or topic." };
  }

  const { user } = await requireAdmin();

  try {
    const deletion = await withTransaction(async (client) => {
      const targetQuestions = await client.query<{ id: string }>(
        `SELECT id
         FROM public.questions
         WHERE user_id = $1 AND subject_id = $2 AND topic = $3
         FOR UPDATE`,
        [user.id, parsedSubjectId.data, parsedTopic.data]
      );
      const questionIds = targetQuestions.rows.map((row) => row.id);
      if (questionIds.length === 0) {
        return {
          deletedQuestionCount: 0,
          deletedExamQuestionCount: 0,
          affectedExamIds: [] as string[],
        };
      }

      const deletedExamQuestions = await client.query<{ exam_id: string }>(
        `DELETE FROM public.exam_questions eq
         WHERE eq.question_id = ANY($1::uuid[])
            OR (
              eq.topic = $2
              AND EXISTS (
                SELECT 1
                FROM public.exams e
                WHERE e.id = eq.exam_id
                  AND e.subject_id = $3
              )
             )
         RETURNING exam_id`,
        [questionIds, parsedTopic.data, parsedSubjectId.data]
      );

      await client.query(
        `DELETE FROM public.questions
         WHERE user_id = $1 AND subject_id = $2 AND id = ANY($3::uuid[])`,
        [user.id, parsedSubjectId.data, questionIds]
      );

      const affectedExamIds = [...new Set(deletedExamQuestions.rows.map((row) => row.exam_id))];
      for (const examId of affectedExamIds) {
        const remaining = await client.query<{
          question_type: "mcq" | "written";
          marks: string | number;
          selected_answer: string | null;
          is_correct: boolean | null;
          review_status:
            | "auto"
            | "pending_review"
            | "reviewed_correct"
            | "reviewed_partial"
            | "reviewed_incorrect"
            | null;
          awarded_marks: string | number | null;
        }>(
          `SELECT
             eq.question_type,
             eq.marks,
             ea.selected_answer,
             ea.is_correct,
             ea.review_status,
             ea.awarded_marks
           FROM public.exam_questions eq
           LEFT JOIN public.exam_answers ea
             ON ea.exam_id = eq.exam_id
            AND ea.exam_question_id = eq.id
            AND ea.user_id = eq.user_id
           WHERE eq.exam_id = $1`,
          [examId]
        );
        const summary = summarizeRemainingExamQuestions(remaining.rows);

        if (summary.total_questions === 0) {
          await client.query(`DELETE FROM public.exams WHERE id = $1`, [examId]);
          continue;
        }

        await client.query(
          `UPDATE public.exams
           SET total_questions = $1,
               mcq_count = $2,
               written_count = $3,
               correct_count = $4,
               incorrect_count = $5,
               unanswered_count = $6,
               total_marks = $7,
               obtained_marks = $8,
               percentage = $9
           WHERE id = $10`,
          [
            summary.total_questions,
            summary.mcq_count,
            summary.written_count,
            summary.correct_count,
            summary.incorrect_count,
            summary.unanswered_count,
            summary.total_marks,
            summary.obtained_marks,
            summary.percentage,
            examId,
          ]
        );
      }

      return {
        deletedQuestionCount: questionIds.length,
        deletedExamQuestionCount: deletedExamQuestions.rowCount ?? 0,
        affectedExamIds,
      };
    });

    if (deletion.deletedQuestionCount === 0) {
      return { ok: false, error: "Topic not found or it has no questions." };
    }

    revalidatePath("/dashboard");
    revalidatePath("/subjects");
    revalidatePath(`/subjects/${parsedSubjectId.data}`);
    revalidatePath("/questions");
    revalidatePath("/exams/history");
    for (const examId of deletion.affectedExamIds) {
      revalidatePath(`/exams/${examId}/result`);
    }
    return {
      ok: true,
      deletedQuestionCount: deletion.deletedQuestionCount,
      deletedExamQuestionCount: deletion.deletedExamQuestionCount,
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Database error." };
  }
}

export async function bulkCreateQuestionsAction(
  items: QuestionInput[]
): Promise<{ ok: true; insertedCount: number } | { ok: false; error: string }> {
  if (!items.length) {
    return { ok: false, error: "Please add at least one valid question." };
  }

  const { user } = await requireAdmin();
  const validated: QuestionInput[] = [];

  for (let i = 0; i < items.length; i++) {
    const parsed = questionSchema.safeParse(items[i]);
    if (!parsed.success) {
      return {
        ok: false,
        error: `Question #${i + 1}: ${parsed.error.issues[0]?.message ?? "Invalid data"}`,
      };
    }
    validated.push(parsed.data);
  }

  try {
    await withTransaction(async (client) => {
      for (const d of validated) {
        await client.query(
          `INSERT INTO public.questions (
             user_id, subject_id, question_text, question_type,
             option_a, option_b, option_c, option_d,
             correct_answer, explanation, difficulty, topic
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
          [
            user.id,
            d.subject_id,
            d.question_text,
            d.question_type,
            d.question_type === "mcq" ? d.option_a : null,
            d.question_type === "mcq" ? d.option_b : null,
            d.question_type === "mcq" ? d.option_c : null,
            d.question_type === "mcq" ? d.option_d : null,
            d.question_type === "mcq" ? d.correct_answer.toUpperCase() : d.correct_answer,
            d.explanation || null,
            d.difficulty,
            d.topic || null,
          ]
        );
      }
    });

    revalidatePath("/dashboard");
    revalidatePath("/subjects");
    revalidatePath("/questions");
    return { ok: true, insertedCount: validated.length };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Database error." };
  }
}

export async function importQuestionsAction(payload: {
  fallbackSubjectId: string;
  assignAllToFallbackSubject?: boolean;
  questions: ParsedImportQuestion[];
  backupSubjects?: Array<{
    name: string;
    description: string | null;
    color: string;
    icon: string;
    sort_order: number;
  }>;
  skipDuplicates?: boolean;
}): Promise<
  | { ok: true; insertedCount: number; skippedDuplicates: number }
  | { ok: false; error: string }
> {
  if (!payload.questions.length) {
    return { ok: false, error: "No valid questions found in the imported file." };
  }

  const { user } = await requireAdmin();

  try {
    const result = await withTransaction(async (client) => {
      const existingSubjectsRes = await client.query<{ id: string; name: string }>(
        `SELECT id, name FROM public.subjects WHERE user_id = $1`,
        [user.id]
      );
      if (!existingSubjectsRes.rows.some((subject) => subject.id === payload.fallbackSubjectId)) {
        throw new Error("Selected import subject was not found.");
      }

      const subjectByName = new Map<string, string>();
      for (const s of existingSubjectsRes.rows) {
        subjectByName.set(s.name.trim().toLowerCase(), s.id);
      }

      const neededSubjectNames = new Set<string>();
      if (!payload.assignAllToFallbackSubject) {
        for (const s of payload.backupSubjects ?? []) {
          if (s.name.trim()) neededSubjectNames.add(s.name.trim());
        }
        for (const q of payload.questions) {
          if (q.subject_name?.trim()) neededSubjectNames.add(q.subject_name.trim());
        }
      }

      let orderCounter = existingSubjectsRes.rows.length + 1;
      for (const name of neededSubjectNames) {
        if (!subjectByName.has(name.toLowerCase())) {
          const meta = payload.backupSubjects?.find(
            (b) => b.name.trim().toLowerCase() === name.toLowerCase()
          );
          const created = await client.query<{ id: string; name: string }>(
            `INSERT INTO public.subjects (user_id, name, slug, description, color, icon, sort_order, is_default)
             VALUES ($1, $2, $3, $4, $5, $6, $7, FALSE)
             ON CONFLICT (user_id, name) DO UPDATE SET name = EXCLUDED.name
             RETURNING id, name`,
            [
              user.id,
              name,
              slugify(name),
              meta?.description ?? null,
              meta?.color ?? "#2563eb",
              meta?.icon ?? "BookOpen",
              meta?.sort_order ?? orderCounter++,
            ]
          );
          if (created.rows[0]) {
            subjectByName.set(created.rows[0].name.trim().toLowerCase(), created.rows[0].id);
          }
        }
      }

      const existingSet = new Set<string>();
      if (payload.skipDuplicates) {
        const existingQs = await client.query<{
          subject_id: string;
          normalized_question: string;
        }>(
          `SELECT subject_id, normalized_question FROM public.questions WHERE user_id = $1`,
          [user.id]
        );
        for (const eq of existingQs.rows) {
          existingSet.add(`${eq.subject_id}::${eq.normalized_question}`);
        }
      }

      let skippedDuplicates = 0;
      let insertedCount = 0;

      for (const q of payload.questions) {
        const resolvedSubjectId =
          (payload.assignAllToFallbackSubject
            ? undefined
            : q.subject_name && subjectByName.get(q.subject_name.trim().toLowerCase())) ||
          payload.fallbackSubjectId;

        const normKey = `${resolvedSubjectId}::${normalizeQuestionText(q.question_text)}`;
        if (payload.skipDuplicates && existingSet.has(normKey)) {
          skippedDuplicates += 1;
          continue;
        }
        existingSet.add(normKey);

        await client.query(
          `INSERT INTO public.questions (
             user_id, subject_id, question_text, question_type,
             option_a, option_b, option_c, option_d,
             correct_answer, explanation, difficulty, topic
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
          [
            user.id,
            resolvedSubjectId,
            q.question_text,
            q.question_type,
            q.question_type === "mcq" ? q.option_a : null,
            q.question_type === "mcq" ? q.option_b : null,
            q.question_type === "mcq" ? q.option_c : null,
            q.question_type === "mcq" ? q.option_d : null,
            q.correct_answer,
            q.explanation,
            q.difficulty,
            q.topic,
          ]
        );
        insertedCount += 1;
      }

      return { insertedCount, skippedDuplicates };
    });

    revalidatePath("/dashboard");
    revalidatePath("/subjects");
    revalidatePath(`/subjects/${payload.fallbackSubjectId}`);
    revalidatePath("/questions");
    return { ok: true, ...result };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Import failed." };
  }
}
