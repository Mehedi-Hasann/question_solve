import { NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth";
import { query } from "@/lib/db";
import type { Question } from "@/types/database";

export async function GET(request: Request) {
  const ctx = await getAuthenticatedContext();
  if (!ctx.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const subjectId = searchParams.get("subjectId");
  const difficulty = searchParams.get("difficulty");
  const questionType = searchParams.get("questionType");

  if (!subjectId) {
    return NextResponse.json({ error: "subjectId is required" }, { status: 400 });
  }

  const conditions: string[] = ["user_id = $1", "subject_id = $2"];
  const params: unknown[] = [ctx.user.id, subjectId];

  if (difficulty && ["easy", "medium", "hard"].includes(difficulty)) {
    params.push(difficulty);
    conditions.push(`difficulty = $${params.length}`);
  }
  if (questionType && ["mcq", "written"].includes(questionType)) {
    params.push(questionType);
    conditions.push(`question_type = $${params.length}`);
  }

  const rows = await query<Question>(
    `SELECT * FROM public.questions WHERE ${conditions.join(" AND ")} ORDER BY random() LIMIT 200`,
    params
  );

  return NextResponse.json({ questions: rows });
}
