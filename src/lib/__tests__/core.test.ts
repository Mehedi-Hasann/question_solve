import { describe, expect, it } from "vitest";
import {
  evaluateExamSubmission,
  selectExamQuestions,
  summarizeRemainingExamQuestions,
} from "@/lib/exam-engine";
import {
  parseQuestionsFromCsv,
  parseQuestionsFromJson,
  serializeQuestionsToCsv,
} from "@/lib/import-export";
import { parseMathSegments } from "@/lib/math-parser";
import {
  authCredentialsSchema,
  questionSchema,
  startExamSchema,
  subjectSchema,
} from "@/lib/validations";
import { hashPassword, verifyPassword } from "@/lib/password";
import type { Question } from "@/types/database";

describe("parseMathSegments", () => {
  it("parses Bengali prose with inline and display LaTeX math", () => {
    const input = "যদি $x^2 + y^2 = r^2$ হয়, তবে $$A = \\pi r^2$$ নির্ণয় কর।";
    const segs = parseMathSegments(input);
    expect(segs).toEqual([
      { type: "text", content: "যদি " },
      { type: "inline-math", content: "x^2 + y^2 = r^2" },
      { type: "text", content: " হয়, তবে " },
      { type: "display-math", content: "A = \\pi r^2" },
      { type: "text", content: " নির্ণয় কর।" },
    ]);
  });

  it("does not misclassify plain currency amounts as math", () => {
    const segs = parseMathSegments("Price is $100 and $200 total.");
    expect(segs.some((s) => s.type === "inline-math")).toBe(false);
  });
});

describe("validations", () => {
  it("validates usernames and password length for account creation", () => {
    expect(authCredentialsSchema.safeParse({ username: "student_1", password: "pass123" }).success)
      .toBe(true);
    expect(authCredentialsSchema.safeParse({ username: "bad name", password: "pass123" }).success)
      .toBe(false);
  });

  it("validates MCQ question with all 4 options and valid answer", () => {
    const res = questionSchema.safeParse({
      subject_id: "11111111-1111-4111-8111-111111111111",
      question_text: "বাংলাদেশের রাজধানী কোনটি?",
      question_type: "mcq",
      option_a: "ঢাকা",
      option_b: "চট্টগ্রাম",
      option_c: "রাজশাহী",
      option_d: "খুলনা",
      correct_answer: "A",
      difficulty: "easy",
    });
    expect(res.success).toBe(true);
  });

  it("rejects MCQ missing an option", () => {
    const res = questionSchema.safeParse({
      subject_id: "11111111-1111-4111-8111-111111111111",
      question_text: "Sample question?",
      question_type: "mcq",
      option_a: "One",
      option_b: "Two",
      option_c: "",
      option_d: "Four",
      correct_answer: "A",
      difficulty: "medium",
    });
    expect(res.success).toBe(false);
  });

  it("rejects written question submissions", () => {
    const res = questionSchema.safeParse({
      subject_id: "11111111-1111-4111-8111-111111111111",
      question_text: "Sample question?",
      question_type: "written",
      correct_answer: "Model answer",
      difficulty: "medium",
    });

    expect(res.success).toBe(false);
  });

  it("validates subject names in Bengali", () => {
    const res = subjectSchema.safeParse({
      name: "বাংলা ভাষা ও সাহিত্য",
      color: "#059669",
      icon: "BookOpen",
    });
    expect(res.success).toBe(true);
  });

  it("accepts a topic when configuring an exam", () => {
    const res = startExamSchema.safeParse({
      subject_id: "11111111-1111-4111-8111-111111111111",
      topic: "বাংলা সাহিত্য",
    });
    expect(res.success).toBe(true);
  });

  it("accepts multiple topics when configuring an exam", () => {
    const res = startExamSchema.safeParse({
      subject_id: "11111111-1111-4111-8111-111111111111",
      topics: ["বাংলা সাহিত্য", "বাংলা ব্যাকরণ"],
    });
    expect(res.success).toBe(true);
  });
});

describe("password hashing", () => {
  it("verifies the correct password and rejects a different one", async () => {
    const storedHash = await hashPassword("test-password");
    await expect(verifyPassword("test-password", storedHash)).resolves.toBe(true);
    await expect(verifyPassword("different-password", storedHash)).resolves.toBe(false);
  });
});

describe("exam-engine", () => {
  const samplePool: Question[] = [
    {
      id: "q1",
      user_id: "u1",
      subject_id: "s1",
      question_order: 1,
      question_text: "Q1",
      question_type: "mcq",
      question_bank: null,
      option_a: "1",
      option_b: "2",
      option_c: "3",
      option_d: "4",
      correct_answer: "A",
      explanation: null,
      difficulty: "easy",
      topic: null,
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    },
    {
      id: "q2",
      user_id: "u1",
      subject_id: "s1",
      question_order: 2,
      question_text: "Q2",
      question_type: "mcq",
      question_bank: null,
      option_a: "1",
      option_b: "2",
      option_c: "3",
      option_d: "4",
      correct_answer: "B",
      explanation: null,
      difficulty: "hard",
      topic: null,
      created_at: "2026-01-02T00:00:00Z",
      updated_at: "2026-01-02T00:00:00Z",
    },
    {
      id: "q3",
      user_id: "u1",
      subject_id: "s1",
      question_order: 3,
      question_text: "Q3 Written",
      question_type: "written",
      question_bank: null,
      option_a: null,
      option_b: null,
      option_c: null,
      option_d: null,
      correct_answer: "Model answer",
      explanation: null,
      difficulty: "medium",
      topic: null,
      created_at: "2026-01-03T00:00:00Z",
      updated_at: "2026-01-03T00:00:00Z",
    },
  ];

  it("filters by difficulty and selects sequentially", () => {
    const selected = selectExamQuestions(samplePool, {
      difficultyFilter: "hard",
      selectionMode: "sequential",
      count: 10,
      includeAll: false,
    });
    expect(selected.map((q) => q.id)).toEqual(["q2"]);
  });

  it("keeps all included questions in upload order even when random order is selected", () => {
    const selected = selectExamQuestions([samplePool[1], samplePool[0]], {
      difficultyFilter: "all",
      selectionMode: "random",
      count: 2,
      includeAll: true,
    });

    expect(selected.map((question) => question.id)).toEqual(["q1", "q2"]);
  });

  it("orders sequential questions by upload order regardless of creation timestamps", () => {
    const sameTimePool = [
      { ...samplePool[1], created_at: "2026-01-01T00:00:00Z" },
      { ...samplePool[0], created_at: "2026-01-01T00:00:00Z" },
    ];
    const selected = selectExamQuestions(sameTimePool, {
      difficultyFilter: "all",
      selectionMode: "sequential",
      count: 10,
      includeAll: true,
    });

    expect(selected.map((q) => q.id)).toEqual(["q1", "q2"]);
  });

  it("limits an exam to the selected topic", () => {
    const topicPool = samplePool.map((q) =>
      q.id === "q1"
        ? { ...q, topic: "সাহিত্য" }
        : q.id === "q2"
          ? { ...q, topic: "ইতিহাস" }
          : q
    );
    const selected = selectExamQuestions(topicPool, {
      topicFilter: "সাহিত্য",
      difficultyFilter: "all",
      selectionMode: "sequential",
      count: 10,
      includeAll: true,
    });
    expect(selected.map((q) => q.id)).toEqual(["q1"]);
  });

  it("includes every question from multiple selected topics in sequence", () => {
    const topicPool = samplePool.map((q) =>
      q.id === "q1"
        ? { ...q, topic: "সাহিত্য" }
        : q.id === "q2"
          ? { ...q, topic: "ইতিহাস" }
          : { ...q, topic: "সাহিত্য" }
    );
    const selected = selectExamQuestions(topicPool, {
      topicFilters: ["সাহিত্য", "ইতিহাস"],
      difficultyFilter: "all",
      selectionMode: "sequential",
      count: 1,
      includeAll: true,
    });

    expect(selected.map((q) => q.id)).toEqual(["q1", "q2", "q3"]);
  });

  it("randomly samples equal counts while keeping every selected topic represented", () => {
    const topicPool = [
      ...Array.from({ length: 8 }, (_, index) => ({
        ...samplePool[0],
        id: `topic-a-${index}`,
        topic: "Topic A",
        created_at: `2026-01-${String(index + 1).padStart(2, "0")}T00:00:00Z`,
      })),
      ...Array.from({ length: 4 }, (_, index) => ({
        ...samplePool[1],
        id: `topic-b-${index}`,
        topic: "Topic B",
        created_at: `2026-02-${String(index + 1).padStart(2, "0")}T00:00:00Z`,
      })),
    ];

    const selected = selectExamQuestions(topicPool, {
      topicFilters: ["Topic A", "Topic B"],
      difficultyFilter: "all",
      selectionMode: "sequential",
      count: 6,
      includeAll: false,
    });

    expect(selected).toHaveLength(6);
    expect(selected.filter((question) => question.topic === "Topic A")).toHaveLength(3);
    expect(selected.filter((question) => question.topic === "Topic B")).toHaveLength(3);
    expect(new Set(selected.map((question) => question.id)).size).toBe(6);
  });

  it("redistributes a topic's unused share when it has too few questions", () => {
    const topicPool = [
      ...Array.from({ length: 2 }, (_, index) => ({
        ...samplePool[0],
        id: `small-topic-${index}`,
        topic: "Small Topic",
      })),
      ...Array.from({ length: 8 }, (_, index) => ({
        ...samplePool[1],
        id: `large-topic-${index}`,
        topic: "Large Topic",
      })),
    ];

    const selected = selectExamQuestions(topicPool, {
      topicFilters: ["Small Topic", "Large Topic"],
      difficultyFilter: "all",
      selectionMode: "random",
      count: 6,
      includeAll: false,
    });

    expect(selected).toHaveLength(6);
    expect(selected.filter((question) => question.topic === "Small Topic")).toHaveLength(2);
    expect(selected.filter((question) => question.topic === "Large Topic")).toHaveLength(4);
  });

  it("does not create a partial exam when the count cannot cover every topic", () => {
    const selected = selectExamQuestions(
      samplePool.map((question, index) => ({
        ...question,
        topic: index === 0 ? "Topic A" : "Topic B",
      })),
      {
        topicFilters: ["Topic A", "Topic B"],
        difficultyFilter: "all",
        selectionMode: "random",
        count: 1,
        includeAll: false,
      }
    );

    expect(selected).toEqual([]);
  });

  it("recalculates exam results after topic questions are removed", () => {
    const summary = summarizeRemainingExamQuestions([
      {
        question_type: "mcq",
        marks: 1,
        selected_answer: "A",
        is_correct: true,
        review_status: "auto",
        awarded_marks: 1,
      },
      {
        question_type: "mcq",
        marks: 1,
        selected_answer: "D",
        is_correct: false,
        review_status: "auto",
        awarded_marks: 0,
      },
      {
        question_type: "written",
        marks: 2,
        selected_answer: "Answer",
        is_correct: null,
        review_status: "reviewed_partial",
        awarded_marks: 1,
      },
      {
        question_type: "written",
        marks: 1,
        selected_answer: null,
        is_correct: null,
        review_status: "pending_review",
        awarded_marks: 0,
      },
    ]);

    expect(summary).toEqual({
      total_questions: 4,
      mcq_count: 2,
      written_count: 2,
      correct_count: 1,
      incorrect_count: 1,
      unanswered_count: 1,
      total_marks: 4,
      obtained_marks: 2,
      percentage: 50,
    });
  });

  it("grades MCQ answers and flags written answers as pending_review", () => {
    const summary = evaluateExamSubmission(
      [
        { id: "eq1", question_type: "mcq", correct_answer: "A", marks: 1 },
        { id: "eq2", question_type: "mcq", correct_answer: "B", marks: 1 },
        { id: "eq3", question_type: "mcq", correct_answer: "C", marks: 1 },
        { id: "eq4", question_type: "written", correct_answer: "Essay", marks: 1 },
      ],
      {
        eq1: "a",
        eq2: "D",
        eq3: null,
        eq4: "My written response",
      }
    );

    expect(summary.correct_count).toBe(1);
    expect(summary.incorrect_count).toBe(1);
    expect(summary.unanswered_count).toBe(1);
    expect(summary.total_marks).toBe(3);
    expect(summary.obtained_marks).toBe(1);
    expect(summary.percentage).toBe(33.33);
    expect(summary.gradedAnswers[3].review_status).toBe("pending_review");
    expect(summary.gradedAnswers[3].is_correct).toBeNull();
  });
});

describe("import-export", () => {
  it("parses all 784 questions from a large CSV file", () => {
    const header =
      "question_bank,question_text,option_a,option_b,option_c,option_d,correct_answer,level,topic";
    const rows = Array.from(
      { length: 784 },
      (_, index) =>
        `বাংলা প্রিলি,প্রশ্ন ${index + 1}?,ক,খ,গ,ঘ,A,medium,বাংলা`
    );

    const parsed = parseQuestionsFromCsv([header, ...rows].join("\n"));

    expect(parsed.errors).toEqual([]);
    expect(parsed.valid).toHaveLength(784);
  });

  it("round-trips Bengali and English questions via CSV", () => {
    const csv = serializeQuestionsToCsv([
      {
        subject_name: "বাংলা ভাষা ও সাহিত্য",
        question_bank: "BCS বাংলা",
        question_text: "‘অগ্নিবীণা’ কাব্যগ্রন্থের রচয়িতা কে?",
        option_a: "কাজী নজরুল ইসলাম",
        option_b: "রবীন্দ্রনাথ ঠাকুর",
        option_c: "জসীমউদ্দীন",
        option_d: "জীবনানন্দ দাশ",
        correct_answer: "A",
        explanation: "১৯২২ সালে প্রকাশিত হয়।",
        difficulty: "easy",
        topic: "সাহিত্য",
      },
    ]);

    expect(csv).toContain(
      "question_bank,question_text,option_a,option_b,option_c,option_d,correct_answer,explanation,level,topic"
    );
    expect(csv).not.toContain("question_type");
    expect(csv).not.toContain("difficulty");

    const parsed = parseQuestionsFromCsv(csv);
    expect(parsed.errors).toEqual([]);
    expect(parsed.valid).toHaveLength(1);
    expect(parsed.valid[0].subject_name).toBeUndefined();
    expect(parsed.valid[0].question_bank).toBe("BCS বাংলা");
    expect(parsed.valid[0].question_type).toBe("mcq");
    expect(parsed.valid[0].difficulty).toBe("easy");
    expect(parsed.valid[0].correct_answer).toBe("A");
  });

  it("accepts optional question_bank and level columns without routing by bank label", () => {
    const parsed = parseQuestionsFromCsv(
      "question_bank,question_text,option_a,option_b,option_c,option_d,correct_answer,level,topic\n" +
        "BCS,প্রশ্ন এক?,ক,খ,গ,ঘ,A,hard,সাহিত্য\n" +
        ",প্রশ্ন দুই?,ক,খ,গ,ঘ,B,,ব্যাকরণ"
    );

    expect(parsed.errors).toEqual([]);
    expect(parsed.valid.map((question) => question.question_bank)).toEqual(["BCS", null]);
    expect(parsed.valid.map((question) => question.subject_name)).toEqual([undefined, undefined]);
    expect(parsed.valid.map((question) => question.difficulty)).toEqual(["hard", "medium"]);
    expect(parsed.valid.map((question) => question.topic)).toEqual(["সাহিত্য", "ব্যাকরণ"]);
  });

  it("imports questions as MCQ and requires all four options", () => {
    const parsed = parseQuestionsFromCsv(
      "question_bank,question_text,question_type,option_a,option_b,option_c,option_d,correct_answer\n" +
        "বাংলাদেশ,প্রশ্ন কী?,written,ক,খ,গ,ঘ,A"
    );

    expect(parsed.errors).toEqual([]);
    expect(parsed.valid[0].question_type).toBe("mcq");

    const invalid = parseQuestionsFromCsv(
      "question_bank,question_text,correct_answer\nবাংলাদেশ,প্রশ্ন কী?,A"
    );
    expect(invalid.valid).toHaveLength(0);
    expect(invalid.errors[0]).toContain("Requires option_a, option_b, option_c, and option_d");
  });

  it("parses JSON backup payloads", () => {
    const json = JSON.stringify({
      version: 1,
      subjects: [{ name: "সাধারণ বিজ্ঞান", color: "#7c3aed", icon: "Atom" }],
      questions: [
        {
          subject_name: "সাধারণ বিজ্ঞান",
          question_bank: "বিজ্ঞান ব্যাংক",
          question_text: "পানির রাসায়নিক সংকেত কী?",
          question_type: "mcq",
          option_a: "H2O",
          option_b: "CO2",
          option_c: "NaCl",
          option_d: "O2",
          correct_answer: "A",
          difficulty: "easy",
        },
      ],
    });

    const parsed = parseQuestionsFromJson(json);
    expect(parsed.errors).toEqual([]);
    expect(parsed.subjects).toHaveLength(1);
    expect(parsed.valid).toHaveLength(1);
  });
});
