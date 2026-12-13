# My Question Bank

A full-stack **Personal Question Bank & Online Examination System** built with Next.js (App Router + TypeScript), Tailwind CSS, KaTeX math rendering, and Neon Lakebase PostgreSQL.

## Features

- **10 Pre-seeded Core Subjects** (Bengali & English), plus full CRUD to add, customize, edit (preserving questions), or safely delete/migrate subjects.
- **Permanent Question Bank** in PostgreSQL (`auth_users`, `auth_sessions`, `profiles`, `subjects`, `questions`, `exams`, `exam_questions`, `exam_answers`) supporting MCQ & Written questions, difficulty levels, topics, explanations, Unicode Bengali & English text, and LaTeX math (`$...$`, `$$...$$`, `\(...\)`, `\[...\]`).
- **Bulk Entry, Duplicate Detection, Search & Filters**: Keyword search, difficulty & type filters, sorting, pagination, and automatic duplicate detection warnings.
- **CSV / JSON Import, Export & Full Backup/Restore**: UTF-8 BOM CSV export (Excel-compatible for Bengali), JSON export, and full backup/restore.
- **Timed Online Examination Engine**: Subject-wise exams default to chronological question order, with configurable question count (or "Include all"), timer with auto-submit, question navigator palette, incremental server persistence, detailed answer review, and separate manual review & self-grading for Written questions.
- **Topic-based Timed Exams**: Organize questions under subject-specific topics and choose one or multiple topics when configuring an exam. Exams include all questions from the selected topics, in sequential order by default. Deleting a topic removes its questions and matching exam-history snapshots, then recalculates affected results.
- **Instant Personal Workspace**: Opens straight into the Dashboard with no login/logout friction, backed permanently by Neon PostgreSQL.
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
| `AUTH_SECRET` | Yes | Long random string used to sign session tokens (`openssl rand -hex 32`) |

> **Security Note:** Never prefix `DATABASE_URL` or `AUTH_SECRET` with `NEXT_PUBLIC_`. All database access runs strictly on the server.

## Installation & Database Setup

1. Install dependencies:

```bash
pnpm install
```

2. Apply the SQL schema migration (`db/migrations/001_initial_schema.sql`) to your Neon PostgreSQL database:

```bash
pnpm db:migrate
```

3. Run the development server:

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) to jump straight into your Dashboard — your 10 default subjects are initialized automatically.

## Verification Commands

```bash
pnpm test     # Run Vitest unit tests
pnpm lint     # Run ESLint
pnpm build    # Production Next.js build
```

## Deploying to Vercel

1. Push the repository to GitHub/GitLab/Bitbucket.
2. Import the project in Vercel.
3. Add `DATABASE_URL` and `AUTH_SECRET` in **Project Settings → Environment Variables**.
4. Ensure `pnpm db:migrate` has been run against your production Neon database.
5. Deploy!
