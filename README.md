# Lift Service Platform

A web app for managing lift maintenance jobs. Built for lift service companies that still use paper job sheets and want a simple digital way to manage their work.

The admin creates jobs, engineers fill a digital worksheet on site, a PDF report is generated automatically, and the customer can download it from their own login. No emails, no printing, no manual steps.

---

## What This Solves

- Clear job tracking from assignment to completion
- No more paper job sheets or handwritten reports
- Engineers fill in and complete the report directly on site
- Customers can access their service reports without asking for them
- Everything is stored in one place and easy to find

---

## How It Works

The workflow is simple:

```
Admin creates job → Engineer fills worksheet → PDF is generated → Customer downloads report
```

1. **Admin** creates a job, picks an engineer, and links it to a customer if needed
2. **Engineer** opens the job, fills in the site and work details, adds photos, and marks the job as complete
3. A PDF service report is created in the browser and saved automatically
4. **Customer** logs in and downloads the report from their service history

---

## Why This Is Useful

- Replaces paper job sheets with a digital form that works on any device
- Reports are sent to the customer automatically — no manual sending needed
- No lost paperwork — all jobs, reports, and photos are saved and linked together
- Everything is accessible in one place, for all three roles

---

## What Each Role Can Do

### Admin
- Create jobs and assign them to engineers
- Link jobs to customer accounts
- Reassign engineers on open jobs
- Send a completed job back to an engineer if needed
- See all jobs and their current status in one place

### Engineer
- See jobs assigned to them
- Fill in the worksheet (site name, work done)
- Add up to 10 photos per job
- Complete the job and generate the report directly on site
- Move the job through: Assigned → In Progress → Completed

### Customer
- See their full service history
- View job details: date, engineer, type, status
- Download the PDF report for each job without needing to ask for it
- See photos from the job

---

## Tech Stack

| | |
|---|---|
| Frontend | React 19 + TypeScript + Vite |
| Styling | Tailwind CSS v4 |
| Auth + Database | Supabase (PostgreSQL + RLS) |
| File Storage | Supabase Storage |
| PDF generation | pdf-lib (runs in the browser) |
| Notifications | react-hot-toast |

---

## Project Structure

```
src/
├── App.tsx                  # Login, session, role-based routing
├── main.tsx
├── index.css
│
├── lib/
│   ├── supabase.ts          # Supabase client
│   ├── profile.ts           # getProfile()
│   ├── jobs.ts              # Job CRUD, engineers, customers
│   ├── documents.ts         # PDF upload and retrieval
│   └── photos.ts            # Photo upload, delete, counts
│
└── components/
    ├── Jobs.tsx             # Job list and actions (admin + engineer)
    ├── PdfEditor.tsx        # Worksheet form, photos, PDF export
    ├── PhotoGrid.tsx        # Photo grid with delete and reorder
    └── CustomerPortal.tsx   # Service history for customers
```

---

## Database Schema

### `profiles`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid | References `auth.users` |
| `email` | text | |
| `name` | text | Optional |
| `role` | text | `admin` \| `engineer` \| `customer` |

### `jobs`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid | Primary key |
| `title` | text | |
| `type` | text | `callout` \| `repair` \| `service` |
| `status` | text | `assigned` \| `in_progress` \| `completed` |
| `engineer_id` | uuid | References `profiles(id)` |
| `customer_id` | uuid | Optional |
| `notes` | text | Work description, added on completion |
| `created_at` | timestamptz | |
| `started_at` | timestamptz | Set when status → `in_progress` |
| `completed_at` | timestamptz | Set when status → `completed` |

### `documents`

One report per job. Re-generating a report overwrites the previous one.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid | |
| `job_id` | uuid | `on delete cascade` |
| `file_name` | text | `report-{jobId}.pdf` |
| `storage_path` | text | `{jobId}/{fileName}` |
| `created_at` | timestamptz | |

### `photos`

Up to 10 per job, ordered newest first.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid | |
| `job_id` | uuid | `on delete cascade` |
| `storage_path` | text | `{jobId}/{uuid}.jpg` |
| `created_at` | timestamptz | |

---

## Supabase Setup

### 1. Create the tables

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

### 2. Set up row-level security

Each user can only see and change the data they are allowed to. This is enforced at the database level.

```sql
-- Profiles
alter table profiles enable row level security;

create policy "Users can read all profiles"
  on profiles for select to authenticated using (true);

create policy "Admins can update profiles"
  on profiles for update
  using (exists (select 1 from profiles where id = auth.uid() and role = 'admin'));

-- Jobs
alter table jobs enable row level security;

create policy "Admins can manage all jobs"
  on jobs for all
  using (exists (select 1 from profiles where id = auth.uid() and role = 'admin'));

create policy "Engineers can view and update assigned jobs"
  on jobs for all using (engineer_id = auth.uid());

create policy "Customers can view their jobs"
  on jobs for select using (customer_id = auth.uid());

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

### 3. Create storage buckets

Both buckets need to be **public** so that download links work.

```sql
-- documents bucket
update storage.buckets set public = true where name = 'documents';

create policy "Authenticated users can upload documents"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'documents');

-- photos bucket
update storage.buckets set public = true where name = 'photos';

create policy "Authenticated users can upload photos"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'photos');

create policy "Authenticated users can delete photos"
  on storage.objects for delete to authenticated
  using (bucket_id = 'photos');
```

> **Important:** Storage policies must use `to authenticated`, not `to public`. If you get a `403` when uploading or deleting, this is almost always the reason.

---

## Environment Variables

Create a `.env` file in the project root:

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

You can find both values in your Supabase project under **Settings → API**.

---

## Running Locally

```bash
npm install

cp .env.example .env
# Fill in your Supabase URL and anon key

# Run the Supabase migrations first (see above)

npm run dev
```

App runs at `http://localhost:5173`.

---

## Creating Users

There is no sign-up page. Users are created manually.

1. Go to **Supabase → Authentication → Users → Invite User**
2. Open **Table Editor → profiles**, find the new user, and set their `role` to `admin`, `engineer`, or `customer`

Customers only see jobs that an admin has linked to their account. If nothing is linked, the portal is empty.

> Users with no role set appear as "Unassigned" in the engineer dropdown. When an admin assigns them to a job, their role is automatically set to `engineer`.

---

## Design Decisions

These are the main choices made to keep the project simple and working.

| Decision | Why |
|---|---|
| Supabase for everything | One tool handles auth, database, and file storage. No custom backend needed. |
| Access control in the database | RLS policies mean the app can't accidentally expose data from the wrong user, even if there's a bug in the frontend code. |
| No global state library | The app is simple enough that `useState` and `useRef` are enough. Adding Redux or Zustand would be unnecessary. |
| Worksheet saved in localStorage | Keeps the form data between page reloads without needing a round-trip to the server. Good enough for MVP use. |
| PDF generated in the browser | No server or cloud function needed. The user's browser does the work and the file uploads automatically. |

---

## Deployment

The app is deployed on **Vercel**.

```
Build command:    npm run build
Output directory: dist
Node version:     18+
```

Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in **Vercel → Project Settings → Environment Variables**.

---

## What Is Not Included Yet

- No UI for managing users — everything is done manually in Supabase
- Worksheet data is saved in the browser only — it does not sync between devices
- No history of status changes — you can see the current status but not who changed it or when
- No offline mode — the app needs an internet connection to work

---

## Things That Could Be Added Later

- User invite and role management inside the app
- Save worksheet data to the database instead of localStorage
- A log of status changes and reassignments
- Email alerts when a job is assigned or completed
- Support for multiple companies or sites
