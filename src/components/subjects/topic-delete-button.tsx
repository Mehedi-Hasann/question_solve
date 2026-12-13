"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { deleteTopicAction } from "@/app/actions/questions";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/toast-provider";

export function TopicDeleteButton({
  subjectId,
  topic,
}: {
  subjectId: string;
  topic: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleDelete = async () => {
    setDeleting(true);
    try {
      const result = await deleteTopicAction(subjectId, topic);
      if (!result.ok) {
        toast({ title: "Could not delete topic", description: result.error, type: "error" });
        return;
      }

      toast({
        title: "Topic deleted",
        description: `Deleted ${result.deletedQuestionCount} question(s) and removed ${result.deletedExamQuestionCount} question(s) from exam history.`,
        type: "success",
      });
      setConfirmOpen(false);
      router.refresh();
    } catch (error) {
      toast({
        title: "Could not delete topic",
        description: error instanceof Error ? error.message : "Unexpected error.",
        type: "error",
      });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        title={`Delete ${topic} topic`}
        aria-label={`Delete ${topic} topic`}
        onClick={() => setConfirmOpen(true)}
        className="shrink-0 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
      >
        <Trash2 className="h-4 w-4" />
      </Button>
      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleDelete}
        loading={deleting}
        title={`Delete “${topic}”?`}
        description="This permanently deletes the topic's questions from the question bank and exam history. Past exam results will be recalculated."
        confirmLabel="Delete Topic"
      />
    </>
  );
}
