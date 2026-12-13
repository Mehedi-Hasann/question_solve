import type {
  AnswerReviewStatus,
  DifficultyLevel,
  ExamQuestion,
  ExamSelectionMode,
  Question,
  QuestionType,
} from "@/types/database";

export function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function selectExamQuestions(
  pool: Question[],
  options: {
    topicFilter?: string;
    topicFilters?: string[];
    difficultyFilter: "all" | DifficultyLevel;
    questionTypeFilter?: "all" | "mcq" | "written";
    selectionMode: ExamSelectionMode;
    count: number;
    includeAll: boolean;
  }
): Question[] {
  let filtered = pool;

  if (options.topicFilters?.length) {
    const selectedTopics = new Set(options.topicFilters);
    filtered = filtered.filter((q) => q.topic !== null && selectedTopics.has(q.topic));
  } else if (options.topicFilter) {
    filtered = filtered.filter((q) => q.topic === options.topicFilter);
  }

  if (options.difficultyFilter !== "all") {
    filtered = filtered.filter((q) => q.difficulty === options.difficultyFilter);
  }

  if (options.questionTypeFilter && options.questionTypeFilter !== "all") {
    filtered = filtered.filter((q) => q.question_type === options.questionTypeFilter);
  }

  if (options.includeAll || options.count >= filtered.length) {
    return orderExamQuestions(filtered, options.selectionMode);
  }

  const groups = new Map<string | null, Question[]>();
  for (const question of filtered) {
    const group = groups.get(question.topic) ?? [];
    group.push(question);
    groups.set(question.topic, group);
  }

  const topicGroups = [...groups.entries()].map(([topic, questions]) => ({
    topic,
    questions,
    minimum: topic === null ? 0 : 1,
  }));
  const minimumTotal = topicGroups.reduce((total, group) => total + group.minimum, 0);
  const requestedCount = Math.max(0, Math.floor(options.count));
  if (requestedCount < minimumTotal) return [];

  const quotas = topicGroups.map((group) => group.minimum);
  let remaining = Math.min(requestedCount, filtered.length) - minimumTotal;
  while (remaining > 0) {
    const activeGroups = shuffleArray(
      topicGroups
        .map((group, index) => index)
        .filter((index) => quotas[index] < topicGroups[index].questions.length)
    );
    if (activeGroups.length === 0) break;

    const evenShare = Math.floor(remaining / activeGroups.length);
    const extraQuestions = remaining % activeGroups.length;
    let allocated = 0;

    activeGroups.forEach((index, position) => {
      const capacity = topicGroups[index].questions.length - quotas[index];
      const share = evenShare + (position < extraQuestions ? 1 : 0);
      const allocation = Math.min(capacity, share);
      quotas[index] += allocation;
      allocated += allocation;
    });

    if (allocated === 0) break;
    remaining -= allocated;
  }

  const selected = topicGroups.flatMap((group, index) =>
    shuffleArray(group.questions).slice(0, quotas[index])
  );
  return orderExamQuestions(selected, options.selectionMode);
}

function orderExamQuestions(
  questions: Question[],
  selectionMode: ExamSelectionMode
): Question[] {
  return selectionMode === "random"
    ? shuffleArray(questions)
    : [...questions].sort(
        (a, b) =>
          new Date(a.created_at).getTime() - new Date(b.created_at).getTime() ||
          a.id.localeCompare(b.id)
      );
}

export interface RemainingExamQuestion {
  question_type: QuestionType;
  marks: number | string;
  selected_answer: string | null;
  is_correct: boolean | null;
  review_status: AnswerReviewStatus | null;
  awarded_marks: number | string | null;
}

export function summarizeRemainingExamQuestions(questions: RemainingExamQuestion[]) {
  let mcqCount = 0;
  let writtenCount = 0;
  let correctCount = 0;
  let incorrectCount = 0;
  let unansweredCount = 0;
  let mcqMarks = 0;
  let reviewedWrittenMarks = 0;
  let obtainedMarks = 0;

  for (const question of questions) {
    const marks = Number(question.marks) || 1;
    const answered = Boolean(question.selected_answer?.trim());

    if (!answered) unansweredCount += 1;

    if (question.question_type === "mcq") {
      mcqCount += 1;
      mcqMarks += marks;
      if (answered && question.is_correct === true) {
        correctCount += 1;
        obtainedMarks += marks;
      } else if (answered && question.is_correct === false) {
        incorrectCount += 1;
      }
    } else {
      writtenCount += 1;
      if (
        ["reviewed_correct", "reviewed_partial", "reviewed_incorrect"].includes(
          question.review_status ?? ""
        )
      ) {
        reviewedWrittenMarks += marks;
        obtainedMarks += Number(question.awarded_marks ?? 0);
      }
    }
  }

  const totalMarks =
    mcqMarks > 0
      ? mcqMarks + reviewedWrittenMarks
      : reviewedWrittenMarks > 0
        ? reviewedWrittenMarks
        : questions.length;

  return {
    total_questions: questions.length,
    mcq_count: mcqCount,
    written_count: writtenCount,
    correct_count: correctCount,
    incorrect_count: incorrectCount,
    unanswered_count: unansweredCount,
    total_marks: Number(totalMarks.toFixed(2)),
    obtained_marks: Number(obtainedMarks.toFixed(2)),
    percentage: totalMarks > 0 ? Number(((obtainedMarks / totalMarks) * 100).toFixed(2)) : 0,
  };
}

export interface GradedAnswerRecord {
  exam_question_id: string;
  selected_answer: string | null;
  is_correct: boolean | null;
  review_status: AnswerReviewStatus;
  awarded_marks: number;
}

export interface ExamEvaluationSummary {
  total_questions: number;
  mcq_count: number;
  written_count: number;
  correct_count: number;
  incorrect_count: number;
  unanswered_count: number;
  total_marks: number;
  obtained_marks: number;
  percentage: number;
  gradedAnswers: GradedAnswerRecord[];
}

export function evaluateExamSubmission(
  examQuestions: Pick<ExamQuestion, "id" | "question_type" | "correct_answer" | "marks">[],
  userAnswers: Record<string, string | null | undefined>
): ExamEvaluationSummary {
  let mcqCount = 0;
  let writtenCount = 0;
  let correctCount = 0;
  let incorrectCount = 0;
  let unansweredCount = 0;
  let totalMcqMarks = 0;
  let obtainedMarks = 0;

  const gradedAnswers: GradedAnswerRecord[] = examQuestions.map((q) => {
    const raw = userAnswers[q.id];
    const cleaned = typeof raw === "string" ? raw.trim() : "";
    const marks = Number(q.marks) || 1;

    if (q.question_type === "mcq") {
      mcqCount += 1;
      totalMcqMarks += marks;

      if (!cleaned) {
        unansweredCount += 1;
        return {
          exam_question_id: q.id,
          selected_answer: null,
          is_correct: false,
          review_status: "auto",
          awarded_marks: 0,
        };
      }

      const isCorrect = cleaned.toUpperCase() === q.correct_answer.trim().toUpperCase();
      if (isCorrect) {
        correctCount += 1;
        obtainedMarks += marks;
      } else {
        incorrectCount += 1;
      }

      return {
        exam_question_id: q.id,
        selected_answer: cleaned.toUpperCase(),
        is_correct: isCorrect,
        review_status: "auto",
        awarded_marks: isCorrect ? marks : 0,
      };
    } else {
      writtenCount += 1;
      if (!cleaned) {
        unansweredCount += 1;
      }
      return {
        exam_question_id: q.id,
        selected_answer: cleaned || null,
        is_correct: null,
        review_status: "pending_review",
        awarded_marks: 0,
      };
    }
  });

  // For percentage & auto-scored total marks: if there are MCQs only, total_marks = totalMcqMarks;
  // if there are written questions too, track total_marks across MCQs (and updated as written answers are reviewed).
  const autoDenominator = totalMcqMarks > 0 ? totalMcqMarks : examQuestions.length;
  const percentage =
    autoDenominator > 0 ? Number(((obtainedMarks / autoDenominator) * 100).toFixed(2)) : 0;

  return {
    total_questions: examQuestions.length,
    mcq_count: mcqCount,
    written_count: writtenCount,
    correct_count: correctCount,
    incorrect_count: incorrectCount,
    unanswered_count: unansweredCount,
    total_marks: Number(autoDenominator.toFixed(2)),
    obtained_marks: Number(obtainedMarks.toFixed(2)),
    percentage,
    gradedAnswers,
  };
}
