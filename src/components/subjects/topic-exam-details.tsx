import type { ReactNode } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Award,
  BookOpen,
  Clock3,
  FileText,
} from "lucide-react";
import { TopicPracticeButton } from "@/components/subjects/topic-exam-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { MathText } from "@/components/math-text";
import type { Question } from "@/types/database";

export function TopicExamDetails({
  subjectId,
  subjectName,
  topic,
  questionCount,
  durationMinutes,
  showAnswers,
  questions,
}: {
  subjectId: string;
  subjectName: string;
  topic: string;
  questionCount: number;
  durationMinutes: number;
  showAnswers: boolean;
  questions: Question[];
}) {
  const topicUrl = `/subjects/${subjectId}?topic=${encodeURIComponent(topic)}`;
  const answerUrl = `${topicUrl}&answers=1`;

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={`/subjects/${subjectId}`}
          className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to {subjectName}
        </Link>
        <div className="text-center">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-600 dark:text-blue-400">
            Exam
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {topic}
          </h1>
        </div>
      </div>

      <Card className="max-w-2xl">
        <CardHeader className="border-b border-slate-100 dark:border-slate-800">
          <CardTitle className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-950/50 dark:text-sky-400">
              <BookOpen className="h-5 w-5" />
            </span>
            Exam Details
          </CardTitle>
          <CardDescription>
            {subjectName} &amp; {topic}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-0 pt-3">
          <DetailRow icon={<FileText />} label="Exam Name" value={`${subjectName} — ${topic}`} />
          <DetailRow icon={<Award />} label="Total Marks" value={String(questionCount)} />
          <DetailRow icon={<Clock3 />} label="Duration" value={`${durationMinutes} min`} />
          <DetailRow icon={<Award />} label="Pass Marks" value="N/A" last />
        </CardContent>
      </Card>

      <div className="flex max-w-2xl flex-col gap-3 sm:flex-row">
        <TopicPracticeButton
          subjectId={subjectId}
          topic={topic}
          durationMinutes={durationMinutes}
        />
        <Link href={showAnswers ? topicUrl : answerUrl} className="flex-1">
          <Button variant="outline" className="w-full">
            <Award className="h-4 w-4" />
            {showAnswers ? "Hide Answers" : "Show Answers"}
          </Button>
        </Link>
      </div>

      {showAnswers ? <TopicAnswerList questions={questions} /> : null}
    </div>
  );
}

function DetailRow({
  icon,
  label,
  value,
  last = false,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  last?: boolean;
}) {
  return (
    <div
      className={`flex items-center justify-between gap-4 py-3.5 ${
        last ? "" : "border-b border-slate-100 dark:border-slate-800"
      }`}
    >
      <span className="flex min-w-0 items-center gap-2.5 text-sm text-slate-500 dark:text-slate-400">
        <span className="text-sky-600 dark:text-sky-400">{icon}</span>
        {label}
      </span>
      <span className="text-right text-sm font-semibold text-slate-900 dark:text-white">
        {value}
      </span>
    </div>
  );
}

function TopicAnswerList({ questions }: { questions: Question[] }) {
  return (
    <section className="max-w-3xl space-y-4" aria-labelledby="topic-answers-heading">
      <div>
        <h2
          id="topic-answers-heading"
          className="text-lg font-semibold text-slate-900 dark:text-white"
        >
          Questions &amp; Answers
        </h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          {questions.length} question(s) in {questions[0]?.topic ?? "this topic"}.
        </p>
      </div>

      {questions.map((question, index) => {
        const correctOption = question.correct_answer.toUpperCase();
        const options = [
          ["A", question.option_a],
          ["B", question.option_b],
          ["C", question.option_c],
          ["D", question.option_d],
        ] as const;
        const answerText =
          question.question_type === "mcq"
            ? options.find(([key]) => key === correctOption)?.[1] ?? question.correct_answer
            : question.correct_answer;

        return (
          <Card key={question.id}>
            <CardContent className="space-y-4 p-5">
              <div className="flex items-center gap-2">
                <Badge variant={question.question_type === "mcq" ? "info" : "outline"}>
                  {question.question_type === "mcq" ? "MCQ" : "Written"}
                </Badge>
                <span className="text-xs font-semibold text-slate-500">
                  Question {index + 1}
                </span>
              </div>
              <div className="text-base font-medium text-slate-900 dark:text-slate-100">
                <MathText text={question.question_text} />
              </div>

              {question.question_type === "mcq" ? (
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {options.map(([key, text]) => (
                    <div
                      key={key}
                      className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm ${
                        key === correctOption
                          ? "border-emerald-300 bg-emerald-50/70 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
                          : "border-slate-200/80 bg-slate-50/50 text-slate-700 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-300"
                      }`}
                    >
                      <span className="shrink-0 font-bold">{key}.</span>
                      <span className="min-w-0 flex-1">
                        <MathText text={text ?? ""} />
                      </span>
                      {key === correctOption ? (
                        <span className="shrink-0 text-[11px] font-bold">Correct</span>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : null}

              <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/50 p-4 text-sm dark:border-emerald-900/60 dark:bg-emerald-950/30">
                <span className="font-semibold text-emerald-800 dark:text-emerald-300">
                  Correct Answer:{" "}
                </span>
                <MathText text={answerText} />
              </div>
              {question.explanation ? (
                <div className="rounded-xl bg-slate-50 p-4 text-sm text-slate-700 dark:bg-slate-950/60 dark:text-slate-300">
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    Explanation:{" "}
                  </span>
                  <MathText text={question.explanation} />
                </div>
              ) : null}
            </CardContent>
          </Card>
        );
      })}
    </section>
  );
}
