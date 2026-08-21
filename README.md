# School Timetable Generator

A full-stack web application for automated school timetable generation with conflict detection, manual editing, and export capabilities. Built as coursework for Web Development Technologies.

**Repo:** https://github.com/R25TEK/school-timetable-generator

## Features

- **Admin CRUD** — manage Teachers, Subjects, Classes, Rooms, Time Slots, and Teacher Availability through a tabbed admin panel
- **Auto-generate** — constraint-based greedy scheduler with backtracking places all subject-hours into valid slots
- **Manual edit** — click any timetable cell to add/move/delete entries with real-time conflict warnings
- **Conflict rules** enforced at both DB level (UNIQUE constraints) and client-side (instant feedback):
  1. Teacher cannot teach two classes in the same time slot
  2. Class cannot have two subjects in the same time slot
  3. Room cannot host two classes in the same time slot
  4. Teacher cannot be scheduled in an unavailable slot
  5. Subject weekly hours must match the requirement exactly
- **Views** — Master timetable, Per-Class, Per-Teacher (with filter dropdowns)
- **Export** — PDF (jsPDF + autoTable), CSV (UTF-8 BOM for Excel), and print-friendly view
- **Responsive** — works on mobile (viewing) and desktop (admin editing)
- **WHY comments** throughout code for live presentation walkthrough

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 19 + Vite + Tailwind CSS |
| Backend | Plain PHP 8 REST API (PDO) |
| Database | MariaDB 10.4 (via XAMPP, port 3307) |
| Auth | Session-based admin login (`$_SESSION`) |
| PDF Export | jsPDF + jspdf-autotable (client-side) |
| Dev Server | Vite proxy (`/api` → PHP on port 8000) |

## Prerequisites

- **Node.js** 18+ and npm
- **PHP** 8+ with PDO MySQL extension (XAMPP recommended)
- **MariaDB** 10.4+ (included with XAMPP)

## Setup

### 0. Clone

```bash
git clone https://github.com/R25TEK/school-timetable-generator.git
cd school-timetable-generator
```

### 1. Database (MariaDB on port 3307)

XAMPP's MariaDB runs on port 3307 by default. Create a custom config if needed:

```bash
# Create C:\xampp\mysql\bin\my_custom.cnf with:
[mysqld]
port=3307
```

Then start MariaDB from XAMPP Control Panel. Import the schema and seed data:

```bash
mysql -u root -P 3307 < database/schema.sql
mysql -u root -P 3307 < database/seed.sql
```

This creates the `timetable` database with all tables and seed data:
- 6 rooms, 6 classes, 8 teachers, 12 subjects (each 3 weekly hours)
- 40 time slots (8 periods × 5 days)
- Teacher-subject assignments and availability blocks

### 2. Backend (PHP on port 8000)

```bash
# Using XAMPP's PHP
C:\xampp\php\php.exe -S localhost:8000 -t backend

# Or using system PHP
php -S localhost:8000 -t backend
```

### 3. Frontend (Vite on port 5173)

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173** in your browser.

### 4. Login

- Username: `admin`
- Password: `admin`

## Project Structure

```
group 16/
├── frontend/                    React app (Vite + Tailwind)
│   ├── src/
│   │   ├── api/client.js        Fetch wrapper with credentials + error handling
│   │   ├── components/
│   │   │   ├── DataTable.jsx    Generic CRUD table with Edit/Delete
│   │   │   ├── EntityForm.jsx   Generic add/edit modal with dynamic fields
│   │   │   ├── TeachersManager.jsx    Teacher CRUD + subject assignment modal
│   │   │   ├── AvailabilityManager.jsx 5×8 slot toggle grid
│   │   │   ├── EditEntryModal.jsx      Manual entry with live conflict checking
│   │   │   └── TimetableGrid.jsx       Color-coded 8×5 CSS grid
│   │   ├── pages/
│   │   │   ├── Login.jsx        Session login form
│   │   │   ├── Admin.jsx        Tabbed CRUD panel (6 entity types)
│   │   │   └── Timetable.jsx    Views + export bar + edit modal
│   │   └── utils/
│   │       ├── conflicts.js     Client-side conflict rules (mirrors DB)
│   │       ├── colors.js        Stable HSL color hash per subject
│   │       ├── constants.js     DAYS, PERIODS arrays
│   │       └── export.js        PDF/CSV/print utilities
│   ├── vite.config.js           Proxy /api → PHP backend
│   ├── tailwind.config.js       Content paths for Tailwind
│   └── index.css                Tailwind directives + grid styles + print CSS
├── backend/                     PHP REST API
│   ├── api/
│   │   ├── login.php            POST — session login
│   │   ├── logout.php           POST — session destroy
│   │   ├── me.php               GET — current user
│   │   ├── teachers.php         GET/POST/PUT/DELETE — teacher CRUD
│   │   ├── subjects.php         GET/POST/PUT/DELETE — subject CRUD
│   │   ├── classes.php          GET/POST/PUT/DELETE — class CRUD
│   │   ├── rooms.php            GET/POST/PUT/DELETE — room CRUD
│   │   ├── time_slots.php       GET/POST/PUT/DELETE — time slot CRUD
│   │   ├── teacher_subject.php  POST/DELETE — assign/unassign subjects
│   │   ├── teacher_avail.php    GET/POST/DELETE — block/unblock availability
│   │   ├── generate.php         POST — run scheduler (transactional)
│   │   └── timetable.php        GET/POST/PUT/DELETE — entries + manual edit
│   └── includes/
│       ├── db.php               PDO bootstrap (127.0.0.1:3307, single connection)
│       ├── auth.php             Session guard (require_login)
│       ├── helpers.php          JSON-in/out helpers (read_input, respond, error_out)
│       └── scheduler.php        Greedy + backtracking scheduler class
├── database/
│   ├── schema.sql               CREATE DATABASE + 9 tables (idempotent)
│   ├── seed.sql                 Sample data (40 slots, 12 subjects, 8 teachers)
│   └── README.md                Database documentation
├── .gitignore                   node_modules, dist, logs, test artifacts
└── README.md                    This file
```

## The Scheduling Algorithm

The timetable is generated by `scheduler.php` using a **greedy placement with backtracking**:

### Step 1 — Load data
Fetches all classes, subjects, teachers, assignments, availability, and existing entries from the database.

### Step 2 — Build work list
Each subject's `weekly_hours` is expanded into individual work items. A subject needing 3 hours creates 3 items, each representing one slot to fill.

### Step 3 — Sort by difficulty
Work items are sorted: **most hours first**, then **fewest eligible teachers first**. This ensures the hardest-to-place subjects get slots while the timetable is still open.

### Step 4 — Greedy placement
For each work item:
1. Find eligible teachers (assigned to that subject)
2. Scan all 40 time slots in order (Mon P1 → Fri P8)
3. Place in the first slot where **teacher free + class free + room free + teacher available**
4. Record the placement and mark that teacher/class/room as busy for that slot

### Step 5 — Backtracking
If teacher A can't find a slot, try teacher B, then teacher C. If no teacher works, the subject is flagged as unscheduled with the reason.

### Step 6 — Report
After all items are processed, the result shows:
- `placed`: number of successfully scheduled entries
- `unplaced`: list of subjects that couldn't be scheduled, with reason
- `violations`: any constraint violations detected

### Worked Example
With the seed data: 12 subjects × 3 hours = 36 work items. 40 time slots available. Each class has a unique room, eliminating room contention. With 2 eligible teachers per subject and only 13 blocked slots across all teachers, the scheduler reliably places all 36/36 entries with zero double-bookings.

## Conflict Detection

Both the backend (DB UNIQUE constraints + scheduler validation) and frontend (client-side `conflicts.js`) enforce the same 5 rules:

| Rule | Description | Enforced At |
|------|-------------|-------------|
| 1 | Teacher double-booking | DB UNIQUE + client check |
| 2 | Class double-booking | DB UNIQUE + client check |
| 3 | Room double-booking | DB UNIQUE + client check |
| 4 | Teacher availability | Scheduler check + client check |
| 5 | Weekly hour count | Scheduler check + client check |

The client-side checks provide instant feedback during manual editing (red banner + disabled Save button), while the server re-validates on save as the final defense.

## API Endpoints

All endpoints return JSON. Auth endpoints use session cookies (`withCredentials: true`).

| Endpoint | Methods | Description |
|----------|---------|-------------|
| `/api/login.php` | POST | Login (session-based, no hashing for coursework simplicity) |
| `/api/logout.php` | POST | Logout (destroys session) |
| `/api/me.php` | GET | Current user info from session |
| `/api/teachers.php` | GET/POST/PUT/DELETE | Teacher CRUD (returns subject_ids/subject_names arrays) |
| `/api/subjects.php` | GET/POST/PUT/DELETE | Subject CRUD (joins class_name) |
| `/api/classes.php` | GET/POST/PUT/DELETE | Class CRUD (joins room_name) |
| `/api/rooms.php` | GET/POST/PUT/DELETE | Room CRUD |
| `/api/time_slots.php` | GET/POST/PUT/DELETE | Time slot CRUD (validates day 1-5, period 1-8) |
| `/api/teacher_subject.php` | POST/DELETE | Assign/unassign subjects (idempotent ON DUPLICATE KEY) |
| `/api/teacher_avail.php` | GET/POST/DELETE | Block/unblock teacher availability |
| `/api/timetable.php` | GET/POST/PUT/DELETE | Timetable entries (409 on UNIQUE violation) |
| `/api/generate.php` | POST | Auto-generate timetable (transactional: begin → clear → place → commit) |

**Total: 15 API endpoints, all tested and passing.**

## Development Notes

- **Port 3307**: MariaDB runs on 3307 (not default 3306) to avoid conflicts with MySQL 8.0
- **Vite proxy**: Frontend dev server proxies `/api/*` to `http://localhost:8000` — no CORS issues
- **Session auth**: PHP native `$_SESSION` with `session_start()` — no JWT overhead
- **FK violation handling**: `teacher_subject.php` and `teacher_avail.php` catch PDOException on FK violations and return clean 409 JSON instead of raw PHP fatal errors
- **Idempotent schema**: `schema.sql` uses DROP IF EXISTS in FK-safe order for clean re-imports
- **Sparse availability**: Only blocked slots stored in `teacher_avail` — teachers are available by default

## Git History

```
780886c fix: update DB port to 3307 for XAMPP MariaDB
4af0a5e docs: add README and gitignore
d9d5f7b feat: add PDF, CSV export and print view
06e98aa feat: add manual edit with real-time conflict checking
6267b2f feat: add timetable views and generate UI
3467a7c feat: add React admin UI with login and CRUD
f4161a4 feat: add greedy timetable scheduler with backtracking
127ab29 feat: add CRUD API for all core entities
9c9c280 feat: add PHP session auth and PDO bootstrap
c7fe392 feat: add MySQL schema and seed data
05bf28d Add timetable generator implementation plan
6861393 Add timetable generator design spec
```
