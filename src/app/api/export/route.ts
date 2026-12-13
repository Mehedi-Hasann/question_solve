import { NextResponse } from "next/server";
import { getAuthenticatedContext, getQuestionBankOwnerId } from "@/lib/auth";
import { query } from "@/lib/db";
import {
  mapQuestionsForExport,
  serializeQuestionsToCsv,
  type BackupPayload,
} from "@/lib/import-export";
import type { Question, Subject } from "@/types/database";

export async function GET(request: Request) {
  try {
    const ctx = await getAuthenticatedContext();
    if (!ctx.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const ownerId = await getQuestionBankOwnerId();

    const { searchParams } = new URL(request.url);
    const format = searchParams.get("format") === "csv" ? "csv" : "json";
    const subjectId = searchParams.get("subjectId");
    const isBackup = searchParams.get("type") === "backup";

    const [subjects, rawQuestions] = await Promise.all([
      query<Subject>(
        `SELECT * FROM public.subjects WHERE user_id = $1 ORDER BY sort_order ASC, created_at ASC`,
        [ownerId]
      ),
      subjectId && subjectId !== "all"
        ? query<Question & { subject_name?: string }>(
            `SELECT q.*, s.name AS subject_name
             FROM public.questions q
             LEFT JOIN public.subjects s ON s.id = q.subject_id
             WHERE q.user_id = $1 AND q.subject_id = $2
             ORDER BY q.created_at DESC`,
            [ownerId, subjectId]
          )
        : query<Question & { subject_name?: string }>(
            `SELECT q.*, s.name AS subject_name
             FROM public.questions q
             LEFT JOIN public.subjects s ON s.id = q.subject_id
             WHERE q.user_id = $1
             ORDER BY q.created_at DESC`,
            [ownerId]
          ),
    ]);

    const subjectMap = new Map(subjects.map((s) => [s.id, s]));
    const rows = mapQuestionsForExport(rawQuestions, subjectMap);
    const dateStamp = new Date().toISOString().slice(0, 10);

    if (format === "csv") {
      const csv = serializeQuestionsToCsv(rows);
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="my-question-bank-${dateStamp}.csv"`,
        },
      });
    }

    const payload: BackupPayload | typeof rows = isBackup
      ? {
          version: 1,
          exported_at: new Date().toISOString(),
          app: "My Question Bank",
          subjects: subjects.map((s) => ({
            name: s.name,
            description: s.description,
            color: s.color,
            icon: s.icon,
            sort_order: s.sort_order,
          })),
          questions: rows,
        }
      : rows;

    return new NextResponse(JSON.stringify(payload, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="my-question-bank-${isBackup ? "backup-" : ""}${dateStamp}.json"`,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Export failed" },
      { status: 500 }
    );
  }
}
