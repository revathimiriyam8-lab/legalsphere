# LegalSphere — Legal Practice Management

LegalSphere is a legal practice management platform built with TypeScript, Express, React, and Vite. It helps legal professionals organize clients, cases, matters, documents, hearings, tasks, deadlines, time entries, invoices, and law firm operations.

## Features

- **Legal Dashboard:** Monitor active cases, clients, upcoming hearings, tasks, and invoices.
- **Client Management:** Create and maintain individual and organizational client profiles with interaction logs.
- **Case Management:** Organize legal matters, case references, practice areas, priorities, timelines, and assigned lawyers.
- **Document Management:** Upload, categorize, version, organize, and download case-related documents.
- **Hearing & Calendar Management:** Schedule court hearings, appointments, and important deadlines, and maintain hearing records.
- **Task Management:** Assign tasks, monitor progress, and manage deadlines.
- **Time Tracking:** Record billable and non-billable hours associated with cases.
- **Billing and Invoices:** Generate invoices, calculate fees, and record payments.
- **Legal Team Management:** Manage lawyers, paralegals, office staff, and assignments.
- **Reports and Analytics:** Analyze case status, team workload, billable hours, and revenue.
- **Data Export:** Export records in CSV and JSON formats.
- **Role-Based Access:** Separate Administrator, Lawyer, Paralegal, and Office Staff access (with demo login support).

## Technology Stack

- **Backend:** Node.js, TypeScript, Express, Multer
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, Recharts, Lucide Icons
- **Storage:** Local JSON File Storage (`data/`) & Local File Uploads (`uploads/`)

## Storage

LegalSphere uses local JSON files in `data/` for storing user accounts, client profiles, cases, tasks, hearing schedules, time entries, invoices, activities, and firm settings.

Uploaded documents are stored locally in `uploads/`.

No external database or API keys are required to run the core application.

## Installation & Running Locally

**Prerequisites:** Node.js (v20+ recommended)

1. Navigate to the project directory:

```bash
cd legalsphere
```

2. Install dependencies:

```bash
npm install
```

3. Run the development server:

```bash
npm run dev
