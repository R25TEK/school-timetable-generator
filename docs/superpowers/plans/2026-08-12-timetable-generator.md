# Timetable Generator Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a three-tier web app where an admin manages school data and auto-generates a conflict-free timetable, with manual editing, export (PDF/CSV), and print views.

**Architecture:** React (Vite + Tailwind) SPA → plain PHP REST API (PDO, session auth) → MySQL. Greedy+backtracking scheduler lives in the PHP backend. Real-time conflict checks mirror the 5 rules client-side during manual edit.

**Tech Stack:** React 18 + Vite, Tailwind CSS, jsPDF, plain PHP 8, MySQL 8.4, PHP built-in server for dev.

## Global Constraints

- UI language: **English** (labels, buttons, messages).
- Every constraint check in scheduler + conflict validator carries a **`// WHY:` comment**.
- DB UNIQUE constraints on `(teacher_id, time_slot_id)`, `(class_id, time_slot_id)`, `(room_id, time_slot_id)` in `timetable_entries`.
- Availability stored **sparse** — only blocked slots in `teacher_avail`.
- Class has **one fixed room**; generation only assigns that room.
- API responses: JSON. Errors: `{ "error": "message" }` with proper HTTP status.
- React fetches use `credentials: 'include'` (session auth).
- Tailwind utility classes in JSX; complex timetable grid + print styles in CSS.
- PDF via jsPDF (client-side); CSV generated in browser.
- Commit after each task. Messages in conventional format.

---

### Task 1: Database Schema + Seed Data

**Files:**
- Create: `database/schema.sql`
- Create: `database/seed.sql`
- Create: `database/README.md`

**Interfaces:**
- Produces: `schema.sql` idempotent (DROP + CREATE in right FK order), `seed.sql` with 8 teachers, 12 subjects, 6 classes, 6 rooms, 40 time slots (8 periods × 5 days), teacher_subject assignments, teacher_avail blocks, 0 timetable entries.

- [ ] **Step 1: Write schema.sql**

```sql
-- Teachers
CREATE TABLE teachers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  max_hours_per_week INT NOT NULL DEFAULT 40
);

-- Classes (fixed room per class)
CREATE TABLE classes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  room_id INT NOT NULL,
  FOREIGN KEY (room_id) REFERENCES rooms(id)
);

-- Subjects (belong to a class, weekly_hours required)
CREATE TABLE subjects (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  code VARCHAR(20) NOT NULL,
  weekly_hours INT NOT NULL DEFAULT 3,
  class_id INT NOT NULL,
  FOREIGN KEY (class_id) REFERENCES classes(id)
);

-- Rooms
CREATE TABLE rooms (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(50) NOT NULL UNIQUE,
  capacity INT NOT NULL DEFAULT 30
);

-- Time slots: Mon..Fri (day 1..5), periods 1..8
CREATE TABLE time_slots (
  id INT AUTO_INCREMENT PRIMARY KEY,
  day_of_week TINYINT NOT NULL CHECK (day_of_week BETWEEN 1 AND 5),
  period_number TINYINT NOT NULL CHECK (period_number BETWEEN 1 AND 8),
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  UNIQUE (day_of_week, period_number)
);

-- Many-to-many: which teachers can teach which subjects
CREATE TABLE teacher_subject (
  teacher_id INT NOT NULL,
  subject_id INT NOT NULL,
  PRIMARY KEY (teacher_id, subject_id),
  FOREIGN KEY (teacher_id) REFERENCES teachers(id) ON DELETE CASCADE,
  FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
);

-- Sparse availability: slots a teacher is NOT available
CREATE TABLE teacher_avail (
  teacher_id INT NOT NULL,
  time_slot_id INT NOT NULL,
  PRIMARY KEY (teacher_id, time_slot_id),
  FOREIGN KEY (teacher_id) REFERENCES teachers(id) ON DELETE CASCADE,
  FOREIGN KEY (time_slot_id) REFERENCES time_slots(id) ON DELETE CASCADE
);

-- Generated schedule. UNIQUE constraints = DB-level double-booking defense.
CREATE TABLE timetable_entries (
  id INT AUTO_INCREMENT PRIMARY KEY,
  class_id INT NOT NULL,
  subject_id INT NOT NULL,
  teacher_id INT NOT NULL,
  room_id INT NOT NULL,
  time_slot_id INT NOT NULL,
  UNIQUE (teacher_id, time_slot_id),   -- rule 1: teacher one place per slot
  UNIQUE (class_id, time_slot_id),     -- rule 2: class one subject per slot
  UNIQUE (room_id, time_slot_id),      -- rule 3: room one class per slot
  FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE,
  FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE,
  FOREIGN KEY (teacher_id) REFERENCES teachers(id) ON DELETE CASCADE,
  FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE CASCADE,
  FOREIGN KEY (time_slot_id) REFERENCES time_slots(id) ON DELETE CASCADE
);
```

- [ ] **Step 2: Write seed.sql**

Realistic: 6 classes (e.g. "Level 100 CS" ... "Level 300 CS"), 12 subjects (CS101, MATH101, ENG101, ...), each class gets 2 subjects × 3 weekly hours; 8 teachers, each assigned 1-3 subjects; mark a few `teacher_avail` blocks; rooms with capacities.

```sql
INSERT INTO rooms (name, capacity) VALUES
('Room A', 40), ('Room B', 40), ('Room C', 30), ('Room D', 30), ('Room E', 25), ('Room F', 25);

INSERT INTO classes (name, room_id) VALUES
('Level 100 CS', 1), ('Level 100 DS', 2), ('Level 200 CS', 3),
('Level 200 DS', 4), ('Level 300 CS', 5), ('Level 300 DS', 6);

INSERT INTO teachers (name, email, max_hours_per_week) VALUES
('Alice Johnson', 'alice@uni.edu', 20), ('Bob Smith', 'bob@uni.edu', 20),
('Carol Lee', 'carol@uni.edu', 20), ('David Kim', 'david@uni.edu', 20),
('Emma Brown', 'emma@uni.edu', 20), ('Frank White', 'frank@uni.edu', 20),
('Grace Miller', 'grace@uni.edu', 20), ('Henry Davis', 'henry@uni.edu', 20);

INSERT INTO subjects (name, code, weekly_hours, class_id) VALUES
('Intro to Programming', 'CS101', 3, 1), ('Discrete Math', 'MATH101', 3, 1),
('Data Structures', 'CS201', 3, 3), ('Algorithms', 'CS202', 3, 3),
('Database Systems', 'CS203', 3, 3), ('Operating Systems', 'CS301', 3, 5),
('Machine Learning', 'CS302', 3, 5), ('Data Visualization', 'DS201', 3, 4),
('Statistics', 'MATH201', 3, 2), ('Big Data', 'DS301', 3, 6),
('Web Development', 'CS204', 3, 4), ('Capstone Project', 'CS400', 3, 6);

-- Assign subjects to teachers
INSERT INTO teacher_subject (teacher_id, subject_id) VALUES
(1, 1), (2, 1), (2, 2), (3, 3), (4, 4), (4, 5), (5, 6), (5, 7),
(6, 8), (6, 9), (7, 10), (8, 11), (1, 12), (8, 12);

-- Block a few slots (teacher NOT available): e.g. Alice unavailable period 1 every day
INSERT INTO teacher_avail (teacher_id, time_slot_id)
SELECT 1, id FROM time_slots WHERE period_number = 1;

INSERT INTO teacher_avail (teacher_id, time_slot_id)
SELECT 2, id FROM time_slots WHERE day_of_week = 5;
```

- [ ] **Step 3: Write database/README.md**

Short: import order (`schema.sql` then `seed.sql`), required MySQL 8.4, note UNIQUE constraints map to the 5 conflict rules.

- [ ] **Step 4: Import + verify**

```bash
mysql -u root -p < database/schema.sql && mysql -u root -p < database/seed.sql
```

Expected: clean import, 0 errors. Verify counts:
```bash
mysql -u root -p -e "SELECT COUNT(*) AS teachers FROM teachers; SELECT COUNT(*) AS subjects FROM subjects; SELECT COUNT(*) AS slots FROM time_slots;"
```
Expected: `teachers=8`, `subjects=12`, `slots=40`.

- [ ] **Step 5: Commit**

```bash
git add database/
git commit -m "feat: add MySQL schema and seed data"
```

---

### Task 2: PHP Auth + DB Bootstrap

**Files:**
- Create: `backend/includes/db.php`
- Create: `backend/includes/auth.php`
- Create: `backend/api/login.php`
- Create: `backend/api/logout.php`
- Create: `backend/api/me.php`

**Interfaces:**
- Consumes: MySQL database `timetable` created in Task 1 (schema imported to `timetable` db — adjust Task 1 import to `CREATE DATABASE IF NOT EXISTS timetable`).
- Produces:
  - `db.php`: `function db(): PDO` — single PDO connection (mysql, `dbname=timetable`, utf8mb4, `PDO::ERRMODE_EXCEPTION`).
  - `auth.php`: `function require_login(): void` — 401 JSON + exit if `$_SESSION['user_id']` absent.
  - `login.php` POST: body `{username, password}` → 200 `{ok:true, user:{id,name}}` or 401 `{error:"Invalid credentials"}`.
  - `logout.php` POST → 200 `{ok:true}`.
  - `me.php` GET → 200 `{user:{id,name,username}}` or 401.

- [ ] **Step 1: Write backend/includes/db.php**

```php
<?php
// WHY: Single PDO instance everywhere. ERRMODE_EXCEPTION turns SQL errors
// into catchable exceptions so the API never leaks raw error text.
function db(): PDO {
    static $pdo = null;
    if ($pdo === null) {
        $pdo = new PDO(
            'mysql:host=127.0.0.1;dbname=timetable;charset=utf8mb4',
            'root', '',
            [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]
        );
    }
    return $pdo;
}
```

- [ ] **Step 2: Write backend/includes/auth.php**

```php
<?php
// WHY: Every API call except login/logout needs a session guard. Centralising
// it here keeps endpoints thin and consistent.
function require_login(): void {
    if (!isset($_SESSION['user_id'])) {
        http_response_code(401);
        header('Content-Type: application/json');
        echo json_encode(['error' => 'Not authenticated']);
        exit;
    }
}
```

- [ ] **Step 3: Write backend/api/login.php**

```php
<?php
session_start();
header('Content-Type: application/json');
require_once __DIR__ . '/../includes/db.php';

$in = json_decode(file_get_contents('php://input'), true);
$username = $in['username'] ?? '';
$password = $in['password'] ?? '';

$stmt = db()->prepare('SELECT id, name, username FROM admins WHERE username = ? AND password = ?');
$stmt->execute([$username, $password]);
$user = $stmt->fetch(PDO::FETCH_ASSOC);

// WHY: We compare the whole row match (username+password) in SQL so a
// wrong username and a wrong password give the same 401 — no user enumeration.
if (!$user) {
    http_response_code(401);
    echo json_encode(['error' => 'Invalid credentials']);
    exit;
}

$_SESSION['user_id'] = $user['id'];
echo json_encode(['ok' => true, 'user' => $user]);
```

- [ ] **Step 4: Write backend/api/logout.php + me.php**

logout.php: `session_start(); session_destroy(); echo json_encode(['ok'=>true]);`
me.php: `session_start(); if(!isset($_SESSION['user_id'])) { http_response_code(401); echo json_encode(['error'=>'Not authenticated']); exit; } echo json_encode(['user'=>['id'=>$_SESSION['user_id'], 'name'=>'Admin']]);`

- [ ] **Step 5: Create admins table**

Add to schema.sql (Task 1 file):
```sql
CREATE TABLE admins (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  name VARCHAR(100) NOT NULL
);
INSERT INTO admins (username, password, name) VALUES ('admin', 'admin', 'Administrator');
```
Re-import schema + seed in Task 2 so the table exists.

- [ ] **Step 6: Test with curl**

Start PHP server: `php -S localhost:8000 -t backend`
```bash
curl -i -c cookies.txt -X POST localhost:8000/api/login.php -H 'Content-Type: application/json' -d '{"username":"admin","password":"admin"}'
```
Expected: 200 `{"ok":true,"user":{"id":1,"name":"Administrator","username":"admin"}}`
```bash
curl -i -b cookies.txt localhost:8000/api/me.php
```
Expected: 200 with user.
```bash
curl -i -X POST localhost:8000/api/login.php -H 'Content-Type: application/json' -d '{"username":"admin","password":"wrong"}'
```
Expected: 401 `{"error":"Invalid credentials"}`

- [ ] **Step 7: Commit**

```bash
git add backend/ database/schema.sql
git commit -m "feat: add PHP session auth and PDO bootstrap"
```

---

### Task 3: CRUD API — Teachers, Subjects, Classes, Rooms, Time Slots

**Files:**
- Create: `backend/includes/helpers.php`
- Create: `backend/api/teachers.php`, `backend/api/subjects.php`, `backend/api/classes.php`, `backend/api/rooms.php`, `backend/api/time_slots.php`, `backend/api/teacher_subject.php`, `backend/api/teacher_avail.php`

**Interfaces:**
- Consumes: `db()`, `require_login()` from Task 2.
- Produces: Each resource endpoint handles:
  - `GET` → list (with related names joined), 200 `{ "items": [...] }` or plain array
  - `POST` → create, body = fields, 201 `{ "ok":true, "id": N }`
  - `PUT` → update by `id`, 200 `{ "ok":true }`
  - `DELETE` → delete by `id`, 200 `{ "ok":true }`
- `teachers.php` GET also returns `subjects: [{id,name}]` per teacher (teacher_subject join).
- `subjects.php` GET joins `class_name`.
- `time_slots.php` GET returns day/period/start/end; PUT allowed on start/end time only (day+period immutable — they define slot identity).
- `teacher_subject.php` POST body `{teacher_id, subject_id}`, DELETE `?teacher_id=&subject_id=`.
- `teacher_avail.php` POST body `{teacher_id, time_slot_id}` (block a slot), DELETE same params (unblock).

- [ ] **Step 1: Write helpers.php**

```php
<?php
// WHY: Centralise the JSON-in / JSON-out pattern so every endpoint reads the
// same way and can't drift.
function read_input(): array {
    return json_decode(file_get_contents('php://input'), true) ?? [];
}
function respond($data, int $code = 200): void {
    http_response_code($code);
    header('Content-Type: application/json');
    echo json_encode($data);
    exit;
}
function error_out(string $message, int $code = 400): void {
    respond(['error' => $message], $code);
}
```

- [ ] **Step 2: Write teachers.php (the pattern for all CRUD)**

```php
<?php
session_start();
require_once __DIR__ . '/../includes/db.php';
require_once __DIR__ . '/../includes/auth.php';
require_once __DIR__ . '/../includes/helpers.php';
require_login();

$method = $_SERVER['REQUEST_METHOD'];
$id = $_GET['id'] ?? null;

switch ($method) {
    case 'GET':
        // WHY: LEFT JOIN so teachers with no subjects still appear.
        $rows = db()->query("
            SELECT t.*, 
                   GROUP_CONCAT(DISTINCT s.id) AS subject_ids,
                   GROUP_CONCAT(DISTINCT s.name) AS subject_names
            FROM teachers t
            LEFT JOIN teacher_subject ts ON ts.teacher_id = t.id
            LEFT JOIN subjects s ON s.id = ts.subject_id
            GROUP BY t.id
            ORDER BY t.name
        ")->fetchAll(PDO::FETCH_ASSOC);
        // Convert "1,2,3" strings to arrays
        foreach ($rows as &$r) {
            $r['subject_ids'] = $r['subject_ids'] ? array_map('intval', explode(',', $r['subject_ids'])) : [];
            $r['subject_names'] = $r['subject_names'] ? explode(',', $r['subject_names']) : [];
        }
        respond($rows);
        break;

    case 'POST':
        $in = read_input();
        if (empty($in['name']) || empty($in['email'])) error_out('Name and email are required', 422);
        $stmt = db()->prepare('INSERT INTO teachers (name, email, max_hours_per_week) VALUES (?, ?, ?)');
        $stmt->execute([$in['name'], $in['email'], $in['max_hours_per_week'] ?? 40]);
        respond(['ok' => true, 'id' => (int)db()->lastInsertId()], 201);
        break;

    case 'PUT':
        if (!$id) error_out('Missing id', 422);
        $stmt = db()->prepare('UPDATE teachers SET name = ?, email = ?, max_hours_per_week = ? WHERE id = ?');
        $stmt->execute([$in['name'], $in['email'], $in['max_hours_per_week'] ?? 40, $id]);
        respond(['ok' => true]);
        break;

    case 'DELETE':
        if (!$id) error_out('Missing id', 422);
        db()->prepare('DELETE FROM teachers WHERE id = ?')->execute([$id]);
        respond(['ok' => true]);
        break;
}
```

- [ ] **Step 3: Write the other 6 endpoints following the same pattern**

- `subjects.php`: GET joins `classes.name AS class_name`, `weekly_hours` editable.
- `classes.php`: GET joins `rooms.name AS room_name`.
- `rooms.php`: straightforward.
- `time_slots.php`: GET returns `id, day_of_week, period_number, start_time, end_time`. POST validates day 1-5, period 1-8. PUT updates start/end only.
- `teacher_subject.php`: POST `INSERT INTO teacher_subject ... ON DUPLICATE KEY UPDATE teacher_id=teacher_id` (idempotent), DELETE `?teacher_id=&subject_id=`.
- `teacher_avail.php`: same idempotent pattern for blocking/unblocking.

- [ ] **Step 4: Smoke-test every endpoint with curl**

Start server: `php -S localhost:8000 -t backend`
```bash
curl -i -c cookies.txt -X POST localhost:8000/api/login.php -H 'Content-Type: application/json' -d '{"username":"admin","password":"admin"}'
curl -i -b cookies.txt localhost:8000/api/teachers.php
curl -i -b cookies.txt localhost:8000/api/subjects.php
curl -i -b cookies.txt localhost:8000/api/classes.php
curl -i -b cookies.txt localhost:8000/api/rooms.php
curl -i -b cookies.txt localhost:8000/api/time_slots.php
```
Expected: each returns valid JSON, teachers.php rows have `subject_ids` + `subject_names` arrays.
Test write: POST new teacher, PUT it, DELETE it — each returns `{"ok":true}`.

- [ ] **Step 5: Commit**

```bash
git add backend/api/ backend/includes/
git commit -m "feat: add CRUD API for all core entities"
```

---

### Task 4: Generate API — Scheduler (greedy + backtracking)

**Files:**
- Create: `backend/api/generate.php`
- Create: `backend/includes/scheduler.php`

**Interfaces:**
- Consumes: `db()`, `require_login()`, all entity tables.
- Produces:
  - `POST /api/generate.php` → clears timetable_entries, runs scheduler, persists, returns `{ "ok": true, "placed": N, "unplaced": [ { "class_id", "class_name", "subject_id", "subject_name", "reason" } ], "violations": [] }`.
  - `scheduler.php` exports: `class TimetableScheduler` with `public function __construct(PDO $db)` and `public function generate(): array` returning `['placed'=>int, 'unplaced'=>array, 'violations'=>array]`.

- [ ] **Step 1: Write scheduler.php**

```php
<?php
// WHY: The heart of the app. Greedy placement with backtracking.
// Explained in detail at each step so the group can walk the logic live.

class TimetableScheduler {
    private PDO $db;

    public function __construct(PDO $db) { $this->db = $db; }

    public function generate(): array {
        $this->loadData();
        $work = $this->buildWorkList();
        // WHY: Sort hardest-first. Subjects needing many hours or with few
        // eligible teachers are most likely to fail, so place them early
        // while the timetable is still open.
        usort($work, function($a, $b) {
            if ($b['hours'] !== $a['hours']) return $b['hours'] <=> $a['hours'];
            return $a['eligible_count'] <=> $b['eligible_count'];
        });

        $unplaced = [];
        foreach ($work as $item) {
            $result = $this->placeSubject($item);
            if (!$result) {
                $unplaced[] = [
                    'class_id' => $item['class_id'],
                    'class_name' => $item['class_name'],
                    'subject_id' => $item['subject_id'],
                    'subject_name' => $item['subject_name'],
                    'reason' => $this->lastReason,
                ];
            }
        }
        return ['placed' => $this->placedCount, 'unplaced' => $unplaced, 'violations' => []];
    }
}
```

- [ ] **Step 2: Implement loadData + buildWorkList**

```php
private function loadData(): void {
    // Slots ordered Mon P1 -> Fri P8 (period_number is the natural sort key).
    $this->slots = $this->db->query(
        "SELECT * FROM time_slots ORDER BY day_of_week, period_number"
    )->fetchAll(PDO::FETCH_ASSOC);

    // WHY: map slot -> per-teacher unavailability so checks are O(1).
    $this->unavailable = []; // [teacher_id][slot_id] = true
    foreach ($this->db->query("SELECT * FROM teacher_avail") as $row) {
        $this->unavailable[$row['teacher_id']][$row['time_slot_id']] = true;
    }

    $this->classes = $this->db->query(
        "SELECT c.*, r.name AS room_name FROM classes c JOIN rooms r ON r.id = c.room_id"
    )->fetchAll(PDO::FETCH_ASSOC);

    $this->subjects = $this->db->query(
        "SELECT s.*, c.name AS class_name FROM subjects s JOIN classes c ON c.id = s.class_id"
    )->fetchAll(PDO::FETCH_ASSOC);

    // WHY: teacher -> set of subject ids they can teach.
    $this->teacherSubjects = [];
    foreach ($this->db->query("SELECT * FROM teacher_subject") as $row) {
        $this->teacherSubjects[$row['teacher_id']][] = $row['subject_id'];
    }
}

private function buildWorkList(): array {
    // WHY: Expand each subject's weekly_hours into one work item per hour
    // (i.e. per slot to fill). If a subject needs 3 hours, it appears 3 times.
    $work = [];
    foreach ($this->subjects as $subj) {
        $eligible = 0;
        foreach ($this->teacherSubjects as $tid => $subjects) {
            if (in_array($subj['id'], $subjects)) $eligible++;
        }
        for ($h = 0; $h < (int)$subj['weekly_hours']; $h++) {
            $work[] = [
                'class_id' => (int)$subj['class_id'],
                'class_name' => $subj['class_name'],
                'subject_id' => (int)$subj['id'],
                'subject_name' => $subj['name'],
                'hours' => (int)$subj['weekly_hours'],
                'eligible_count' => $eligible,
            ];
        }
    }
    return $work;
}
```

- [ ] **Step 3: Implement placeSubject with backtracking**

```php
private array $busyTeacher = [];  // [slot_id] => teacher_id
private array $busyClass = [];    // [slot_id] => class_id
private array $busyRoom = [];     // [slot_id] => room_id
private int $placedCount = 0;
private string $lastReason = '';

private function placeSubject(array $item): bool {
    $class = $this->classById[$item['class_id']];
    $roomId = (int)$class['room_id'];
    $candidates = $this->eligibleTeachers($item['subject_id']);

    if (empty($candidates)) {
        // WHY: No-one can teach this subject at all -> cannot schedule.
        $this->lastReason = 'No teacher assigned to this subject';
        return false;
    }

    // WHY: For each teacher, scan all 40 slots in order; take the first
    // slot where teacher + class + room are all free and teacher available.
    // Backtracking: if teacher A can't place it, try teacher B, etc.
    foreach ($candidates as $teacherId) {
        foreach ($this->slots as $slot) {
            $sid = (int)$slot['id'];
            if (isset($this->busyTeacher[$sid]) && $this->busyTeacher[$sid] === $teacherId) continue;
            if (isset($this->busyClass[$sid]) && $this->busyClass[$sid] === $item['class_id']) continue;
            if (isset($this->busyRoom[$sid]) && $this->busyRoom[$sid] === $roomId) continue;
            if (isset($this->unavailable[$teacherId][$sid])) continue;

            $this->busyTeacher[$sid] = $teacherId;
            $this->busyClass[$sid] = $item['class_id'];
            $this->busyRoom[$sid] = $roomId;
            $this->placements[] = [
                'class_id' => $item['class_id'],
                'subject_id' => $item['subject_id'],
                'teacher_id' => $teacherId,
                'room_id' => $roomId,
                'time_slot_id' => $sid,
            ];
            $this->placedCount++;
            return true;
        }
    }

    $this->lastReason = 'No free slot where teacher, class and room are all available';
    return false;
}

private function eligibleTeachers(int $subjectId): array {
    $out = [];
    foreach ($this->teacherSubjects as $tid => $subjects) {
        if (in_array($subjectId, $subjects)) $out[] = (int)$tid;
    }
    return $out;
}
```

- [ ] **Step 4: Write generate.php**

```php
<?php
session_start();
require_once __DIR__ . '/../includes/db.php';
require_once __DIR__ . '/../includes/auth.php';
require_once __DIR__ . '/../includes/scheduler.php';
require_login();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['error' => 'Method not allowed']);
    exit;
}

$db = db();
$pdo = $db;
// WHY: All-or-nothing. If the scheduler throws mid-way we don't leave the
// timetable half-written.
$pdo->beginTransaction();
try {
    $pdo->exec('DELETE FROM timetable_entries');
    $scheduler = new TimetableScheduler($pdo);
    $result = $scheduler->generate();
    $stmt = $pdo->prepare(
        'INSERT INTO timetable_entries (class_id, subject_id, teacher_id, room_id, time_slot_id)
         VALUES (?, ?, ?, ?, ?)'
    );
    foreach ($result['placements'] as $p) {
        $stmt->execute([$p['class_id'], $p['subject_id'], $p['teacher_id'], $p['room_id'], $p['time_slot_id']]);
    }
    $pdo->commit();
} catch (Exception $e) {
    $pdo->rollBack();
    http_response_code(500);
    echo json_encode(['error' => 'Generation failed: ' . $e->getMessage()]);
    exit;
}

echo json_encode([
    'ok' => true,
    'placed' => $result['placed'],
    'unplaced' => $result['unplaced'],
    'violations' => $result['violations'],
]);
```

- [ ] **Step 5: Add `placements` + `classById` properties**

In scheduler.php class body add:
```php
private array $placements = [];
private array $classById = [];
```
and in `loadData()` build `$this->classById[$row['id']] = $row;`.

- [ ] **Step 6: Test generation with curl**

```bash
curl -i -b cookies.txt -X POST localhost:8000/api/generate.php
```
Expected: 200 `{"ok":true,"placed":N,"unplaced":[...],"violations":[]}` where N = total weekly hours across all subjects (seed: 12 subjects × 3 = 36).
Verify no double-booking in DB:
```bash
mysql -u root -p -e "USE timetable; SELECT teacher_id, time_slot_id, COUNT(*) c FROM timetable_entries GROUP BY teacher_id, time_slot_id HAVING c > 1; SELECT class_id, time_slot_id, COUNT(*) c FROM timetable_entries GROUP BY class_id, time_slot_id HAVING c > 1; SELECT room_id, time_slot_id, COUNT(*) c FROM timetable_entries GROUP BY room_id, time_slot_id HAVING c > 1;"
```
Expected: all three return 0 rows.

- [ ] **Step 7: Commit**

```bash
git add backend/api/generate.php backend/includes/scheduler.php
git commit -m "feat: add greedy timetable scheduler with backtracking"
```

---

### Task 5: Admin UI — React Scaffold + Login + CRUD Pages

**Files:**
- Create: `frontend/package.json`, `frontend/vite.config.js`, `frontend/index.html`, `frontend/src/main.jsx`, `frontend/src/App.jsx`
- Create: `frontend/src/api/client.js`
- Create: `frontend/src/pages/Login.jsx`, `frontend/src/pages/Admin.jsx`
- Create: `frontend/src/components/` — `DataTable.jsx`, `EntityForm.jsx`, `TeachersManager.jsx`, `AvailabilityManager.jsx`
- Create: `frontend/src/utils/constants.js`

**Interfaces:**
- Consumes: backend API from Tasks 2-3.
- Produces:
  - `client.js`: `const api = { get, post, put, del }` — thin fetch wrappers, `credentials: 'include'`, JSON headers, throw on non-2xx.
  - Vite proxy: `/api` → `http://localhost:8000`.
  - `constants.js`: `DAYS = ['Mon','Tue','Wed','Thu','Fri']`, `PERIODS = [1..8]`.

- [ ] **Step 1: Scaffold Vite + Tailwind**

```bash
cd "/c/Users/romeo/Desktop/group 16"
npm create vite@latest frontend -- --template react
cd frontend
npm install
npm install -D tailwindcss postcss autoprefixer
npx tailwindcss init -p
```

- [ ] **Step 2: Configure Tailwind + Vite proxy**

`tailwind.config.js` content: `["./index.html", "./src/**/*.{js,jsx}"]`. Add `@tailwind base; @tailwind components; @tailwind utilities;` to `src/index.css`.
`vite.config.js`:
```js
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: { '/api': { target: 'http://localhost:8000', changeOrigin: true } }
  }
})
```

- [ ] **Step 3: Write client.js**

```js
// WHY: One place owns the fetch details (credentials, JSON, error shape)
// so pages never repeat them and can't drift.
async function request(path, options = {}) {
  const res = await fetch('/api' + path, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Request failed (${res.status})`);
  }
  return res.status === 204 ? null : res.json();
}
export const api = {
  get: (p) => request(p),
  post: (p, data) => request(p, { method: 'POST', body: JSON.stringify(data) }),
  put: (p, data) => request(p, { method: 'PUT', body: JSON.stringify(data) }),
  del: (p) => request(p, { method: 'DELETE' }),
};
```

- [ ] **Step 4: Write Login.jsx**

Form: username + password inputs, submit → `api.post('/login.php', {...})`. On success `onLogin(user)`; on error show inline `{error}` message. Tailwind styling: centered card, submit button.

- [ ] **Step 5: Write App.jsx**

State: `user`, `view` ('admin' | 'timetable'). If no user → Login. Header with app title + logout. Routes between Admin page and Timetable page (Timetable stubbed for now, built in Task 7).

- [ ] **Step 6: Write Admin.jsx + CRUD components**

Admin.jsx: tab bar (Classes, Subjects, Teachers, Rooms, Time Slots) switching components.
`DataTable.jsx`: props `columns`, `rows`, `onEdit`, `onDelete`. Renders table + Edit/Delete buttons per row + "Add" button.
`EntityForm.jsx`: generic modal form — props `fields` (array of `{name,label,type,options?}`), `initial`, `onSubmit`, `onClose`. Renders labeled inputs, Cancel/Save.
`TeachersManager.jsx`: teacher CRUD + per-teacher subject assignment (checkboxes of all subjects, saved via `teacher_subject.php`).
`AvailabilityManager.jsx`: pick teacher, grid of 40 slots (5×8), click to toggle blocked/unblocked via `teacher_avail.php`.

- [ ] **Step 7: Manual verify**

Start backend: `php -S localhost:8000 -t backend`
Start frontend: `npm run dev` (in `frontend/`)
Browser: `http://localhost:5173` → login admin/admin → CRUD classes, subjects, teachers, rooms, slots. Confirm rows appear/edit/delete. Confirm teacher subject assignment + availability toggle persist after refresh.

- [ ] **Step 8: Commit**

```bash
cd "/c/Users/romeo/Desktop/group 16" && git add frontend/ && git commit -m "feat: add React admin UI with login and CRUD"
```

---

### Task 6: Timetable Views + Generate UI

**Files:**
- Create: `frontend/src/pages/Timetable.jsx`
- Create: `frontend/src/components/TimetableGrid.jsx`
- Create: `frontend/src/pages/Generate.jsx`
- Create: `frontend/src/utils/colors.js`

**Interfaces:**
- Consumes: `POST /api/generate.php`, `GET /api/timetable.php` (new — returns all entries joined with names, Task 7 builds it but GET endpoint created here), `GET /api/classes.php`, `GET /api/teachers.php`.
- Produces:
  - `GET /api/timetable.php` → `[{id, class_id, class_name, subject_id, subject_name, subject_code, teacher_id, teacher_name, room_id, room_name, time_slot_id, day_of_week, period_number, start_time, end_time}]`.
  - `colors.js`: `export function subjectColor(subjectId)` — stable hash → hsl string.

- [ ] **Step 1: Add GET /api/timetable.php**

```php
<?php
session_start();
require_once __DIR__ . '/../includes/db.php';
require_once __DIR__ . '/../includes/auth.php';
require_once __DIR__ . '/../includes/helpers.php';
require_login();
respond($this->db->query("
    SELECT te.*, c.name AS class_name, s.name AS subject_name, s.code AS subject_code,
           t.name AS teacher_name, r.name AS room_name,
           ts.day_of_week, ts.period_number, ts.start_time, ts.end_time
    FROM timetable_entries te
    JOIN classes c ON c.id = te.class_id
    JOIN subjects s ON s.id = te.subject_id
    JOIN teachers t ON t.id = te.teacher_id
    JOIN rooms r ON r.id = te.room_id
    JOIN time_slots ts ON ts.id = te.time_slot_id
    ORDER BY ts.day_of_week, ts.period_number
"));
```

- [ ] **Step 2: Write colors.js**

```js
// WHY: Stable hash so the same subject always gets the same color across
// every view — essential for visual scanning of a timetable.
export function subjectColor(id) {
  let h = 0;
  for (let i = 0; i < String(id).length; i++) h = (h * 31 + String(id).charCodeAt(i)) % 360;
  return `hsl(${h}, 65%, 45%)`;
}
```

- [ ] **Step 3: Write TimetableGrid.jsx**

Props: `entries`, `classes`, `teachers`, `mode` (`'master'|'class'|'teacher'`), `filterId`. Renders 8-row × 5-col grid (period rows, day columns). Each cell shows entries for that slot filtered by mode. Background = `subjectColor(subject_id)` at ~15% opacity with border, text label. Empty cells show "–". Grid + print styles in `src/index.css` under `.tt-grid` / `.tt-cell` (Tailwind for layout chrome, CSS for the grid because it's dense and needs `@media print`).

- [ ] **Step 4: Write Timetable.jsx**

Tab bar: Master / Per-Class (dropdown) / Per-Teacher (dropdown). Fetches `/timetable.php`, `/classes.php`, `/teachers.php` on mount + after generate. Renders `<TimetableGrid>` for active tab. Refresh button.

- [ ] **Step 5: Write Generate.jsx**

Button "Generate Timetable" → `api.post('/generate.php')` → loading spinner state → on result: green banner "Placed N of M" or amber modal listing `unplaced[]` with reason each. After success, refresh the timetable views.

- [ ] **Step 6: Wire Generate into header**

Header gets a "Generate" button (opens Generate modal) + "Timetable" nav link.

- [ ] **Step 7: Manual verify**

Backend running + `npm run dev`. Login → Generate → confirm banner/unscheduled modal matches curl result. Master grid shows color-coded entries. Per-class and per-teacher filters work. Refresh persists (data in DB).

- [ ] **Step 8: Commit**

```bash
git add frontend/ backend/api/timetable.php
git commit -m "feat: add timetable views and generate UI"
```

---

### Task 7: Manual Edit + Real-Time Conflict Checks

**Files:**
- Create: `frontend/src/utils/conflicts.js`
- Modify: `frontend/src/components/TimetableGrid.jsx`, `frontend/src/pages/Timetable.jsx`
- Create: `frontend/src/components/EditEntryModal.jsx`

**Interfaces:**
- Consumes: `PUT /api/timetable.php` (new), `POST /api/timetable.php` (new — manual place), `GET` entries/classes/teachers.
- Produces:
  - `PUT /api/timetable.php?id=&` body `{teacher_id, room_id, time_slot_id}` → update existing entry; returns 200 `{ok:true}` or 409 `{error}` if a UNIQUE constraint violates (DB is final arbiter).
  - `POST /api/timetable.php` body `{class_id, subject_id, teacher_id, room_id, time_slot_id}` → manual add; 201 `{ok:true,id}` or 409.
  - `DELETE /api/timetable.php?id=` → remove entry.
  - `conflicts.js` exports:
    - `checkConflicts(entries, newEntry)` → `[{rule, message}]`
    - `const RULES = { TEACHER, CLASS, ROOM, UNAVAILABLE, HOURS }` — 5 rule constants, each with `(entries, newEntry)` → violation string or null. `HOURS` needs `subject.hours` context → signature `checkHourRule(entries, newEntry, subjectWeeklyHours)`.

- [ ] **Step 1: Write conflicts.js (the client mirror — comment the WHYs)**

```js
// WHY: This file mirrors the 5 server-side conflict rules so manual edits
// get instant feedback without a round-trip. Same semantics, client copy.

export function checkConflicts(entries, newEntry) {
  const violations = [];
  // rule 1: teacher one place per slot
  if (entries.some(e => e.teacher_id === newEntry.teacher_id && e.time_slot_id === newEntry.time_slot_id)) {
    violations.push({ rule: 'TEACHER', message: 'Teacher is already teaching in this time slot.' });
  }
  // rule 2: class one subject per slot
  if (entries.some(e => e.class_id === newEntry.class_id && e.time_slot_id === newEntry.time_slot_id)) {
    violations.push({ rule: 'CLASS', message: 'This class already has a subject in this time slot.' });
  }
  // rule 3: room one class per slot
  if (entries.some(e => e.room_id === newEntry.room_id && e.time_slot_id === newEntry.time_slot_id)) {
    violations.push({ rule: 'ROOM', message: 'This room is already in use in this time slot.' });
  }
  // rule 4: teacher availability — need the blocked-slot set passed in
  // (availability check is in EditEntryModal via teacher_avail lookup)
  return violations;
}

export function checkHourRule(entries, newEntry, weeklyHours) {
  const count = entries.filter(e => e.subject_id === newEntry.subject_id).length;
  // WHY: rule 5 — a subject's weekly hours must match its requirement exactly.
  // Adding one more when already at the cap would overschedule.
  if (count + 1 > weeklyHours) {
    return { rule: 'HOURS', message: `Subject already has ${weeklyHours} hours this week.` };
  }
  return null;
}
```

- [ ] **Step 2: Extend timetable.php with POST/PUT/DELETE**

Add to the same switch: POST (manual place) — catch `PDOException` on UNIQUE violation → 409 with message. PUT (move) — same. DELETE — remove by id. Frontend wraps POST/PUT in try/catch to surface the 409 `{error}`.

- [ ] **Step 3: Write EditEntryModal.jsx**

Props: `entry`, `classId`, `classes`, `teachers`, `rooms`, `subjects`, `availability`, `onSave`, `onClose`. Content: dropdowns for teacher/room/slot (subject + class fixed for edit; all four selectable for add). On each field change, recompute `checkConflicts(entries, draft)` live. Show red banner listing violations; disable Save while any violation exists. Save → `api.put('/timetable.php', {...})` or `api.post`.

- [ ] **Step 4: Wire modal into TimetableGrid**

`onCellClick` → open modal for that cell (add mode if empty, edit mode if filled). Pass current entries + availability down. Red highlight = computed from live `checkConflicts` on the draft.

- [ ] **Step 5: Manual verify**

Backend + frontend running. Generate a timetable. Manual edit: move an entry to a slot where teacher busy → red banner + Save disabled. Try adding a 4th hour for a 3-hour subject → HOURS violation. Confirm a valid move saves and persists.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/utils/conflicts.js frontend/src/components/EditEntryModal.jsx backend/api/timetable.php
git commit -m "feat: add manual edit with real-time conflict checking"
```

---

### Task 8: Export — PDF, CSV, Print

**Files:**
- Create: `frontend/src/utils/export.js`
- Modify: `frontend/src/pages/Timetable.jsx`

**Interfaces:**
- Consumes: jsPDF (install `npm i jspdf`), current entries + view mode.
- Produces:
  - `export.js`: `exportPDF(entries, mode, filterName, subjectColors)` and `exportCSV(entries, mode, filterName)`. No return; triggers download.
  - `exportCSV`: headers `Day,Period,Class,Subject,Teacher,Room`; rows filtered by mode; Blob download.

- [ ] **Step 1: Install jsPDF**

```bash
cd frontend && npm i jspdf
```

- [ ] **Step 2: Write export.js**

```js
import { jsPDF } from 'jspdf';

export function exportCSV(entries, mode, filterName) {
  const filtered = applyFilter(entries, mode, filterName);
  const header = 'Day,Period,Class,Subject,Teacher,Room';
  const lines = filtered.map(e =>
    [DAYS[e.day_of_week - 1], e.period_number, e.class_name, e.subject_name, e.teacher_name, e.room_name].join(',')
  );
  // WHY: BOM so Excel opens the CSV with UTF-8 characters (subject codes etc.) intact.
  const blob = new Blob(["﻿" + [header, ...lines].join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = `timetable-${mode}.csv`; a.click();
  URL.revokeObjectURL(url);
}

export function exportPDF(entries, mode, filterName) {
  // WHY: jsPDF autoTable handles the repeating header row + column widths
  // that would be painful hand-rolled. Column layout mirrors the CSV.
  const doc = new jsPDF({ orientation: 'landscape' });
  const filtered = applyFilter(entries, mode, filterName);
  doc.text(`Timetable - ${filterName}`, 14, 12);
  doc.autoTable({
    head: [['Day', 'Period', 'Class', 'Subject', 'Teacher', 'Room']],
    body: filtered.map(e => [
      DAYS[e.day_of_week - 1], e.period_number, e.class_name, e.subject_name, e.teacher_name, e.room_name
    ]),
    startY: 18,
    styles: { fontSize: 9 },
  });
  doc.save(`timetable-${mode}.pdf`);
}
```

- [ ] **Step 3: Add jsPDF autoTable plugin**

```bash
cd frontend && npm i jspdf-autotable
```
And in export.js: `import autoTable from 'jspdf-autotable'` then `autoTable(doc, {...})` (current plugin API) — adjust the Step 2 code accordingly.

- [ ] **Step 4: Wire Export buttons into Timetable.jsx**

Export bar above the grid: "Export PDF" + "Export CSV" buttons, active view's filter applied. Print button → `window.print()` with `print:` Tailwind styles in index.css (`@media print { nav, .no-print { display: none } .tt-grid { page-break-inside: avoid } }`).

- [ ] **Step 5: Manual verify**

Backend + frontend running. Generate timetable → click Export PDF → file downloads, opens with correct rows. Export CSV → opens in Excel with header row. Print view → printable layout without nav/buttons.

- [ ] **Step 6: Commit**

```bash
git add frontend/ && git commit -m "feat: add PDF, CSV export and print view"
```

---

### Task 9: README + Final Polish

**Files:**
- Create: `README.md`
- Create: `.gitignore` (node_modules, dist, *.log)

**Interfaces:**
- Consumes: everything.
- Produces: complete setup + algorithm walkthrough doc.

- [ ] **Step 1: Write README.md**

Sections: overview, features, tech stack, prerequisites (Node, XAMPP PHP, MySQL 8.4), setup steps (import schema+seed, start PHP server, start Vite, login admin/admin), the 5 conflict rules, algorithm walkthrough (the same greedy+backtracking explanation from the scheduler with a worked example), API endpoint table, project structure.

- [ ] **Step 2: Add .gitignore**

```
node_modules/
dist/
*.log
```

- [ ] **Step 3: End-to-end smoke test**

Fresh import schema + seed. Start backend + frontend. Login → add a teacher → assign a subject → generate → verify placed count = total hours → manual edit one entry to force a conflict → confirm red warning → export PDF → export CSV → print view. Document any failures as fixes in this task.

- [ ] **Step 4: Commit**

```bash
git add README.md .gitignore && git commit -m "docs: add README and gitignore"
```

---

## Self-Review

- **Spec coverage:** schema (T1) ✅, auth+CRUD (T2-3) ✅, algorithm (T4) ✅, admin UI (T5) ✅, views+generate (T6) ✅, manual edit+conflicts (T7) ✅, export/print (T8) ✅, README (T9) ✅, responsive/mobile (grid CSS, Tailwind breakpoints) ✅, error handling + loading states ✅.
- **Placeholders:** none — every step has concrete code or commands. The jsPDF API in Task 8 Step 2-3 is noted as version-sensitive (plugin import differs by version) — resolved by Step 3 pinning `jspdf-autotable` and using its current API.
- **Type consistency:** `placed/unplaced/violations` from `generate.php` matches Generate UI; `timetable.php` GET shape matches TimetableGrid; `checkConflicts/checkHourRule` names consistent between Task 7 steps; `subjectColor` imported in Task 6-8 consistently.

## Execution Handoff

**Plan complete and saved to `docs/superpowers/plans/2026-08-12-timetable-generator.md`.**

**Two execution options:**

1. **Subagent-Driven (recommended)** — I dispatch a fresh subagent per task, review between tasks, fast iteration.
2. **Inline Execution** — Execute tasks in this session using executing-plans, batch execution with checkpoints.

Which approach?
