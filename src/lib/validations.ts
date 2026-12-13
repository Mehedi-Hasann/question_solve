import { z } from "zod";

export const subjectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Subject name is required")
    .max(150, "Subject name must be 150 characters or less"),
  description: z.string().trim().max(500).optional().nullable(),
  color: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, "Select a valid hex color")
    .default("#2563eb"),
  icon: z.string().trim().min(1).max(40).default("BookOpen"),
});

export const questionSchema = z
  .object({
    subject_id: z.string().uuid("Please select a valid subject"),
    question_text: z.string().trim().min(1, "Question text is required"),
    question_type: z.enum(["mcq", "written"]),
    option_a: z.string().trim().optional().nullable(),
    option_b: z.string().trim().optional().nullable(),
    option_c: z.string().trim().optional().nullable(),
    option_d: z.string().trim().optional().nullable(),
    correct_answer: z.string().trim().min(1, "Correct answer is required"),
    explanation: z.string().trim().optional().nullable(),
    difficulty: z.enum(["easy", "medium", "hard"]).default("medium"),
    topic: z.string().trim().max(150).optional().nullable(),
  })
  .superRefine((data, ctx) => {
    if (data.question_type === "mcq") {
      if (!data.option_a?.trim()) {
        ctx.addIssue({ code: "custom", path: ["option_a"], message: "Option A is required for MCQ" });
      }
      if (!data.option_b?.trim()) {
        ctx.addIssue({ code: "custom", path: ["option_b"], message: "Option B is required for MCQ" });
      }
      if (!data.option_c?.trim()) {
        ctx.addIssue({ code: "custom", path: ["option_c"], message: "Option C is required for MCQ" });
      }
      if (!data.option_d?.trim()) {
        ctx.addIssue({ code: "custom", path: ["option_d"], message: "Option D is required for MCQ" });
      }
      if (!["A", "B", "C", "D"].includes(data.correct_answer.toUpperCase())) {
        ctx.addIssue({
          code: "custom",
          path: ["correct_answer"],
          message: "Correct answer must be A, B, C, or D for MCQ",
        });
      }
    }
  });

export const startExamSchema = z.object({
  subject_id: z.string().uuid("Select a valid subject"),
  topic: z.string().trim().max(150).optional().nullable(),
  topics: z.array(z.string().trim().min(1).max(150)).min(1).optional(),
  title: z.string().trim().max(200).optional(),
  question_count: z.coerce.number().int().min(1).max(10000).default(20),
  include_all: z.boolean().default(false),
  duration_minutes: z.coerce.number().int().min(1).max(300).default(20),
  difficulty_filter: z.enum(["all", "easy", "medium", "hard"]).default("all"),
  selection_mode: z.enum(["random", "sequential"]).default("random"),
  question_type_filter: z.enum(["all", "mcq", "written"]).default("all"),
});

export const updateProfileSchema = z.object({
  full_name: z.string().trim().min(1, "Name is required").max(120),
  preferred_language: z.enum(["en", "bn"]).default("en"),
  default_exam_duration: z.coerce.number().int().min(1).max(300).default(20),
});

export const authCredentialsSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, "Username must be at least 3 characters.")
    .max(32, "Username must be 32 characters or less.")
    .regex(/^[a-zA-Z0-9._-]+$/, "Use only letters, numbers, dot, underscore, or hyphen."),
  password: z.string().min(6, "Password must be at least 6 characters.").max(128),
});

export type SubjectInput = z.infer<typeof subjectSchema>;
export type QuestionInput = z.infer<typeof questionSchema>;
export type StartExamInput = z.infer<typeof startExamSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
