# School Timetable Generator — Design Specification

**Date:** 2026-08-12
**Course:** Web Development Technologies (group coursework)
**Status:** Approved by group

---

## 1. Goal

A web app that lets an admin manage school data (teachers, subjects, classes, rooms, time slots) and **auto-generate a timetable** that respects hard conflict rules, with manual editing, export (PDF/CSV), and print-friendly views.

Must demonstrate: HTML, JavaScript (React), PHP, MySQL, and a web framework (React). Code must be **readable and explainable** — the group walks through the scheduling logic live during presentation, so every constraint check carries a WHY comment.

## 2. Tech Stack (decided)

| Layer | Choice | Why |
|---|---|---|
| Frontend | React + Vite + Tailwind CSS | Course requires a framework; Tailwind for speed |
| Backend | Plain PHP REST API (no framework), PDO prepared statements | Easier to explain than a framework |
| Database | MySQL 8.4 (existing install) | — |
| Auth | Session-based admin login (username/password) | Simple, sufficient |
| PDF export | jsPDF (client-side) | No Composer dependency; layout code visible in frontend |
| CSV export | Generated in browser | Same reason |
| Server | XAMPP Apache + PHP (XAMPP MySQL unused — keep existing MySQL 8.4 on port 3306) | Avoids MySQL port conflict |

## 3. Architecture

Three-tier: React SPA (Vite, port 5173) → PHP REST API → MySQL.

- Vite dev-server proxies `/api` → PHP built-in server (port 8000) or Apache.
- Auth via `$_SESSION`; React sends `withCredentials: true`. No tokens — keeps it explainable.

```
/frontend   React app (Vite + Tailwind)
/backend    Plain PHP REST API
/database   schema.sql + seed data
README.md   Setup + algorithm explanation
```

## 4. Data Model (normalized)

Seven tables:

```
teachers          id, name, email, max_hours_per_week
subjects          id, name, code, weekly_hours, class_id
classes           id, name, room_id
rooms             id, name, capacity
time_slots        id, day_of_week(1-5 Mon..Fri), period_number, start_time, end_time
teacher_subject   teacher_id, subject_id            -- many-to-many: who can teach what
teacher_avail     teacher_id, time_slot_id          -- slots a teacher is NOT available (sparse)
timetable_entries id, class_id, subject_id, teacher_id, room_id, time_slot_id
```

**Key decisions:**
- **Availability stored sparsely** — only blocked slots. Free = absence from table.
- **DB UNIQUE constraints** on `(teacher, slot)`, `(class, slot)`, `(room, slot)` in `timetable_entries` — last line of defense against double-booking, and a good demo point.
- `time_slots` has `period_number` → natural sort "Period 1 Monday" → "Period 8 Friday", no time parsing.
- **Class has one fixed room** (per prompt "assigned classroom(s)"). Generation assigns only that room.
- Seed data: 8 teachers, 12 subjects, 6 classes, 6 rooms, 8 periods × 5 days (40 slots).

## 5. Scheduling Algorithm (backend, greedy + backtracking)

Lives in `backend/api/generate.php`. Single source of truth.

1. Build work list: every `(class, subject)` → `weekly_hours` slots to fill.
2. **Sort work by difficulty:** most hours first, then rarest eligible teacher (fewest teachers assigned to that subject) first.
3. For each work item:
   - Eligible teachers = assigned the subject AND available in the candidate slot.
   - Walk slots in order (Mon P1 → Fri P8).
   - Pick first slot where **teacher free + class free + room free + teacher available**.
   - Place entry; mark teacher/class/room busy for that slot.
4. If a subject can't fit with the primary teacher → **backtrack**: try next teacher, then next slot.
5. Anything still unplaced → **unscheduled report** with reason (no teacher assigned / no free slot / hour mismatch).
6. Validate result against the 5 conflict rules before persisting; return violations if any.

## 6. Conflict Rules (core logic — heavily commented)

1. Teacher not in two places in same slot.
2. Class not in two subjects same slot.
3. Room not hosting two classes same slot.
4. Teacher not scheduled in an unavailable slot.
5. Subject weekly hours match requirement exactly (no over/under scheduling).

Optional stretch (skip unless time permits): no teacher > N consecutive periods without break.

## 7. UI Pages

| Page | Content |
|---|---|
| Login | username/password form |
| Admin | tabbed CRUD: Classes, Subjects, Teachers (+subject assignment), Rooms, Time Slots, Teacher Availability |
| Timetable | tabs: Master grid / Per-class / Per-teacher. Color-coded cells by subject |
| Generate | button + loading state → success or unscheduled-report modal |
| Manual edit | click cell → dialog to pick subject/teacher/room → real-time conflict check (red highlight + message) |
| Export | PDF (jsPDF) + CSV per view; `print:` Tailwind variant for clean printing |

**Real-time conflict checking during manual edit happens client-side** (same 5 rules mirrored in a shared frontend util) — instant feedback, no round-trip. Backend re-validates on save.

## 8. Error Handling & UX

- API: HTTP status codes + `{ error: message }` JSON.
- React: inline error messages, loading spinners on generate.
- Responsive: mobile view for viewing, desktop for admin editing.

## 9. Build Order

1. Database schema + seed data
2. PHP auth + CRUD API
3. Admin CRUD UI
4. Generation algorithm + UI
5. Manual edit + client conflict checks
6. Views + PDF/CSV export + print styles
7. README (setup + algorithm walkthrough)

## 10. Verification

- `schema.sql` imports clean into MySQL 8.4.
- Curl the API endpoints against the live PHP server.
- Real-time conflict checks exercised against live DB at the end.
- GUI verified visually in browser by the group (I build to spec; visual pass is theirs).

## 11. Out of Scope

- Multi-admin / roles
- External auth (OAuth)
- Teacher max-hours enforcement in algorithm (data field exists; enforcement is stretch)
- Consecutive-period break rule (stretch)
