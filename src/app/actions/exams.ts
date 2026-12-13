"use server";

import { revalidatePath } from "next/cache";
import { getQuestionBankOwnerId, requireUser } from "@/lib/auth";
import { query, queryOne, withTransaction } from "@/lib/db";
import { startExamSchema, type StartExamInput } from "@/lib/validations";
import { evaluateExamSubmission, selectExamQuestions } from "@/lib/exam-engine";
import type { AnswerReviewStatus, ExamQuestion, Question } from "@/types/database";

export async function createExamAction(
  input: StartExamInput
): Promise<{ ok: true; examId: string } | { ok: false; error: string }> {
  const parsed = startExamSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid exam settings." };
  }

  const { user } = await requireUser();
  const questionBankOwnerId = await getQuestionBankOwnerId();
  const cfg = parsed.data;

  try {
    const subject = await queryOne<{ id: string; name: string }>(
      `SELECT id, name FROM public.subjects WHERE id = $1 AND user_id = $2 LIMIT 1`,
      [cfg.subject_id, questionBankOwnerId]
    );

    if (!subject) {
      return { ok: false, error: "Selected subject was not found." };
    }

    const poolData = await query<Question>(
      `SELECT * FROM public.questions WHERE user_id = $1 AND subject_id = $2 ORDER BY created_at ASC`,
      [questionBankOwnerId, cfg.subject_id]
    );

    const selectedTopicNames = cfg.topics ?? (cfg.topic ? [cfg.topic] : []);
    const hasSelectedTopics = selectedTopicNames.length > 0;
    const unavailableTopic = selectedTopicNames.find(
      (topic) => !poolData.some((question) => question.topic === topic)
    );
    if (unavailableTopic) {
      return { ok: false, error: `No questions are available for the topic "${unavailableTopic}".` };
    }

    const requiredTopicCount = hasSelectedTopics
      ? selectedTopicNames.length
      : new Set(poolData.map((question) => question.topic).filter(Boolean)).size;
    if (!cfg.include_all && cfg.question_count < requiredTopicCount) {
      return {
        ok: false,
        error: `Choose at least ${requiredTopicCount} questions to include every selected topic.`,
      };
    }

    const selected = selectExamQuestions(poolData, {
      topicFilters: cfg.topics ?? (cfg.topic ? [cfg.topic] : undefined),
      difficultyFilter: cfg.difficulty_filter,
      questionTypeFilter: cfg.question_type_filter,
      selectionMode: cfg.selection_mode,
      count: cfg.question_count,
      includeAll: cfg.include_all,
    });

    if (selected.length === 0) {
      return {
        ok: false,
        error: "No questions match the selected subject and topics.",
      };
    }

    const mcqCount = selected.filter((q) => q.question_type === "mcq").length;
    const writtenCount = selected.length - mcqCount;
    const topicTitle = cfg.topics?.length
      ? `${cfg.topics.length} Topic${cfg.topics.length === 1 ? "" : "s"}`
      : cfg.topic;
    const examTitle =
      cfg.title?.trim() ||
      `${subject.name}${topicTitle ? ` — ${topicTitle}` : ""} Examination`;

    const examId = await withTransaction(async (client) => {
      const examRes = await client.query<{ id: string }>(
        `INSERT INTO public.exams (
           user_id, subject_id, subject_name, title, mode,
           difficulty_filter, selection_mode, duration_minutes,
           total_questions, mcq_count, written_count, unanswered_count,
           total_marks, status
         )
         VALUES ($1, $2, $3, $4, 'exam', $5, $6, $7, $8, $9, $10, $11, $12, 'in_progress')
         RETURNING id`,
        [
          user.id,
          subject.id,
          subject.name,
          examTitle,
          hasSelectedTopics ? "all" : cfg.difficulty_filter,
          cfg.selection_mode,
          cfg.duration_minutes,
          selected.length,
          mcqCount,
          writtenCount,
          selected.length,
          mcqCount > 0 ? mcqCount : selected.length,
        ]
      );

      const newExamId = examRes.rows[0].id;

      for (let idx = 0; idx < selected.length; idx++) {
        const q = selected[idx];
        await client.query(
          `INSERT INTO public.exam_questions (
             exam_id, user_id, question_id, question_order,
             question_text, question_type, option_a, option_b, option_c, option_d,
             correct_answer, explanation, difficulty, topic, marks
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, 1)`,
          [
            newExamId,
            user.id,
            q.id,
            idx + 1,
            q.question_text,
            q.question_type,
            q.option_a,
            q.option_b,
            q.option_c,
            q.option_d,
            q.correct_answer,
            q.explanation,
            q.difficulty,
            q.topic,
          ]
        );
      }

      return newExamId;
    });

    revalidatePath("/dashboard");
    revalidatePath("/exams/history");
    return { ok: true, examId };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Failed to create exam." };
  }
}

export async function saveExamAnswerAction(payload: {
  examId: string;
  examQuestionId: string;
  selectedAnswer: string | null;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const { user } = await requireUser();

  try {
    await query(
      `INSERT INTO public.exam_answers (exam_id, exam_question_id, user_id, selected_answer, answered_at)
       VALUES ($1, $2, $3, $4, now())
       ON CONFLICT (exam_id, exam_question_id)
       DO UPDATE SET selected_answer = EXCLUDED.selected_answer, answered_at = now()`,
      [payload.examId, payload.examQuestionId, user.id, payload.selectedAnswer]
    );
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Failed to save answer." };
  }
}

export async function submitExamAction(payload: {
  examId: string;
  answers: Record<string, string | null>;
  timeTakenSeconds: number;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const { user } = await requireUser();

  try {
    const exam = await queryOne<{ id: string; status: string }>(
      `SELECT id, status FROM public.exams WHERE id = $1 AND user_id = $2 LIMIT 1`,
      [payload.examId, user.id]
    );

    if (!exam) return { ok: false, error: "Examination not found." };
    if (exam.status === "completed") return { ok: true };

    const eqRows = await query<
      Pick<ExamQuestion, "id" | "question_type" | "correct_answer" | "marks">
    >(
      `SELECT id, question_type, correct_answer, marks
       FROM public.exam_questions
       WHERE exam_id = $1 AND user_id = $2
       ORDER BY question_order ASC`,
      [payload.examId, user.id]
    );

    const evaluation = evaluateExamSubmission(eqRows, payload.answers);

    await withTransaction(async (client) => {
      for (const a of evaluation.gradedAnswers) {
        await client.query(
          `INSERT INTO public.exam_answers (
             exam_id, exam_question_id, user_id, selected_answer,
             is_correct, review_status, awarded_marks, answered_at
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, now())
           ON CONFLICT (exam_id, exam_question_id)
           DO UPDATE SET
             selected_answer = EXCLUDED.selected_answer,
             is_correct = EXCLUDED.is_correct,
             review_status = EXCLUDED.review_status,
             awarded_marks = EXCLUDED.awarded_marks,
             answered_at = now()`,
          [
            payload.examId,
            a.exam_question_id,
            user.id,
            a.selected_answer,
            a.is_correct,
            a.review_status,
            a.awarded_marks,
          ]
        );
      }

      await client.query(
        `UPDATE public.exams
         SET correct_count = $1,
             incorrect_count = $2,
             unanswered_count = $3,
             total_marks = $4,
             obtained_marks = $5,
             percentage = $6,
             time_taken_seconds = $7,
             status = 'completed',
             completed_at = now()
         WHERE id = $8 AND user_id = $9`,
        [
          evaluation.correct_count,
          evaluation.incorrect_count,
          evaluation.unanswered_count,
          evaluation.total_marks,
          evaluation.obtained_marks,
          evaluation.percentage,
          Math.max(0, Math.round(payload.timeTakenSeconds)),
          payload.examId,
          user.id,
        ]
      );
    });

    revalidatePath("/dashboard");
    revalidatePath("/exams/history");
    revalidatePath(`/exams/${payload.examId}/result`);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Failed to submit exam." };
  }
}

export async function reviewWrittenAnswerAction(payload: {
  examId: string;
  examQuestionId: string;
  reviewStatus: Extract<
    AnswerReviewStatus,
    "reviewed_correct" | "reviewed_partial" | "reviewed_incorrect"
  >;
  awardedMarks: number;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const { user } = await requireUser();

  const isCorrect =
    payload.reviewStatus === "reviewed_correct"
      ? true
      : payload.reviewStatus === "reviewed_incorrect"
        ? false
        : null;

  try {
    await withTransaction(async (client) => {
      await client.query(
        `INSERT INTO public.exam_answers (
           exam_id, exam_question_id, user_id, is_correct, review_status, awarded_marks
         )
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (exam_id, exam_question_id)
         DO UPDATE SET
           is_correct = EXCLUDED.is_correct,
           review_status = EXCLUDED.review_status,
           awarded_marks = EXCLUDED.awarded_marks`,
        [
          payload.examId,
          payload.examQuestionId,
          user.id,
          isCorrect,
          payload.reviewStatus,
          Math.max(0, Number(payload.awardedMarks)),
        ]
      );

      const eqRows = await client.query<{ id: string; question_type: string; marks: string }>(
        `SELECT id, question_type, marks FROM public.exam_questions WHERE exam_id = $1 AND user_id = $2`,
        [payload.examId, user.id]
      );
      const ansRows = await client.query<{
        exam_question_id: string;
        review_status: AnswerReviewStatus;
        awarded_marks: string;
      }>(
        `SELECT exam_question_id, review_status, awarded_marks FROM public.exam_answers WHERE exam_id = $1 AND user_id = $2`,
        [payload.examId, user.id]
      );

      const ansMap = new Map(ansRows.rows.map((a) => [a.exam_question_id, a]));
      let totalMarks = 0;
      let obtainedMarks = 0;

      for (const eq of eqRows.rows) {
        const ans = ansMap.get(eq.id);
        if (eq.question_type === "mcq" || (ans && ans.review_status !== "pending_review")) {
          totalMarks += Number(eq.marks) || 1;
          obtainedMarks += Number(ans?.awarded_marks ?? 0);
        }
      }

      const percentage = totalMarks > 0 ? Number(((obtainedMarks / totalMarks) * 100).toFixed(2)) : 0;

      await client.query(
        `UPDATE public.exams
         SET total_marks = $1, obtained_marks = $2, percentage = $3
         WHERE id = $4 AND user_id = $5`,
        [
          Number(totalMarks.toFixed(2)),
          Number(obtainedMarks.toFixed(2)),
          percentage,
          payload.examId,
          user.id,
        ]
      );
    });

    revalidatePath(`/exams/${payload.examId}/result`);
    revalidatePath("/exams/history");
    revalidatePath("/dashboard");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Failed to save review." };
  }
}

export async function deleteExamAction(
  examId: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { user } = await requireUser();
  try {
    await query(`DELETE FROM public.exams WHERE id = $1 AND user_id = $2`, [examId, user.id]);
    revalidatePath("/dashboard");
    revalidatePath("/exams/history");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Failed to delete exam." };
  }
}
