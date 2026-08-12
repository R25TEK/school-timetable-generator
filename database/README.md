# Timetable Generator — Database

MariaDB / MySQL database for the school timetable generator.

## Requirements
- MariaDB 10.4+ or MySQL 8.4+

## Import order
1. `mysql -u root < database/schema.sql` — creates the `timetable` database and all tables (idempotent: drops existing tables first).
2. `mysql -u root < database/seed.sql` — seed data (rooms, time slots, classes, teachers, subjects, assignments).

## Notes
- `timetable_entries` UNIQUE constraints encode the conflict rules:
  - `UNIQUE (teacher_id, time_slot_id)` — rule 1: a teacher can be in only one place per slot.
  - `UNIQUE (class_id, time_slot_id)` — rule 2: a class can have only one subject per slot.
  - `UNIQUE (room_id, time_slot_id)` — rule 3: a room can host only one class per slot.
- Seed data: 8 teachers, 12 subjects, 6 classes, 6 rooms, 40 time slots (8 periods x 5 days).
- `admins` table holds the default admin login (`admin` / `admin`) used by a later task.
