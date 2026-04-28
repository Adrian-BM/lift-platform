# Lift Service Platform — System Documentation

**Version:** MVP  
**Last updated:** April 2026  
**Prepared for:** Client review

---

## 1. Overview

The Lift Service Platform is a mobile-first web application that manages the full lifecycle of lift maintenance and service jobs — from creation through engineer sign-off to customer report delivery.

The system replaces manual paperwork and disconnected communication with a single, structured workflow shared across three audiences:

- **Operations (Admin):** creates jobs, assigns engineers, monitors progress, and manages the team
- **Engineers:** receive job assignments, complete service worksheets, upload evidence photos, and generate reports
- **Customers:** access their full service history, download official reports, and view site photos

The platform is built around three principles:

- **Simplicity** — the fewest possible steps to complete any task
- **Reliability** — clear job states, one authoritative report per job, no data ambiguity
- **Mobile-first** — designed for field use on phones and tablets, without compromising desktop usability

---

## 2. Core Features

### Role-Based Dashboards

Each user sees a dashboard tailored to their role. Admins see all jobs and controls for managing the team. Engineers see only their own assigned jobs and the tools to action them. Customers see a read-only service history for their account. There is no configuration required — the dashboard adapts automatically based on the logged-in user's role.

### Job Workflow System

Every job moves through a clear, linear lifecycle: **Assigned → In Progress → Completed**. Each transition is recorded with a timestamp. Admins can also return a completed job to an engineer when corrections or additional work are needed.

### Worksheet Editor

When an engineer opens a job, the worksheet appears directly inside the job card — no navigation required. The worksheet is a structured form capturing the engineer's name, site, job reference, and a description of work carried out. Fields are saved locally to the device as the engineer types, so progress is not lost if the session is interrupted.

### PDF Report Generation

From the worksheet, the engineer generates a PDF service report with a single click. The report is downloaded immediately to their device and simultaneously uploaded to cloud storage where it is linked to the job. If the upload fails, the engineer still has their downloaded copy — the download always completes first.

### Photo Upload

Engineers can upload photos directly from the worksheet as evidence of the work carried out. Photos are stored separately from the PDF report and are accessible to both the admin and the customer. There is no limit on the number of photos per job. Photo counts are displayed on each job card so admins can see at a glance which jobs have photographic evidence.

### Customer Portal

Customers have a clean service history view listing all jobs linked to their account. For each job they can see the job status, type, date, assigned engineer, and a summary of the work carried out. Where a report has been generated, they can view or download it directly. Photos from the service are displayed in a grid below each job record.

### Job Search and Filtering

The admin and engineer job list includes a search bar and quick-filter buttons for job status. Searching matches against job titles, engineer names, customer names, and job type simultaneously, making it fast to locate a specific job without scrolling through a long list.

---

## 3. User Roles and Capabilities

### Admin

Admins have full visibility and control across the entire platform.

- Create new jobs with a title, type, assigned engineer, and optional customer
- Assign engineers from a list of existing engineer profiles, or promote an unassigned user to engineer at the point of assignment
- Reassign engineers on any non-completed job
- Return a completed job to an engineer for corrections or additional work
- View all jobs regardless of status or engineer
- Open and review any worksheet, report, or photo set
- Search and filter across all jobs by status, engineer, or keyword

### Engineer

Engineers operate primarily in the field, often from a mobile device.

- View all jobs currently assigned to them
- Update job status: Assigned → In Progress → Completed
- Complete the worksheet for each job, with fields saved locally as they type
- Upload site photos as evidence of work carried out
- Generate and download the PDF service report, which is automatically uploaded and linked to the job
- Complete a job only after providing a written description of the work carried out

### Customer

Customers have read-only access to their own service history.

- View all jobs linked to their account, with current status, type, date, and engineer
- Read a plain-language summary of work carried out for each job
- Download the most recent service report
- Access previous reports where available
- View site photos uploaded by the engineer
- No ability to modify jobs, status, documents, or any other record

---

## 4. Workflow — End to End

The following describes a complete job from creation to customer access.

**1. Job creation.** The admin creates a job, giving it a descriptive title (for example, "Lift 2 – Annual Service"), selecting the job type, and assigning it to an engineer. A customer can be linked to the job at this point, or added later.

**2. Engineer assignment.** The engineer receives the job in their dashboard. It appears with an Assigned status, indicating it is ready to begin.

**3. Work begins.** The engineer marks the job as In Progress when they start. The timestamp is recorded automatically.

**4. Worksheet completion.** The engineer opens the worksheet inside the job card, fills in the site details and a description of the work carried out. The form auto-saves as they type.

**5. Photo upload.** The engineer uploads one or more photos from the job site directly from the worksheet. Photos are stored in cloud storage and linked to the job.

**6. PDF generation.** The engineer generates the service report. It downloads to their device immediately and is uploaded to the platform simultaneously.

**7. Job completion.** The engineer marks the job as Completed. The completion timestamp is recorded and the job moves to the completed state in the admin view.

**8. Customer access.** The customer logs in to their portal and sees the completed job in their service history. They can view the work summary, download the PDF report, and browse the site photos.

---

## 5. Data Model

The following describes the key entities in the system and how they relate to each other. No technical detail is required to understand this structure.

### Profiles

Every user in the system has a profile. A profile stores the user's name, email address, and role. The role determines what the user can see and do: admin, engineer, or customer. Users without a role assigned can be promoted to engineer by an admin at the point of job assignment.

### Jobs

A job is the central record in the system. Each job is linked to the engineer responsible for completing it and optionally to the customer it belongs to. A job carries a title, type (callout, repair, or service), current status, optional work notes, and timestamps for each stage of the workflow.

### Documents

A document record represents a generated PDF report. Each job has a maximum of one active document. Generating a new report for a job replaces the previous one, ensuring customers always access the most current version. The document stores the file name, its location in cloud storage, and the date it was created.

### Photos

Photo records are stored independently of the PDF report. Each photo is linked to a job and stores a reference to the image file in cloud storage. Photos accumulate per job — unlike documents, they are not replaced when new ones are uploaded. They are accessible to both admins and customers through the platform interface.

### Relationship Summary

```
Profiles (admin / engineer / customer)
    │
    └── Jobs (assigned to engineer, linked to customer)
            │
            ├── Documents  (one per job — the PDF service report)
            │
            └── Photos     (many per job — site evidence images)
```

---

## 6. Access Control

Access is enforced at the database level, not just in the interface. Users can only read or modify records they are authorised to access, regardless of the route they use to connect.

| Role | Jobs | Documents | Photos |
|---|---|---|---|
| Admin | Full access to all jobs | Full access | Full access |
| Engineer | Own assigned jobs only | Own jobs only | Own jobs only |
| Customer | Own jobs only (read-only) | Own jobs only (read-only) | Own jobs only (read-only) |

No user can access records belonging to another customer or another engineer. This is enforced server-side and cannot be bypassed through the application interface.

---

## 7. Key Design Decisions

**Photos are stored separately from PDFs.** Rather than embedding images into the generated report (which would make the file larger and the generation slower), photos are stored independently and presented alongside the report in the customer portal. This keeps the PDF clean and fast to generate while ensuring photographic evidence is always accessible.

**One report per job.** The system enforces a single active report per job. When an engineer generates a new PDF, it replaces the previous one. This eliminates the confusion of multiple draft versions and ensures customers always see a single authoritative document.

**Worksheet embedded inside the job card.** Opening a worksheet does not navigate away from the job list. The form expands inline within the job card, keeping the engineer's context intact. Clicking the same job again closes the worksheet; selecting a different job switches to that one.

**Simple, fast role management.** There is no separate user management screen. When an admin assigns a job to a user who has no role yet, the system automatically promotes them to engineer. This removes friction without requiring a dedicated administration flow.

**Local auto-save for worksheets.** Worksheet content is saved to the engineer's device as they type. If the session is interrupted — network loss, accidental tab close — the content is restored when they return to the same job. Nothing is lost before the PDF is generated.

**No complexity in the MVP.** Decisions throughout the build have prioritised getting the core workflow right over adding features. A clean, working loop — create job, complete work, deliver report — is more valuable at this stage than a feature-rich system with rough edges.

---

## 8. Technical Stack

The platform is a single-page web application, accessible from any modern browser on desktop or mobile. No app installation is required.

| Layer | Technology |
|---|---|
| Frontend | React (TypeScript) |
| Authentication | Supabase Auth |
| Database | Supabase (PostgreSQL) |
| File Storage | Supabase Storage |
| PDF Generation | In-browser (pdf-lib) |
| Hosting | Vite build, deployable to any static host |

**Storage buckets:**
- `documents` — generated PDF service reports, one per job
- `photos` — site photos uploaded by engineers, many per job

PDF reports are generated entirely in the browser by the engineer's device. No server-side processing is required for report creation.

---

## 9. Current Scope (MVP)

### What is included

- Full job lifecycle management (create, assign, progress, complete, return)
- Role-based dashboards for admin, engineer, and customer
- Inline worksheet editor with local auto-save
- In-browser PDF report generation and cloud upload
- Photo upload with per-job storage and customer-facing display
- Customer service history portal with report download and photo viewer
- Job search and status filtering
- Automatic role promotion for unassigned users
- Row-level security enforced at the database layer

### What is intentionally not included yet

- **User management interface** — admins cannot create, edit, or deactivate user accounts from within the platform. User accounts are managed directly in the authentication system.
- **Email notifications** — the platform does not send automated emails when jobs are created, updated, or completed.
- **Customer organisation accounts** — each customer is an individual user. There is no concept of a company with multiple staff members sharing one account.
- **Structured job data** — there are no fields for site address, equipment serial numbers, inspection checklists, or component-level records.
- **Report customisation** — the PDF layout is fixed. There is no support for company branding, logo placement, or configurable sections.
- **Admin analytics** — there is no summary dashboard showing job volumes, engineer workload, completion rates, or trends over time.
- **Audit trail** — status changes, reassignments, and report generations are timestamped on the job record but there is no full chronological event log per job.

---

## 10. Potential Next Steps

The following improvements are well-aligned with the direction of the product and represent realistic next phases of development.

**Customer organisations.** Allow multiple users to belong to a single customer account so that a facilities manager and a site contact can both access the same service history without sharing login credentials.

**Automated notifications.** Send emails to engineers when a job is assigned to them, and to customers when a report becomes available. This removes the need for manual communication outside the platform.

**Structured job and site data.** Add dedicated fields for site address, lift type, equipment reference number, and inspection checklist items. This would enrich both the on-site worksheet and the generated PDF report.

**Report customisation.** Support for a company logo and colour scheme on generated reports, and the ability to configure which sections appear.

**Admin analytics dashboard.** A summary view showing open jobs, overdue work, engineer workload distribution, and recent completions — giving operations a real-time picture without drilling into individual job records.

**Photo enhancements.** Full-screen photo viewer, zoom, and a lightbox-style gallery in the customer portal.

**Audit trail.** A full chronological log of events per job — status changes, reassignments, report generations — visible to admins for accountability and dispute resolution.

---

*This document reflects the current state of the MVP build. All described behaviour is implemented and functional.*
