export type QuestionType = "mcq" | "written";
export type DifficultyLevel = "easy" | "medium" | "hard";
export type McqOptionKey = "A" | "B" | "C" | "D";
export type ExamMode = "exam" | "practice";
export type ExamSelectionMode = "random" | "sequential";
export type ExamStatus = "in_progress" | "completed" | "abandoned";
export type AnswerReviewStatus =
  | "auto"
  | "pending_review"
  | "reviewed_correct"
  | "reviewed_partial"
  | "reviewed_incorrect";

export interface Profile {
  id: string;
  email: string | null;
  full_name: string | null;
  preferred_language: "en" | "bn";
  default_exam_duration: number;
  subjects_seeded: boolean;
  created_at: string;
  updated_at: string;
}

export interface Subject {
  id: string;
  user_id: string;
  name: string;
  slug: string;
  description: string | null;
  color: string;
  icon: string;
  sort_order: number;
  is_default: boolean;
  created_at: string;
  updated_at: string;
}

export interface SubjectWithStats extends Subject {
  question_count: number;
  mcq_count: number;
  written_count: number;
  easy_count: number;
  medium_count: number;
  hard_count: number;
}

export interface Question {
  id: string;
  user_id: string;
  subject_id: string;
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
  normalized_question?: string;
  created_at: string;
  updated_at: string;
  subject?: {
    id: string;
    name: string;
    color: string;
  } | null;
}

export interface Exam {
  id: string;
  user_id: string;
  subject_id: string | null;
  subject_name: string;
  title: string;
  mode: ExamMode;
  difficulty_filter: "all" | DifficultyLevel;
  selection_mode: ExamSelectionMode;
  duration_minutes: number;
  total_questions: number;
  mcq_count: number;
  written_count: number;
  correct_count: number;
  incorrect_count: number;
  unanswered_count: number;
  total_marks: number;
  obtained_marks: number;
  percentage: number;
  time_taken_seconds: number;
  status: ExamStatus;
  started_at: string;
  completed_at: string | null;
  created_at: string;
}

export interface ExamQuestion {
  id: string;
  exam_id: string;
  user_id: string;
  question_id: string | null;
  question_order: number;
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
  marks: number;
  created_at: string;
}

export interface ExamAnswer {
  id: string;
  exam_id: string;
  exam_question_id: string;
  user_id: string;
  selected_answer: string | null;
  is_correct: boolean | null;
  review_status: AnswerReviewStatus;
  awarded_marks: number;
  answered_at: string;
}

export interface ExamQuestionWithAnswer extends ExamQuestion {
  answer: ExamAnswer | null;
}

export interface ExamWithDetails {
  exam: Exam;
  questions: ExamQuestionWithAnswer[];
}

export interface DashboardStats {
  totalSubjects: number;
  totalQuestions: number;
  totalExamsTaken: number;
  averageExamScore: number;
  totalMcqQuestions: number;
  totalWrittenQuestions: number;
}
