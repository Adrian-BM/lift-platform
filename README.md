# Lift Service Platform

A mobile-first web application for managing lift service jobs, engineer worksheets, and customer document access.

---

## Why This Exists

Lift service companies traditionally rely on paper-based workflows — handwritten job sheets, printed reports, and manual filing. This platform replaces that process with a lightweight digital system that provides:

- **Traceability** — every job, status change, and report is recorded and timestamped
- **Accountability** — engineers are assigned and tracked per job
- **Speed** — worksheets are filled on-device and PDFs are generated and stored instantly
- **Customer access** — clients can download their service reports without any manual distribution

This is an MVP, built for operational simplicity over architectural complexity.

---

## Overview

Three-role platform:

| Role | Capabilities |
|---|---|
| **Admin** | Create and assign jobs, reassign engineers, manage workflow, access all worksheets |
| **Engineer** | View assigned jobs, update job status, fill worksheets, upload photos, generate PDFs |
| **Customer** | View service history, download generated service reports |

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19 + TypeScript + Vite |
| Styling | Tailwind CSS v4 |
| Auth + Database | Supabase (PostgreSQL + Auth) |
| Storage | Supabase Storage (`documents` + `photos` buckets) |
| PDF generation | pdf-lib (client-side, in-browser) |
| Notifications | react-hot-toast |
| Font | Google Sans (Google Fonts) |

---

## Features

- **Role-based auth** — Email/password login; role assigned in `profiles` table
- **Job workflow** — `assigned → in_progress → completed`; admin can return completed jobs to engineer
- **Engineer reassignment** — Admin can reassign any non-completed job to a different engineer
- **Worksheet editor** — Form-based field editor with fields pre-populated from job data; auto-saved to `localStorage` per job
- **PDF generation** — Generates a structured A4 service report; downloads immediately and uploads to Supabase Storage
- **Photo uploads** — Engineers can attach up to 10 photos per job; supports preview before upload, delete, and drag-to-reorder
- **Customer portal** — Customers see their service history with file name, date, and direct PDF download per document
- **Filtering** — Job list supports text search and quick-filter pills by status

---

## Project Structure

```
src/
├── App.tsx                  # Auth shell, role-based routing
├── main.tsx                 # Entry point
├── index.css                # Global styles (Google Sans, transitions)
│
├── lib/
│   ├── supabase.ts          # Supabase client initialisation
│   ├── profile.ts           # getProfile()
│   ├── jobs.ts              # Job CRUD, getEngineers, getCustomers, assignRole
│   ├── documents.ts         # uploadPdf, getDocuments
│   └── photos.ts            # getPhotos, uploadPhoto, deletePhoto, getPhotoCounts
│
└── components/
    ├── Jobs.tsx             # Job list + create form (admin/engineer views)
    ├── PdfEditor.tsx        # Worksheet form editor + PDF export + photo management
    ├── PhotoGrid.tsx        # Photo grid with delete overlay and drag-to-reorder
    └── CustomerPortal.tsx   # Service history + PDF download links
```

---

## Database Schema

### `profiles`

Automatically populated on sign-up via a Supabase trigger. Role must be set manually after account creation.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid | References `auth.users` |
| `email` | text | |
| `name` | text | Nullable |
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

One document per job, enforced by upsert on `job_id`.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid | Primary key |
| `job_id` | uuid | References `jobs(id) on delete cascade` |
| `file_name` | text | e.g. `report-{jobId}.pdf` |
| `storage_path` | text | Path in `documents` bucket: `{jobId}/{fileName}` |
| `created_at` | timestamptz | |

### `photos`

Up to 10 photos per job, ordered by `created_at` descending.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid | Primary key |
| `job_id` | uuid | References `jobs(id) on delete cascade` |
| `storage_path` | text | Path in `photos` bucket: `{jobId}/{uuid}.jpg` |
| `created_at` | timestamptz | |

---

## Supabase Setup

### 1. Run migrations

```sql
create table profiles (
  id uuid primary key references auth.users(id),
  email text,
  name text,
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

create table photos (
  id uuid primary key default gen_random_uuid(),
  job_id uuid references jobs(id) on delete cascade not null,
  storage_path text not null,
  created_at timestamptz default now()
);
```

### 2. Enable RLS and create policies

```sql
-- Profiles
alter table profiles enable row level security;

create policy "Users can read all profiles"
  on profiles for select
  to authenticated
  using (true);

create policy "Admins can update profiles"
  on profiles for update
  using (exists (select 1 from profiles where id = auth.uid() and role = 'admin'));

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

-- Photos
alter table photos enable row level security;

create policy "Admins can manage all photos"
  on photos for all
  using (exists (select 1 from profiles where id = auth.uid() and role = 'admin'));

create policy "Engineers can manage their job photos"
  on photos for all
  using (exists (
    select 1 from jobs where jobs.id = photos.job_id and jobs.engineer_id = auth.uid()
  ));

create policy "Customers can view their job photos"
  on photos for select
  using (exists (
    select 1 from jobs where jobs.id = photos.job_id and jobs.customer_id = auth.uid()
  ));
```

### 3. Storage buckets

#### `documents` bucket (public)

Required for customer PDF download links.

```sql
update storage.buckets set public = true where name = 'documents';

create policy "Authenticated users can upload documents"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'documents');
```

#### `photos` bucket (public)

Required for photo display in the customer portal.

```sql
update storage.buckets set public = true where name = 'photos';

create policy "Authenticated users can upload photos"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'photos');

create policy "Authenticated users can delete photos"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'photos');
```

> **RLS note:** Storage upload/delete policies must use `to authenticated` (not `to public`). A `403` error on upload or delete almost always means the storage policy is missing or incorrectly scoped.

---

## Environment Variables

Create a `.env` file in the project root:

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

Both values are found in your Supabase project under **Settings → API**.

---

## Getting Started

```bash
# 1. Clone the repository
git clone <repo-url>
cd lift-poc

# 2. Install dependencies
npm install

# 3. Configure environment variables
cp .env.example .env
# Edit .env with your Supabase URL and anon key

# 4. Set up Supabase
#    - Create a new Supabase project
#    - Run the SQL migrations (see "Supabase Setup" above)
#    - Enable RLS policies
#    - Create storage buckets: documents (public) + photos (public)

# 5. Create users
#    - Use Supabase Auth → Users → Add User to create accounts
#    - After creation, set the role in Table Editor → profiles

# 6. Run the dev server
npm run dev
```

App runs at `http://localhost:5173`.

---

## User Setup

Users are created manually via the Supabase dashboard (no self-registration UI).

1. Go to **Authentication → Users → Add User**
2. Open **Table Editor → profiles** and set `role` to one of: `admin`, `engineer`, `customer`

Customers must be assigned to a job by an admin (via the customer dropdown in the New Job form) before they can see anything in the portal.

> Profiles with no recognised role are treated as unassigned and appear in a separate group in the engineer assignment dropdown. Assigning them to a job automatically promotes their role to `engineer`.

---

## PDF Report Structure

Generated reports are A4 (595×842pt) with Helvetica font and include:

- **Header** — "LIFT SERVICE REPORT" + separator line
- **Metadata** — Job reference, date, engineer, job type (two-column layout)
- **Site** — Site name from worksheet
- **Work Carried Out** — Multi-line work description with word wrap
- **Footer** — Job status (right-aligned) + note that photos are available in the portal

PDFs are stored in Supabase Storage at `documents/{jobId}/report-{jobId}.pdf` and linked in the `documents` table. Re-generating a PDF for the same job overwrites the previous file (`upsert: true`).

---

## Architecture Decisions

| Decision | Rationale |
|---|---|
| Supabase as full backend | Auth, database, and storage in one service — no custom server needed for MVP |
| No Node.js backend | Deferred to keep the stack minimal; Supabase RLS handles data security at the DB layer |
| Client-side PDF generation | `pdf-lib` runs in the browser — no server-side rendering or Lambda required |
| No global state library | React `useState`/`useRef` is sufficient for this scope; no Redux or Zustand added |
| `localStorage` for worksheets | Avoids a separate `worksheets` table; acceptable for MVP with single-device usage |
| No custom drag library | HTML5 Drag and Drop API is sufficient for photo reordering without adding a dependency |

---

## Deployment

The app is deployed on **Vercel**.

| Setting | Value |
|---|---|
| Build command | `npm run build` |
| Output directory | `dist` |
| Node version | 18+ |

**Environment variables required in Vercel:**

```
VITE_SUPABASE_URL
VITE_SUPABASE_ANON_KEY
```

Set these under **Project Settings → Environment Variables** in the Vercel dashboard.

---

## Known Limitations (MVP)

- **No user management UI** — users are created and roles are assigned manually via the Supabase dashboard
- **No audit log** — status changes and reassignments are not tracked historically
- **Worksheet stored in localStorage** — data is device-specific and not synced across sessions or devices
- **Limited error handling** — most errors surface as toasts without structured recovery flows
- **No offline support** — requires an active internet connection; no service worker or local sync

---

## Future Improvements

- Role management UI (invite users, assign roles from within the app)
- Audit log for job status changes and engineer reassignments
- Improved mobile UX (bottom navigation, swipe gestures)
- Worksheet persistence in the database (replace localStorage)
- Offline support with background sync
- Email notifications on job assignment or status change
- Multi-language support
