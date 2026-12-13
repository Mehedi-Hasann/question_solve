-- ============================================================================
-- My Question Bank - Neon Lakebase PostgreSQL Schema, Constraints & Indexes
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Helper function for updated_at timestamps
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 2. Authentication tables (Users & Server-Side Sessions)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.auth_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER set_auth_users_updated_at
  BEFORE UPDATE ON public.auth_users
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.auth_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.auth_users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_auth_sessions_token_hash
  ON public.auth_sessions (token_hash, expires_at);

CREATE INDEX IF NOT EXISTS idx_auth_sessions_user
  ON public.auth_sessions (user_id);

-- ----------------------------------------------------------------------------
-- 3. Profiles table
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES public.auth_users(id) ON DELETE CASCADE,
  email TEXT,
  full_name TEXT,
  preferred_language TEXT NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en', 'bn')),
  default_exam_duration INTEGER NOT NULL DEFAULT 20 CHECK (default_exam_duration BETWEEN 1 AND 300),
  subjects_seeded BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER set_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. Subjects table
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.subjects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 1),
  slug TEXT NOT NULL,
  description TEXT,
  color TEXT NOT NULL DEFAULT '#2563eb',
  icon TEXT NOT NULL DEFAULT 'BookOpen',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT subjects_unique_user_name UNIQUE (user_id, name)
);

CREATE INDEX IF NOT EXISTS idx_subjects_user_sort
  ON public.subjects (user_id, sort_order, created_at);

CREATE TRIGGER set_subjects_updated_at
  BEFORE UPDATE ON public.subjects
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 5. Questions table
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE RESTRICT,
  question_text TEXT NOT NULL CHECK (char_length(trim(question_text)) >= 1),
  question_type TEXT NOT NULL CHECK (question_type IN ('mcq', 'written')),
  option_a TEXT,
  option_b TEXT,
  option_c TEXT,
  option_d TEXT,
  correct_answer TEXT NOT NULL CHECK (char_length(trim(correct_answer)) >= 1),
  explanation TEXT,
  difficulty TEXT NOT NULL DEFAULT 'medium' CHECK (difficulty IN ('easy', 'medium', 'hard')),
  topic TEXT,
  normalized_question TEXT GENERATED ALWAYS AS (
    lower(regexp_replace(trim(question_text), '\s+', ' ', 'g'))
  ) STORED,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT questions_mcq_options_valid CHECK (
    question_type <> 'mcq' OR (
      option_a IS NOT NULL AND char_length(trim(option_a)) > 0 AND
      option_b IS NOT NULL AND char_length(trim(option_b)) > 0 AND
      option_c IS NOT NULL AND char_length(trim(option_c)) > 0 AND
      option_d IS NOT NULL AND char_length(trim(option_d)) > 0 AND
      correct_answer IN ('A', 'B', 'C', 'D')
    )
  )
);

CREATE INDEX IF NOT EXISTS idx_questions_user_subject
  ON public.questions (user_id, subject_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_questions_user_filters
  ON public.questions (user_id, difficulty, question_type);

CREATE INDEX IF NOT EXISTS idx_questions_user_normalized
  ON public.questions (user_id, subject_id, normalized_question);

CREATE TRIGGER set_questions_updated_at
  BEFORE UPDATE ON public.questions
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 6. Exams table
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.exams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  subject_id UUID REFERENCES public.subjects(id) ON DELETE SET NULL,
  subject_name TEXT NOT NULL,
  title TEXT NOT NULL,
  mode TEXT NOT NULL DEFAULT 'exam' CHECK (mode IN ('exam', 'practice')),
  difficulty_filter TEXT NOT NULL DEFAULT 'all' CHECK (difficulty_filter IN ('all', 'easy', 'medium', 'hard')),
  selection_mode TEXT NOT NULL DEFAULT 'random' CHECK (selection_mode IN ('random', 'sequential')),
  duration_minutes INTEGER NOT NULL DEFAULT 20 CHECK (duration_minutes >= 0),
  total_questions INTEGER NOT NULL CHECK (total_questions >= 1),
  mcq_count INTEGER NOT NULL DEFAULT 0,
  written_count INTEGER NOT NULL DEFAULT 0,
  correct_count INTEGER NOT NULL DEFAULT 0,
  incorrect_count INTEGER NOT NULL DEFAULT 0,
  unanswered_count INTEGER NOT NULL DEFAULT 0,
  total_marks NUMERIC(8,2) NOT NULL DEFAULT 0,
  obtained_marks NUMERIC(8,2) NOT NULL DEFAULT 0,
  percentage NUMERIC(5,2) NOT NULL DEFAULT 0,
  time_taken_seconds INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'completed', 'abandoned')),
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_exams_user_created
  ON public.exams (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_exams_user_status
  ON public.exams (user_id, status);

-- ----------------------------------------------------------------------------
-- 7. Exam Questions table (snapshot of questions at exam time)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.exam_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  question_id UUID REFERENCES public.questions(id) ON DELETE SET NULL,
  question_order INTEGER NOT NULL CHECK (question_order >= 1),
  question_text TEXT NOT NULL,
  question_type TEXT NOT NULL CHECK (question_type IN ('mcq', 'written')),
  option_a TEXT,
  option_b TEXT,
  option_c TEXT,
  option_d TEXT,
  correct_answer TEXT NOT NULL,
  explanation TEXT,
  difficulty TEXT NOT NULL CHECK (difficulty IN ('easy', 'medium', 'hard')),
  topic TEXT,
  marks NUMERIC(5,2) NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT exam_questions_unique_order UNIQUE (exam_id, question_order)
);

CREATE INDEX IF NOT EXISTS idx_exam_questions_exam
  ON public.exam_questions (exam_id, question_order);

-- ----------------------------------------------------------------------------
-- 8. Exam Answers table
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.exam_answers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  exam_question_id UUID NOT NULL REFERENCES public.exam_questions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  selected_answer TEXT,
  is_correct BOOLEAN,
  review_status TEXT NOT NULL DEFAULT 'auto' CHECK (
    review_status IN ('auto', 'pending_review', 'reviewed_correct', 'reviewed_partial', 'reviewed_incorrect')
  ),
  awarded_marks NUMERIC(5,2) NOT NULL DEFAULT 0,
  answered_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT exam_answers_unique_question UNIQUE (exam_id, exam_question_id)
);

CREATE INDEX IF NOT EXISTS idx_exam_answers_exam
  ON public.exam_answers (exam_id);

-- ----------------------------------------------------------------------------
-- 9. Default 10 Subjects Seeder
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.seed_default_subjects_for_user(target_user_id UUID)
RETURNS VOID
LANGUAGE plpgsql
AS $$
BEGIN
  INSERT INTO public.subjects (user_id, name, slug, description, color, icon, sort_order, is_default)
  VALUES
    (target_user_id, 'বাংলা ভাষা ও সাহিত্য', 'bangla-language-and-literature', 'বাংলা ব্যাকরণ, সাহিত্য, কবি-সাহিত্যিক ও রচনাবলি', '#059669', 'BookOpen', 1, TRUE),
    (target_user_id, 'English Language and Literature', 'english-language-and-literature', 'Grammar, vocabulary, comprehension, and literary works', '#2563eb', 'Languages', 2, TRUE),
    (target_user_id, 'বাংলাদেশ বিষয়াবলি', 'bangladesh-affairs', 'বাংলাদেশের ইতিহাস, সংবিধান, অর্থনীতি, সংস্কৃতি ও অর্জন', '#16a34a', 'Flag', 3, TRUE),
    (target_user_id, 'আন্তর্জাতিক বিষয়াবলি', 'international-affairs', 'বিশ্ব রাজনীতি, সংস্থা, চুক্তি ও সাম্প্রতিক ঘটনাবলি', '#0284c7', 'Globe', 4, TRUE),
    (target_user_id, 'ভূগোল (বাংলাদেশ ও বিশ্ব), পরিবেশ ও দুর্যোগ ব্যবস্থাপনা', 'geography-environment-disaster-management', 'প্রাকৃতিক ও মানব ভূগোল, জলবায়ু পরিবর্তন ও দুর্যোগ ব্যবস্থাপনা', '#0d9488', 'MapPin', 5, TRUE),
    (target_user_id, 'সাধারণ বিজ্ঞান', 'general-science', 'ভৌত বিজ্ঞান, জীববিজ্ঞান ও আধুনিক বিজ্ঞান', '#7c3aed', 'Atom', 6, TRUE),
    (target_user_id, 'কম্পিউটার ও তথ্য প্রযুক্তি', 'computer-and-it', 'হার্ডওয়্যার, সফটওয়্যার, নেটওয়ার্কিং, ডেটাবেস ও সাইবার নিরাপত্তা', '#4f46e5', 'Cpu', 7, TRUE),
    (target_user_id, 'গাণিতিক যুক্তি', 'mathematical-reasoning', 'পাটিগণিত, বীজগণিত, জ্যামিতি, পরিসংখ্যান ও সম্ভাব্যতা', '#d97706', 'Calculator', 8, TRUE),
    (target_user_id, 'মানসিক দক্ষতা', 'mental-ability', 'যৌক্তিক বিশ্লেষণ, সংখ্যা ও চিত্রভিত্তিক ধাঁধা', '#db2777', 'Brain', 9, TRUE),
    (target_user_id, 'নৈতিকতা, মূল্যবোধ ও সুশাসন', 'ethics-values-and-good-governance', 'প্রশাসনিক নৈতিকতা, সুশাসন ও সামাজিক মূল্যবোধ', '#dc2626', 'Scale', 10, TRUE)
  ON CONFLICT (user_id, name) DO NOTHING;

  UPDATE public.profiles
  SET subjects_seeded = TRUE
  WHERE id = target_user_id;
END;
$$;
