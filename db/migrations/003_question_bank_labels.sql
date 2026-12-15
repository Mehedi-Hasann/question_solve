ALTER TABLE public.questions
  ADD COLUMN IF NOT EXISTS question_bank TEXT;

ALTER TABLE public.exam_questions
  ADD COLUMN IF NOT EXISTS question_bank TEXT;
