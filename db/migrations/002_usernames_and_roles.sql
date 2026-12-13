ALTER TABLE public.auth_users
  ADD COLUMN IF NOT EXISTS username TEXT,
  ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'user';

UPDATE public.auth_users
SET username = CASE
  WHEN length(COALESCE(
    NULLIF(lower(regexp_replace(split_part(email, '@', 1), '[^a-z0-9._-]+', '_', 'g')), ''),
    ''
  )) < 3 THEN 'user_' || left(id::text, 8)
  ELSE left(
    lower(regexp_replace(split_part(email, '@', 1), '[^a-z0-9._-]+', '_', 'g')),
    32
  )
END
WHERE username IS NULL OR btrim(username) = '' OR length(username) < 3;

WITH duplicate_usernames AS (
  SELECT
    id,
    username,
    row_number() OVER (PARTITION BY lower(username) ORDER BY created_at, id) AS duplicate_number
  FROM public.auth_users
)
UPDATE public.auth_users AS users
SET username = 'u_' || left(replace(users.id::text, '-', ''), 30)
FROM duplicate_usernames
WHERE users.id = duplicate_usernames.id
  AND duplicate_usernames.duplicate_number > 1;

ALTER TABLE public.auth_users
  ALTER COLUMN username SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_auth_users_username_lower
  ON public.auth_users (lower(username));

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'auth_users_username_check'
      AND conrelid = 'public.auth_users'::regclass
  ) THEN
    ALTER TABLE public.auth_users
      ADD CONSTRAINT auth_users_username_check
      CHECK (username = lower(username) AND username ~ '^[a-z0-9._-]{3,32}$');
  END IF;
END;
$$;

UPDATE public.auth_users SET role = 'user';
UPDATE public.auth_users
SET role = 'admin'
WHERE id = (
  SELECT id
  FROM public.profiles
  ORDER BY created_at ASC
  LIMIT 1
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'auth_users_role_check'
      AND conrelid = 'public.auth_users'::regclass
  ) THEN
    ALTER TABLE public.auth_users
      ADD CONSTRAINT auth_users_role_check CHECK (role IN ('admin', 'user'));
  END IF;
END;
$$;
