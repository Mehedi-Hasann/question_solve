import { getQuestionBankOwnerId, requireUser } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import type {
  DashboardStats,
  DifficultyLevel,
  Exam,
  ExamAnswer,
  ExamQuestion,
  ExamQuestionWithAnswer,
  ExamWithDetails,
  Question,
  QuestionType,
  SubjectWithStats,
} from "@/types/database";

function mapExamRow(row: Record<string, unknown>): Exam {
  return {
    ...(row as unknown as Exam),
    total_marks: Number(row.total_marks ?? 0),
    obtained_marks: Number(row.obtained_marks ?? 0),
    percentage: Number(row.percentage ?? 0),
  };
}

export async function getSubjectsWithStats(): Promise<SubjectWithStats[]> {
  await requireUser();
  const ownerId = await getQuestionBankOwnerId();

  const rows = await query<
    SubjectWithStats & {
      question_count: string | number;
      mcq_count: string | number;
      written_count: string | number;
      easy_count: string | number;
      medium_count: string | number;
      hard_count: string | number;
    }
  >(
    `SELECT
       s.*,
       COUNT(q.id)::int AS question_count,
       COUNT(q.id) FILTER (WHERE q.question_type = 'mcq')::int AS mcq_count,
       COUNT(q.id) FILTER (WHERE q.question_type = 'written')::int AS written_count,
       COUNT(q.id) FILTER (WHERE q.difficulty = 'easy')::int AS easy_count,
       COUNT(q.id) FILTER (WHERE q.difficulty = 'medium')::int AS medium_count,
       COUNT(q.id) FILTER (WHERE q.difficulty = 'hard')::int AS hard_count
     FROM public.subjects s
     LEFT JOIN public.questions q
       ON q.subject_id = s.id AND q.user_id = s.user_id
     WHERE s.user_id = $1
     GROUP BY s.id
     ORDER BY s.sort_order ASC, s.created_at ASC`,
    [ownerId]
  );

  return rows.map((r) => ({
    ...r,
    question_count: Number(r.question_count ?? 0),
    mcq_count: Number(r.mcq_count ?? 0),
    written_count: Number(r.written_count ?? 0),
    easy_count: Number(r.easy_count ?? 0),
    medium_count: Number(r.medium_count ?? 0),
    hard_count: Number(r.hard_count ?? 0),
  }));
}

export async function getSubjectById(subjectId: string): Promise<SubjectWithStats | null> {
  await requireUser();
  const ownerId = await getQuestionBankOwnerId();
  const row = await queryOne<
    SubjectWithStats & {
      question_count: string | number;
      mcq_count: string | number;
      written_count: string | number;
      easy_count: string | number;
      medium_count: string | number;
      hard_count: string | number;
    }
  >(
    `SELECT
       s.*,
       COUNT(q.id)::int AS question_count,
       COUNT(q.id) FILTER (WHERE q.question_type = 'mcq')::int AS mcq_count,
       COUNT(q.id) FILTER (WHERE q.question_type = 'written')::int AS written_count,
       COUNT(q.id) FILTER (WHERE q.difficulty = 'easy')::int AS easy_count,
       COUNT(q.id) FILTER (WHERE q.difficulty = 'medium')::int AS medium_count,
       COUNT(q.id) FILTER (WHERE q.difficulty = 'hard')::int AS hard_count
     FROM public.subjects s
     LEFT JOIN public.questions q
       ON q.subject_id = s.id AND q.user_id = s.user_id
     WHERE s.id = $1 AND s.user_id = $2
     GROUP BY s.id`,
    [subjectId, ownerId]
  );

  if (!row) return null;
  return {
    ...row,
    question_count: Number(row.question_count ?? 0),
    mcq_count: Number(row.mcq_count ?? 0),
    written_count: Number(row.written_count ?? 0),
    easy_count: Number(row.easy_count ?? 0),
    medium_count: Number(row.medium_count ?? 0),
    hard_count: Number(row.hard_count ?? 0),
  };
}

export async function getTopicsBySubject(): Promise<Record<string, string[]>> {
  await requireUser();
  const ownerId = await getQuestionBankOwnerId();
  const rows = await query<{ subject_id: string; topic: string }>(
    `SELECT subject_id, topic
     FROM public.questions
     WHERE user_id = $1 AND topic IS NOT NULL AND btrim(topic) <> ''
     GROUP BY subject_id, topic
     ORDER BY subject_id, lower(topic), topic`,
    [ownerId]
  );

  const topicsBySubject: Record<string, string[]> = {};
  for (const row of rows) {
    (topicsBySubject[row.subject_id] ??= []).push(row.topic);
  }
  return topicsBySubject;
}

export async function getTopicQuestionCountsBySubject(): Promise<
  Record<string, Record<string, number>>
> {
  await requireUser();
  const ownerId = await getQuestionBankOwnerId();
  const rows = await query<{ subject_id: string; topic: string; question_count: number }>(
    `SELECT subject_id, topic, COUNT(*)::int AS question_count
     FROM public.questions
     WHERE user_id = $1 AND topic IS NOT NULL AND btrim(topic) <> ''
     GROUP BY subject_id, topic`,
    [ownerId]
  );

  const countsBySubject: Record<string, Record<string, number>> = {};
  for (const row of rows) {
    (countsBySubject[row.subject_id] ??= {})[row.topic] = Number(row.question_count);
  }
  return countsBySubject;
}

export async function getTopicQuestionCount(subjectId: string, topic: string): Promise<number> {
  await requireUser();
  const ownerId = await getQuestionBankOwnerId();
  const row = await queryOne<{ question_count: number }>(
    `SELECT COUNT(*)::int AS question_count
     FROM public.questions
     WHERE user_id = $1 AND subject_id = $2 AND topic = $3`,
    [ownerId, subjectId, topic]
  );
  return Number(row?.question_count ?? 0);
}

export async function getTopicQuestions(subjectId: string, topic: string): Promise<Question[]> {
  await requireUser();
  const ownerId = await getQuestionBankOwnerId();
  return query<Question>(
    `SELECT *
     FROM public.questions
     WHERE user_id = $1 AND subject_id = $2 AND topic = $3
     ORDER BY created_at ASC, id ASC`,
    [ownerId, subjectId, topic]
  );
}

export async function getDashboardData(): Promise<{
  stats: DashboardStats;
  subjects: SubjectWithStats[];
  recentExams: Exam[];
}> {
  const { user } = await requireUser();

  const [subjects, examAgg, recentExamRows] = await Promise.all([
    getSubjectsWithStats(),
    queryOne<{ total_exams: string | number; avg_score: string | number | null }>(
      `SELECT
         COUNT(*)::int AS total_exams,
         COALESCE(ROUND(AVG(percentage)::numeric, 1), 0) AS avg_score
       FROM public.exams
       WHERE user_id = $1 AND status = 'completed'`,
      [user.id]
    ),
    query<Record<string, unknown>>(
      `SELECT *
       FROM public.exams
       WHERE user_id = $1 AND status = 'completed'
       ORDER BY completed_at DESC NULLS LAST, created_at DESC
       LIMIT 5`,
      [user.id]
    ),
  ]);

  const totalSubjects = subjects.length;
  const totalQuestions = subjects.reduce((acc, s) => acc + s.question_count, 0);
  const totalMcqQuestions = subjects.reduce((acc, s) => acc + s.mcq_count, 0);
  const totalWrittenQuestions = subjects.reduce((acc, s) => acc + s.written_count, 0);

  return {
    stats: {
      totalSubjects,
      totalQuestions,
      totalExamsTaken: Number(examAgg?.total_exams ?? 0),
      averageExamScore: Number(examAgg?.avg_score ?? 0),
      totalMcqQuestions,
      totalWrittenQuestions,
    },
    subjects,
    recentExams: recentExamRows.map(mapExamRow),
  };
}

export interface QuestionQueryFilters {
  subjectId?: string;
  topic?: string;
  search?: string;
  difficulty?: "all" | DifficultyLevel;
  questionType?: "all" | QuestionType;
  sort?: "newest" | "oldest" | "difficulty_asc" | "difficulty_desc";
  page?: number;
  pageSize?: number;
}

export async function getQuestionsPaginated(filters: QuestionQueryFilters): Promise<{
  questions: Question[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}> {
  await requireUser();
  const ownerId = await getQuestionBankOwnerId();
  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(50, Math.max(5, filters.pageSize ?? 15));
  const offset = (page - 1) * pageSize;

  const conditions: string[] = ["q.user_id = $1"];
  const params: unknown[] = [ownerId];

  if (filters.subjectId && filters.subjectId !== "all") {
    params.push(filters.subjectId);
    conditions.push(`q.subject_id = $${params.length}`);
  }
  if (filters.topic && filters.topic !== "all") {
    params.push(filters.topic);
    conditions.push(`q.topic = $${params.length}`);
  }
  if (filters.difficulty && filters.difficulty !== "all") {
    params.push(filters.difficulty);
    conditions.push(`q.difficulty = $${params.length}`);
  }
  if (filters.questionType && filters.questionType !== "all") {
    params.push(filters.questionType);
    conditions.push(`q.question_type = $${params.length}`);
  }
  if (filters.search && filters.search.trim().length > 0) {
    params.push(`%${filters.search.trim()}%`);
    const pIdx = params.length;
    conditions.push(
      `(q.question_text ILIKE $${pIdx} OR COALESCE(q.topic, '') ILIKE $${pIdx} OR COALESCE(q.explanation, '') ILIKE $${pIdx})`
    );
  }

  const whereClause = conditions.join(" AND ");

  let orderBy = "q.created_at DESC";
  switch (filters.sort) {
    case "oldest":
      orderBy = "q.created_at ASC";
      break;
    case "difficulty_asc":
      orderBy =
        "CASE q.difficulty WHEN 'easy' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END ASC, q.created_at DESC";
      break;
    case "difficulty_desc":
      orderBy =
        "CASE q.difficulty WHEN 'hard' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END ASC, q.created_at DESC";
      break;
    case "newest":
    default:
      orderBy = "q.created_at DESC";
      break;
  }

  const countRow = await queryOne<{ total: string | number }>(
    `SELECT COUNT(*)::int AS total FROM public.questions q WHERE ${whereClause}`,
    params
  );

  const totalCount = Number(countRow?.total ?? 0);
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  const dataParams = [...params, pageSize, offset];
  const rows = await query<
    Question & {
      subject_ref_id: string | null;
      subject_ref_name: string | null;
      subject_ref_color: string | null;
    }
  >(
    `SELECT
       q.*,
       s.id AS subject_ref_id,
       s.name AS subject_ref_name,
       s.color AS subject_ref_color
     FROM public.questions q
     LEFT JOIN public.subjects s ON s.id = q.subject_id
     WHERE ${whereClause}
     ORDER BY ${orderBy}
     LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
    dataParams
  );

  const questions: Question[] = rows.map((r) => ({
    id: r.id,
    user_id: r.user_id,
    subject_id: r.subject_id,
    question_text: r.question_text,
    question_type: r.question_type,
    option_a: r.option_a,
    option_b: r.option_b,
    option_c: r.option_c,
    option_d: r.option_d,
    correct_answer: r.correct_answer,
    explanation: r.explanation,
    difficulty: r.difficulty,
    topic: r.topic,
    normalized_question: r.normalized_question,
    created_at: r.created_at,
    updated_at: r.updated_at,
    subject: r.subject_ref_id
      ? {
          id: r.subject_ref_id,
          name: r.subject_ref_name ?? "",
          color: r.subject_ref_color ?? "#2563eb",
        }
      : null,
  }));

  return {
    questions,
    totalCount,
    page,
    pageSize,
    totalPages,
  };
}

export async function getQuestionById(questionId: string): Promise<Question | null> {
  await requireUser();
  const ownerId = await getQuestionBankOwnerId();
  const r = await queryOne<
    Question & {
      subject_ref_id: string | null;
      subject_ref_name: string | null;
      subject_ref_color: string | null;
    }
  >(
    `SELECT
       q.*,
       s.id AS subject_ref_id,
       s.name AS subject_ref_name,
       s.color AS subject_ref_color
     FROM public.questions q
     LEFT JOIN public.subjects s ON s.id = q.subject_id
     WHERE q.id = $1 AND q.user_id = $2
     LIMIT 1`,
    [questionId, ownerId]
  );

  if (!r) return null;

  return {
    id: r.id,
    user_id: r.user_id,
    subject_id: r.subject_id,
    question_text: r.question_text,
    question_type: r.question_type,
    option_a: r.option_a,
    option_b: r.option_b,
    option_c: r.option_c,
    option_d: r.option_d,
    correct_answer: r.correct_answer,
    explanation: r.explanation,
    difficulty: r.difficulty,
    topic: r.topic,
    normalized_question: r.normalized_question,
    created_at: r.created_at,
    updated_at: r.updated_at,
    subject: r.subject_ref_id
      ? {
          id: r.subject_ref_id,
          name: r.subject_ref_name ?? "",
          color: r.subject_ref_color ?? "#2563eb",
        }
      : null,
  };
}

export async function getExamsHistory(): Promise<Exam[]> {
  const { user } = await requireUser();
  const rows = await query<Record<string, unknown>>(
    `SELECT *
     FROM public.exams
     WHERE user_id = $1
     ORDER BY created_at DESC
     LIMIT 100`,
    [user.id]
  );

  return rows.map(mapExamRow);
}

export async function getExamWithDetails(examId: string): Promise<ExamWithDetails | null> {
  const { user } = await requireUser();

  const examRow = await queryOne<Record<string, unknown>>(
    `SELECT * FROM public.exams WHERE id = $1 AND user_id = $2 LIMIT 1`,
    [examId, user.id]
  );
  if (!examRow) return null;

  const [eqRows, ansRows] = await Promise.all([
    query<ExamQuestion>(
      `SELECT *
       FROM public.exam_questions
       WHERE exam_id = $1 AND user_id = $2
       ORDER BY question_order ASC`,
      [examId, user.id]
    ),
    query<ExamAnswer>(
      `SELECT *
       FROM public.exam_answers
       WHERE exam_id = $1 AND user_id = $2`,
      [examId, user.id]
    ),
  ]);

  const answerMap = new Map<string, ExamAnswer>();
  for (const ans of ansRows) {
    answerMap.set(ans.exam_question_id, {
      ...ans,
      awarded_marks: Number(ans.awarded_marks ?? 0),
    });
  }

  const questions: ExamQuestionWithAnswer[] = eqRows.map((q) => ({
    ...q,
    marks: Number(q.marks ?? 1),
    answer: answerMap.get(q.id) ?? null,
  }));

  return {
    exam: mapExamRow(examRow),
    questions,
  };
}
