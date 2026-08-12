-- ============================================================
-- Timetable Generator: Database Schema
-- MariaDB / MySQL 8+
-- Idempotent: DROP + CREATE in FK-safe order.
-- ============================================================

CREATE DATABASE IF NOT EXISTS timetable;
USE timetable;

-- Drop existing tables (reverse dependency order)
DROP TABLE IF EXISTS timetable_entries;
DROP TABLE IF EXISTS teacher_avail;
DROP TABLE IF EXISTS teacher_subject;
DROP TABLE IF EXISTS subjects;
DROP TABLE IF EXISTS teachers;
DROP TABLE IF EXISTS time_slots;
DROP TABLE IF EXISTS classes;
DROP TABLE IF EXISTS rooms;
DROP TABLE IF EXISTS admins;

-- Rooms
CREATE TABLE rooms (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(50) NOT NULL UNIQUE,
  capacity INT NOT NULL DEFAULT 30
);

-- Classes (fixed room per class)
CREATE TABLE classes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  room_id INT NOT NULL,
  FOREIGN KEY (room_id) REFERENCES rooms(id)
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

-- Teachers
CREATE TABLE teachers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  max_hours_per_week INT NOT NULL DEFAULT 40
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

-- Admins (login for a later task)
CREATE TABLE admins (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  name VARCHAR(100) NOT NULL
);
INSERT INTO admins (username, password, name) VALUES ('admin', 'admin', 'Administrator');
