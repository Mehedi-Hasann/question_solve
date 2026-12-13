"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpen } from "lucide-react";
import { createExamAction } from "@/app/actions/exams";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/toast-provider";

export function TopicPracticeButton({
  subjectId,
  topic,
  durationMinutes,
}: {
  subjectId: string;
  topic: string;
  durationMinutes: number;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [starting, setStarting] = useState(false);

  const startExam = async () => {
    setStarting(true);
    try {
      const result = await createExamAction({
        subject_id: subjectId,
        topic,
        question_count: 20,
        include_all: true,
        duration_minutes: durationMinutes,
        difficulty_filter: "all",
        question_type_filter: "all",
        selection_mode: "sequential",
      });

      if (!result.ok) {
        toast({ title: "Could not start topic exam", description: result.error, type: "error" });
        return;
      }

      router.push(`/exams/${result.examId}`);
    } catch (error) {
      toast({
        title: "Could not start topic exam",
        description: error instanceof Error ? error.message : "Unexpected error.",
        type: "error",
      });
    } finally {
      setStarting(false);
    }
  };

  return (
    <Button
      type="button"
      onClick={startExam}
      loading={starting}
      aria-label={`Start practice exam for ${topic}`}
      aria-busy={starting}
      className="flex-1"
    >
      <BookOpen className="h-4 w-4" />
      Practice Exam
    </Button>
  );
}
