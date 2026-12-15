import Papa from "papaparse";
import type { DifficultyLevel, Question, QuestionType, Subject } from "@/types/database";

export interface ExportableQuestionRow {
  subject_name: string;
  question_bank: string;
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_answer: string;
  explanation: string;
  difficulty: DifficultyLevel;
  topic: string;
}

export interface BackupPayload {
  version: 1;
  exported_at: string;
  app: "My Question Bank";
  subjects: Array<{
    name: string;
    description: string | null;
    color: string;
    icon: string;
    sort_order: number;
  }>;
  questions: ExportableQuestionRow[];
}

export function mapQuestionsForExport(
  questions: Question[],
  subjectMap: Map<string, Subject>
): ExportableQuestionRow[] {
  return questions.map((q) => ({
    subject_name: q.subject?.name ?? subjectMap.get(q.subject_id)?.name ?? "Unknown Subject",
    question_bank: q.question_bank ?? "",
    question_text: q.question_text,
    option_a: q.option_a ?? "",
    option_b: q.option_b ?? "",
    option_c: q.option_c ?? "",
    option_d: q.option_d ?? "",
    correct_answer: q.correct_answer,
    explanation: q.explanation ?? "",
    difficulty: q.difficulty,
    topic: q.topic ?? "",
  }));
}

export function serializeQuestionsToCsv(rows: ExportableQuestionRow[]): string {
  const csv = Papa.unparse(
    rows.map(
      ({
        question_bank,
        question_text,
        option_a,
        option_b,
        option_c,
        option_d,
        correct_answer,
        explanation,
        difficulty,
        topic,
      }) => ({
        question_bank,
        question_text,
        option_a,
        option_b,
        option_c,
        option_d,
        correct_answer,
        explanation,
        level: difficulty,
        topic,
      })
    ),
    {
      columns: [
        "question_bank",
        "question_text",
        "option_a",
        "option_b",
        "option_c",
        "option_d",
        "correct_answer",
        "explanation",
        "level",
        "topic",
      ],
    }
  );
  // Prepend UTF-8 BOM so Excel renders Bengali Unicode characters cleanly
  return `\uFEFF${csv}`;
}

export interface ParsedImportQuestion {
  subject_name?: string;
  question_bank: string | null;
  question_text: string;
  question_type: QuestionType;
  option_a: string | null;
  option_b: string | null;
  option_c: string | null;
  option_d: string | null;
  correct_answer: string;
  explanation: string | null;
  difficulty: DifficultyLevel;
  topic: string | null;
}

export interface ImportParseResult {
  valid: ParsedImportQuestion[];
  errors: string[];
  subjects?: BackupPayload["subjects"];
}

function normalizeDifficulty(raw: unknown): DifficultyLevel {
  const s = String(raw ?? "medium").trim().toLowerCase();
  if (s === "easy" || s === "medium" || s === "hard") return s;
  return "medium";
}

function validateRow(raw: Record<string, unknown>, rowIndex: number): {
  item?: ParsedImportQuestion;
  error?: string;
} {
  const questionText = String(raw.question_text ?? raw.question ?? "").trim();
  if (!questionText) {
    return { error: `Row ${rowIndex}: Missing question_text` };
  }

  const difficulty = normalizeDifficulty(raw.level ?? raw.difficulty);
  const optionA = raw.option_a != null ? String(raw.option_a).trim() : "";
  const optionB = raw.option_b != null ? String(raw.option_b).trim() : "";
  const optionC = raw.option_c != null ? String(raw.option_c).trim() : "";
  const optionD = raw.option_d != null ? String(raw.option_d).trim() : "";
  let correctAnswer = String(raw.correct_answer ?? raw.answer ?? "").trim();

  if (!optionA || !optionB || !optionC || !optionD) {
    return { error: `Row ${rowIndex}: Requires option_a, option_b, option_c, and option_d` };
  }
  correctAnswer = correctAnswer.toUpperCase();
  if (!["A", "B", "C", "D"].includes(correctAnswer)) {
    return {
      error: `Row ${rowIndex}: correct_answer must be A, B, C, or D (got "${correctAnswer}")`,
    };
  }

  const questionBank = raw.question_bank ?? raw.bank_name;
  const subjectName = raw.subject_name ?? raw.subject;
  const explanation = raw.explanation != null ? String(raw.explanation).trim() : "";
  const topic = raw.topic != null ? String(raw.topic).trim() : "";

  return {
    item: {
      subject_name: subjectName ? String(subjectName).trim() : undefined,
      question_bank: questionBank ? String(questionBank).trim() || null : null,
      question_text: questionText,
      question_type: "mcq",
      option_a: optionA,
      option_b: optionB,
      option_c: optionC,
      option_d: optionD,
      correct_answer: correctAnswer,
      explanation: explanation || null,
      difficulty,
      topic: topic || null,
    },
  };
}

export function parseQuestionsFromCsv(csvContent: string): ImportParseResult {
  const cleaned = csvContent.replace(/^\uFEFF/, "");
  const parsed = Papa.parse<Record<string, unknown>>(cleaned, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (h) => h.trim().toLowerCase().replace(/\s+/g, "_"),
  });

  const valid: ParsedImportQuestion[] = [];
  const errors: string[] = [];

  for (const err of parsed.errors) {
    errors.push(`CSV parse error (row ${(err.row ?? 0) + 1}): ${err.message}`);
  }

  parsed.data.forEach((row, idx) => {
    const res = validateRow(row, idx + 2);
    if (res.item) valid.push(res.item);
    if (res.error) errors.push(res.error);
  });

  return { valid, errors };
}

export function parseQuestionsFromJson(jsonContent: string): ImportParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(jsonContent);
  } catch {
    return { valid: [], errors: ["Invalid JSON file format."] };
  }

  let rows: unknown[] = [];
  let subjects: BackupPayload["subjects"] | undefined;

  if (Array.isArray(raw)) {
    rows = raw;
  } else if (raw && typeof raw === "object") {
    const obj = raw as Record<string, unknown>;
    if (Array.isArray(obj.questions)) {
      rows = obj.questions;
    } else {
      return { valid: [], errors: ["JSON object must contain a 'questions' array."] };
    }
    if (Array.isArray(obj.subjects)) {
      subjects = obj.subjects
        .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === "object"))
        .map((s, idx) => ({
          name: String(s.name ?? "").trim(),
          description: s.description ? String(s.description) : null,
          color: typeof s.color === "string" && /^#[0-9a-fA-F]{6}$/.test(s.color) ? s.color : "#2563eb",
          icon: typeof s.icon === "string" && s.icon.trim() ? s.icon.trim() : "BookOpen",
          sort_order: typeof s.sort_order === "number" ? s.sort_order : idx + 1,
        }))
        .filter((s) => s.name.length > 0);
    }
  } else {
    return { valid: [], errors: ["JSON root must be an array or backup object."] };
  }

  const valid: ParsedImportQuestion[] = [];
  const errors: string[] = [];

  rows.forEach((item, idx) => {
    if (!item || typeof item !== "object") {
      errors.push(`Item ${idx + 1}: Expected a question object`);
      return;
    }
    const res = validateRow(item as Record<string, unknown>, idx + 1);
    if (res.item) valid.push(res.item);
    if (res.error) errors.push(res.error);
  });

  return { valid, errors, subjects };
}
