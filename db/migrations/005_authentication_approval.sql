ALTER TABLE public.auth_users
  ADD COLUMN IF NOT EXISTS is_authenticated BOOLEAN NOT NULL DEFAULT FALSE;

UPDATE public.auth_users
SET is_authenticated = TRUE;
