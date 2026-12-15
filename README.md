# My Question Bank

A full-stack **Personal Question Bank & Online Examination System** built with Next.js (App Router + TypeScript), Tailwind CSS, KaTeX math rendering, and Neon Lakebase PostgreSQL.

## Features

- **10 Pre-seeded Core Subjects** (Bengali & English), plus full CRUD to add, customize, edit (preserving questions), or safely delete/migrate subjects.
- **Permanent Question Bank** in PostgreSQL (`auth_users`, `auth_sessions`, `profiles`, `subjects`, `questions`, `exams`, `exam_questions`, `exam_answers`) supporting multiple-choice questions, difficulty levels, topics, explanations, Unicode Bengali & English text, and LaTeX math (`$...$`, `$$...$$`, `\(...\)`, `\[...\]`).
- **Bulk Entry, Duplicate Detection, Search & Filters**: Keyword search, difficulty & type filters, sorting, pagination, and automatic duplicate detection warnings.
- **CSV / JSON Import, Export & Full Backup/Restore**: UTF-8 BOM CSV export (Excel-compatible for Bengali), JSON export, and full backup/restore.
- **Timed Online Examination Engine**: Subject-wise exams default to chronological question order, with configurable question count (or "Include all"), timer with auto-submit, question navigator palette, incremental server persistence, and detailed answer review.
- **Topic-based Timed Exams**: Organize questions under subject-specific topics, choose one or multiple topics, and set a question count. Smaller exams randomly sample an equal number from each selected topic when possible, redistributing a topic's unused share if it has fewer questions. Every selected topic is represented. Deleting a topic removes its questions and matching exam-history snapshots, then recalculates affected results.
- **Username & Password Accounts**: Admin credentials are configured locally; sign-ups require administrator activation (`auth_users.is_authenticated`). New accounts are inactive by default. The question bank is shared, while exam history and preferences remain account-specific.
- **Role-based Question Bank Management**: Only the administrator can add, edit, delete, import, or manage question-bank content. Regular users can browse questions and take exams.
- **Dark/Light Mode & Responsive UI**: Responsive sidebar navigation, Unicode Bengali typography, and theme switching.

## Prerequisites

- Node.js 20+
- `pnpm` (recommended) or `npm`
- A PostgreSQL database (configured for **Neon Lakebase PostgreSQL**)

## Environment Variables

Copy `.env.example` to `.env.local` and fill in your credentials:

```bash
cp .env.example .env.local
```

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Pooled Neon PostgreSQL connection string (`postgresql://...`) |
| `AUTH_SECRET` | No | Optional legacy setting; database-backed sessions do not require it |
| `ADMIN_USERNAME` | Yes | Administrator username (3-32 letters, numbers, `.`, `_`, or `-`) |
| `ADMIN_PASSWORD` | Yes | Administrator password (6-128 characters) |

> **Security Note:** Never prefix database or admin credentials with `NEXT_PUBLIC_`. Keep `.env.local` private; no real credentials should be committed to the repository.

## Installation & Database Setup

1. Install dependencies:

```bash
pnpm install
```

2. Set `DATABASE_URL`, `ADMIN_USERNAME`, and a private `ADMIN_PASSWORD` in `.env.local`, then apply all pending schema migrations. If `.env.local` already exists, add the two admin variables manually; copying `.env.example` will not update it.

```bash
pnpm db:migrate
```

3. Run the development server and sign in with the configured admin account. Users can create their own accounts from the sign-up page:

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) and log in. The administrator's 10 default subjects are initialized automatically and shared with all users. Existing question-bank data is retained by the role migration.

To activate a new account, update its status after verifying the username:

```sql
UPDATE public.auth_users
SET is_authenticated = TRUE
WHERE username = 'username_to_activate';
```

## Verification Commands

```bash
pnpm test     # Run Vitest unit tests
pnpm lint     # Run ESLint
pnpm build    # Production Next.js build
```

## Deploying to Vercel

1. Push the repository to GitHub/GitLab/Bitbucket.
2. Import the project in Vercel.
3. Add `DATABASE_URL`, `ADMIN_USERNAME`, and `ADMIN_PASSWORD` in **Project Settings → Environment Variables**.
4. Ensure `pnpm db:migrate` has been run against your production Neon database.
5. Deploy!
