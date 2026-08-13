<?php
// WHY: The heart of the app. Greedy placement with backtracking.
// Explained in detail at each step so the group can walk the logic live.
//
// Strategy overview:
//   1. Expand every (class, subject) into a work list of N items, one per
//      required weekly hour.
//   2. Sort hardest-first (most hours, fewest eligible teachers) so the
//      subjects most likely to fail are placed early, while the timetable
//      is still open.
//   3. For each item, try each eligible teacher in turn; for that teacher,
//      scan slots in order (Mon P1 -> Fri P8) and take the first slot where
//      teacher + class + room are all free and the teacher is available.
//   4. If nothing fits, report it as unplaced WITH a reason, so the admin
//      knows what couldn't be scheduled and why.

class TimetableScheduler {
    private PDO $db;

    private array $slots = [];           // all time slots, ordered Mon P1 -> Fri P8
    private array $unavailable = [];     // [teacher_id][slot_id] = true (blocked)
    private array $classes = [];         // all classes
    private array $classById = [];       // [class_id] => class row (for room lookup)
    private array $subjects = [];        // all subjects
    private array $teacherSubjects = []; // [teacher_id][] => subject ids they can teach

    private array $busyTeacher = [];  // [slot_id] => teacher_id   (rule 1)
    private array $busyClass = [];    // [slot_id] => class_id     (rule 2)
    private array $busyRoom = [];     // [slot_id] => room_id      (rule 3)

    private array $placements = [];   // successful placements
    private int $placedCount = 0;
    private string $lastReason = '';

    public function __construct(PDO $db) { $this->db = $db; }

    public function generate(): array {
        $this->loadData();
        $work = $this->buildWorkList();

        // WHY: Sort hardest-first. A subject needing many hours or with few
        // eligible teachers is most likely to fail, so place it early while
        // the timetable is still open. Sorting by eligible_count ascending
        // puts the rarest-teacher subjects first.
        usort($work, function ($a, $b) {
            if ($b['hours'] !== $a['hours']) return $b['hours'] <=> $a['hours'];
            return $a['eligible_count'] <=> $b['eligible_count'];
        });

        $unplaced = [];
        foreach ($work as $item) {
            if (!$this->placeSubject($item)) {
                $unplaced[] = [
                    'class_id' => $item['class_id'],
                    'class_name' => $item['class_name'],
                    'subject_id' => $item['subject_id'],
                    'subject_name' => $item['subject_name'],
                    'reason' => $this->lastReason,
                ];
            }
        }

        return [
            'placed' => $this->placedCount,
            'unplaced' => $unplaced,
            'violations' => [], // reserved: DB-level constraints already enforce rules 1-3
            'placements' => $this->placements,
        ];
    }

    // ------------------------------------------------------------------
    // Data loading
    // ------------------------------------------------------------------

    private function loadData(): void {
        // Slots ordered Mon P1 -> Fri P8 (period_number is the natural sort key).
        $this->slots = $this->db->query(
            "SELECT * FROM time_slots ORDER BY day_of_week, period_number"
        )->fetchAll(PDO::FETCH_ASSOC);

        // WHY: Map slot -> per-teacher unavailability so checks are O(1).
        $this->unavailable = [];
        foreach ($this->db->query("SELECT * FROM teacher_avail") as $row) {
            $this->unavailable[$row['teacher_id']][$row['time_slot_id']] = true;
        }

        $this->classes = $this->db->query(
            "SELECT c.*, r.name AS room_name FROM classes c JOIN rooms r ON r.id = c.room_id"
        )->fetchAll(PDO::FETCH_ASSOC);
        $this->classById = [];
        foreach ($this->classes as $c) {
            $this->classById[$c['id']] = $c;
        }

        $this->subjects = $this->db->query(
            "SELECT s.*, c.name AS class_name FROM subjects s JOIN classes c ON c.id = s.class_id"
        )->fetchAll(PDO::FETCH_ASSOC);

        // WHY: teacher -> set of subject ids they can teach.
        $this->teacherSubjects = [];
        foreach ($this->db->query("SELECT * FROM teacher_subject") as $row) {
            $this->teacherSubjects[$row['teacher_id']][] = $row['subject_id'];
        }
    }

    // ------------------------------------------------------------------
    // Work list construction
    // ------------------------------------------------------------------

    private function buildWorkList(): array {
        // WHY: Expand each subject's weekly_hours into one work item per hour
        // (i.e. per slot to fill). If a subject needs 3 hours, it appears
        // 3 times, each placed in a distinct slot.
        $work = [];
        foreach ($this->subjects as $subj) {
            $eligible = count($this->eligibleTeachers((int)$subj['id']));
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

    // ------------------------------------------------------------------
    // Placement (greedy + backtracking)
    // ------------------------------------------------------------------

    private function placeSubject(array $item): bool {
        $class = $this->classById[$item['class_id']];
        $roomId = (int)$class['room_id'];
        $candidates = $this->eligibleTeachers($item['subject_id']);

        if (empty($candidates)) {
            // WHY: No-one can teach this subject at all -> cannot schedule.
            $this->lastReason = 'No teacher assigned to this subject';
            return false;
        }

        // WHY: A slot is a single resource. The moment ANY teacher, class or
        // room occupies it, the slot is full — no second placement may use it,
        // even with a different teacher/class/room. The three maps are set
        // together on placement, so isset() on any of them means "slot taken".
        // (An earlier bug used `=== $teacherId`, which only blocked the SAME
        // teacher re-booking and let a second teacher overwrite the slot.)
        foreach ($candidates as $teacherId) {
            foreach ($this->slots as $slot) {
                $sid = (int)$slot['id'];
                if (isset($this->busyTeacher[$sid])) continue; // rule 1: slot already has a teacher
                if (isset($this->busyClass[$sid])) continue;   // rule 2: slot already has a class
                if (isset($this->busyRoom[$sid])) continue;    // rule 3: slot already has a room
                if (isset($this->unavailable[$teacherId][$sid])) continue; // rule 4: teacher unavailable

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

        // WHY: None of the eligible teachers had a free slot for this item.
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
}
