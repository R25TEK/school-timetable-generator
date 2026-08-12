# Claude Code Prompt — School Timetable Generator

> Paste this whole prompt into Claude Code as your first message. Keep this file — it's your documentation of AI assistance for the assignment submission.

---

## Project Context
This is a group web development coursework project (Web Development Technologies). Requirements:
- Must use client-side scripting, server-side scripting, and database integration
- Must demonstrate HTML, JavaScript, PHP, database access, and a web framework (React)
- Code must be understandable and explainable by the group — **add comments explaining WHY, not just what**, especially around the conflict-detection/scheduling logic, since we need to walk through the logic live in the presentation
- Fully responsive, functional web app

## Tech Stack
- **Frontend:** React (Vite), plain CSS or Tailwind — responsive, mobile-friendly
- **Backend:** PHP (REST API, no framework needed — plain PHP with PDO is fine and easier to explain)
- **Database:** MySQL
- **Auth:** Simple admin login (username/password, session-based) — no need for anything fancier

## Core Entities & Data Model
Design normalized MySQL tables for:
1. **Teachers** — id, name, email, subjects they can teach (many-to-many), max hours/week
2. **Subjects** — id, name, code, weekly hours required, class/grade it belongs to
3. **Classes/Grades** — id, name (e.g. "Level 200 CS"), assigned classroom(s)
4. **Rooms** — id, name, capacity
5. **Time Slots** — id, day of week, start time, end time (configurable periods, e.g. 8 periods/day, Mon–Fri)
6. **Teacher Availability** — teacher_id, time_slot_id (which slots each teacher is free/unavailable)
7. **Timetable Entries** — the generated schedule: class_id, subject_id, teacher_id, room_id, time_slot_id

## Features Required

### Admin Panel (CRUD)
- Add/edit/delete: Classes, Subjects, Teachers, Rooms, Time Slots
- Assign subjects to teachers (which teachers can teach which subjects)
- Set teacher availability (mark slots a teacher is NOT available)
- Set weekly hour requirements per subject per class

### Timetable Generation
- **Auto-generate button**: runs a scheduling algorithm that assigns subject+teacher+room to time slots for every class, respecting all constraints below
- **Manual edit mode**: admin can drag/select to place or move an entry manually, with **real-time conflict warnings** (red highlight + message) if the move creates a clash
- Regenerate option if auto-generation fails to fit everything (show which subjects couldn't be scheduled and why)

### Conflict Rules to Enforce (this is the core logic to comment well)
1. A teacher cannot be in two places in the same time slot
2. A class cannot have two subjects in the same time slot
3. A room cannot host two classes in the same time slot
4. A teacher cannot be scheduled in a slot marked unavailable
5. A subject's total weekly hours must match its requirement (not over/under scheduled)
6. (Optional stretch) No teacher scheduled for more than N consecutive periods without a break

### Export & Print
- Export the generated timetable as **PDF** (per class, and a master view)
- Export as **Excel/CSV**
- A clean **print-friendly view** (CSS print stylesheet — hide nav/buttons, table fits one page)

### Views
- Master timetable (all classes)
- Per-class timetable
- Per-teacher timetable (their personal schedule across all classes)

## Algorithm Approach (explain this clearly in code comments)
Use a simple **constraint-based backtracking/greedy algorithm**:
1. Loop through each class's required subjects (by hours needed)
2. For each subject, find an eligible teacher (assigned to that subject, available)
3. Try to place it in the earliest open time slot where teacher, class, and room are all free
4. If no slot works, backtrack or flag as unscheduled
5. Repeat until all subject-hours are placed or flagged

Keep this simple and readable over "clever" — we need to explain it, not just run it.

## UI/UX
- Clean, modern, responsive layout (works on mobile for viewing, desktop for admin editing)
- Color-coded subjects/teachers on the timetable grid for readability
- Loading states while generating
- Clear error/conflict messaging (not just console logs)

## Deliverable Structure
Please scaffold this as:
```
/frontend   (React app)
/backend    (PHP REST API)
/database   (schema.sql with table creation + sample seed data)
README.md   (setup instructions + explanation of the scheduling algorithm)
```

Please build this incrementally: start with the database schema and CRUD API, then the admin UI, then the generation algorithm, then export/print — and explain each part as you go so the group can follow along.
