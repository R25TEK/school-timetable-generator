/**
 * Client-side conflict checking — mirrors the 5 server-side rules so manual
 * edits get instant feedback without a round-trip.
 * WHY: Same semantics as the DB UNIQUE constraints + the scheduler's checks,
 * but runs in the browser for immediate UX. The server re-validates on save
 * as the final arbiter.
 */

/**
 * Check if a proposed entry conflicts with existing entries.
 * @param {Array} entries - current timetable entries
 * @param {Object} proposed - { teacher_id, class_id, room_id, time_slot_id, subject_id? }
 * @returns {Array<{rule: string, message: string}>} violations (empty = OK)
 */
export function checkConflicts(entries, proposed) {
  const violations = [];

  // Rule 1: Teacher cannot be in two places in the same time slot
  const teacherClash = entries.find(
    (e) => e.teacher_id === proposed.teacher_id && e.time_slot_id === proposed.time_slot_id
  );
  if (teacherClash) {
    violations.push({
      rule: 'TEACHER',
      message: `Teacher is already teaching ${teacherClash.subject_name || 'a subject'} in this slot.`,
    });
  }

  // Rule 2: Class cannot have two subjects in the same time slot
  const classClash = entries.find(
    (e) => e.class_id === proposed.class_id && e.time_slot_id === proposed.time_slot_id
  );
  if (classClash) {
    violations.push({
      rule: 'CLASS',
      message: `Class already has ${classClash.subject_name || 'a subject'} in this slot.`,
    });
  }

  // Rule 3: Room cannot host two classes in the same time slot
  const roomClash = entries.find(
    (e) => e.room_id === proposed.room_id && e.time_slot_id === proposed.time_slot_id
  );
  if (roomClash) {
    violations.push({
      rule: 'ROOM',
      message: `Room already in use by ${roomClash.class_name || 'a class'} in this slot.`,
    });
  }

  return violations;
}

/**
 * Rule 4: Teacher cannot be scheduled in an unavailable slot.
 * @param {Array} blockedSlotIds - array of time_slot_id the teacher is blocked from
 * @param {Object} proposed - { teacher_id, time_slot_id }
 * @returns {{rule: string, message: string} | null}
 */
export function checkAvailability(blockedSlotIds, proposed) {
  if (!blockedSlotIds || !proposed.time_slot_id) return null;
  if (blockedSlotIds.includes(proposed.time_slot_id)) {
    return {
      rule: 'UNAVAILABLE',
      message: 'Teacher is not available in this time slot.',
    };
  }
  return null;
}

/**
 * Rule 5: Subject's total weekly hours must match its requirement.
 * @param {Array} entries - current timetable entries
 * @param {Object} proposed - { subject_id }
 * @param {number} weeklyHours - required hours per week for this subject
 * @returns {{rule: string, message: string} | null}
 */
export function checkHourRule(entries, proposed, weeklyHours) {
  if (!proposed.subject_id || !weeklyHours) return null;
  const count = entries.filter((e) => e.subject_id === proposed.subject_id).length;
  if (count >= weeklyHours) {
    return {
      rule: 'HOURS',
      message: `Subject already has ${weeklyHours} hours this week — cannot add more.`,
    };
  }
  return null;
}
