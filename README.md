# Lift Service Platform

A mobile-first web application for managing lift service jobs, engineer worksheets, and customer document access.

---

## Overview

Three-role platform built as a proof of concept for a lift service company:

| Role | Capabilities |
|---|---|
| **Admin** | Create and assign jobs, reassign engineers, manage workflow, access all worksheets |
| **Engineer** | View assigned jobs, update job status, fill worksheets, generate PDFs |
| **Customer** | View service history, download generated service reports |

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19 + TypeScript + Vite |
| Styling | Tailwind CSS v4 |
| Auth + Database | Supabase (PostgreSQL + Auth) |
| Storage | Supabase Storage |
| Canvas editor | react-konva |
| PDF generation | pdf-lib |
| Notifications | react-hot-toast |
| Font | Roboto (Google Fonts) |

---

## Features

- **Role-based auth** — Login with email/password; role assigned in `profiles` table
- **Job workflow** — `assigned → in_progress → completed`; admin can return completed jobs to engineer
- **Engineer reassignment** — Admin can reassign any non-completed job to a different engineer
- **Worksheet editor** — Canvas-based field editor; fields are draggable and double-click editable; auto-saved to localStorage per job
- **PDF generation** — Generates a structured A4 service report; downloads immediately and uploads to Supabase Storage
- **Customer portal** — Customers see their service history with file name, date, and direct PDF download per document

---

## Project Structure

```
src/
├── App.tsx                  # Auth shell, role-based routing
├── main.tsx                 # Entry point
├── index.css                # Global styles (Roboto, transitions)
│
├── lib/
│   ├── supabase.ts          # Supabase client initialisation
│   ├── profile.ts           # getProfile()
│   ├── jobs.ts              # Job CRUD, getEngineers, getCustomers, getCustomerJobs
│   └── documents.ts         # uploadPdf, getDocuments
│
└── components/
    ├── Jobs.tsx             # Job list + create form (admin/engineer views)
    ├── PdfEditor.tsx        # Worksheet canvas editor + PDF export
    └── CustomerPortal.tsx   # Service history + PDF download links
```

---

## Database Schema

### `profiles`
Automatically populated on sign-up. Role must be set manually after account creation.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid | References `auth.users` |
| `email` | text | |
| `role` | text | `admin` \| `engineer` \| `customer` |

### `jobs`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid | Primary key |
| `title` | text | |
| `type` | text | `callout` \| `repair` \| `service` |
| `status` | text | `assigned` \| `in_progress` \| `completed` |
| `engineer_id` | uuid | References `profiles(id)` |
| `customer_id` | uuid | References `profiles(id)`, nullable |
| `created_by` | uuid | References `profiles(id)` |
| `notes` | text | Nullable |
| `created_at` | timestamptz | |
| `started_at` | timestamptz | Set when status → `in_progress` |
| `completed_at` | timestamptz | Set when status → `completed` |

### `documents`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid | Primary key |
| `job_id` | uuid | References `jobs(id) on delete cascade` |
| `file_name` | text | e.g. `report-{jobId}.pdf` |
| `storage_path` | text | Path in Storage bucket: `{jobId}/{fileName}` |
| `created_at` | timestamptz | |

---

## Supabase Setup

### 1. Run migrations

```sql
create table profiles (
  id uuid primary key references auth.users(id),
  email text,
  role text
);

create table jobs (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  type text not null,
  status text not null default 'assigned',
  engineer_id uuid references profiles(id),
  customer_id uuid references profiles(id),
  created_by uuid references profiles(id),
  notes text,
  created_at timestamptz default now(),
  started_at timestamptz,
  completed_at timestamptz
);

create table documents (
  id uuid primary key default gen_random_uuid(),
  job_id uuid references jobs(id) on delete cascade not null,
  file_name text not null,
  storage_path text not null,
  created_at timestamptz default now()
);
```

### 2. Enable RLS and create policies

```sql
-- Jobs
alter table jobs enable row level security;

create policy "Admins can manage all jobs"
  on jobs for all
  using (exists (select 1 from profiles where id = auth.uid() and role = 'admin'));

create policy "Engineers can view and update assigned jobs"
  on jobs for all
  using (engineer_id = auth.uid());

create policy "Customers can view their jobs"
  on jobs for select
  using (customer_id = auth.uid());

-- Documents
alter table documents enable row level security;

create policy "Admins can manage documents"
  on documents for all
  using (exists (select 1 from profiles where id = auth.uid() and role = 'admin'));

create policy "Engineers can manage their job documents"
  on documents for all
  using (exists (
    select 1 from jobs where jobs.id = documents.job_id and jobs.engineer_id = auth.uid()
  ));

create policy "Customers can view their job documents"
  on documents for select
  using (exists (
    select 1 from jobs where jobs.id = documents.job_id and jobs.customer_id = auth.uid()
  ));
```

### 3. Storage bucket

Create a bucket named `documents` and set it to **public** (required for customer download links).

```sql
update storage.buckets set public = true where name = 'documents';
```

Then add the upload policy:

```sql
create policy "Authenticated users can upload documents"
  on storage.objects
  for insert
  to authenticated
  with check (bucket_id = 'documents');
```

---

## Environment Variables

Create a `.env` file in the project root:

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

Both values are found in your Supabase project under **Settings → API**.

---

## Local Development

```bash
npm install
npm run dev
```

App runs at `http://localhost:5173`.

---

## User Setup

After a user signs up:

1. Open Supabase → Table Editor → `profiles`
2. Find the new row and set `role` to one of: `admin`, `engineer`, `customer`

Customers must be assigned to a job by an admin (via the customer dropdown in the New Job form) before they can see anything in the portal.

---

## PDF Report Structure

Generated reports are A4 (595×842pt) with Helvetica font and include:

- **Header** — "LIFT SERVICE REPORT" + separator line
- **Metadata** — Job reference, date, engineer, job type (two-column layout)
- **Site** — Site name from worksheet
- **Work Carried Out** — Multi-line work description with word wrap
- **Footer** — Status (right-aligned) + "Photos attached separately"

PDFs are stored in Supabase Storage at `documents/{jobId}/report-{jobId}.pdf` and linked in the `documents` table. Re-generating a PDF for the same job overwrites the previous file (`upsert: true`).

