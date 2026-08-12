-- ============================================================
-- Timetable Generator: Seed Data
-- Import AFTER schema.sql.
-- ============================================================

USE timetable;

-- Time slots: Mon..Fri (day 1..5) x periods 1..8 = 40 slots.
-- Each period is 50 minutes, first starts 08:00.
INSERT INTO time_slots (day_of_week, period_number, start_time, end_time)
SELECT d.day_of_week, p.period_number,
       SEC_TO_TIME((480 + (p.period_number - 1) * 50) * 60),
       SEC_TO_TIME((530 + (p.period_number - 1) * 50) * 60)
FROM (SELECT 1 AS day_of_week UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4 UNION ALL SELECT 5) d
CROSS JOIN (SELECT 1 AS period_number UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4 UNION ALL SELECT 5 UNION ALL SELECT 6 UNION ALL SELECT 7 UNION ALL SELECT 8) p;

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
