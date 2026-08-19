import { useState, useEffect } from 'react';
import { api } from '../api/client';
import { checkConflicts, checkAvailability, checkHourRule } from '../utils/conflicts';

/**
 * Modal for manual timetable entry placement / editing.
 * Shows real-time conflict warnings as the user changes fields.
 * WHY: The conflict checks mirror the server-side rules so the user gets
 * instant feedback (red banner) before saving. The server re-validates
 * on PUT/POST as the final defense.
 */
export default function EditEntryModal({
  entry,          // existing entry (for edit) or null (for add)
  dayOfWeek,
  periodNumber,
  entries,        // all current entries (for conflict checking)
  classes,
  teachers,
  rooms,
  subjects,
  slots,          // all time slots for the dropdown
  onClose,
  onSave,
}) {
  const [form, setForm] = useState({
    class_id: entry?.class_id || '',
    subject_id: entry?.subject_id || '',
    teacher_id: entry?.teacher_id || '',
    room_id: entry?.room_id || '',
    time_slot_id: entry?.time_slot_id || '',
  });
  const [violations, setViolations] = useState([]);
  const [blockedSlots, setBlockedSlots] = useState([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  // Find the slot_id for the clicked cell
  useEffect(() => {
    if (!form.time_slot_id && dayOfWeek && periodNumber) {
      // Will be set by the parent (the slot lookup)
    }
  }, [dayOfWeek, periodNumber]);

  // Fetch blocked slots for the selected teacher (rule 4)
  useEffect(() => {
    if (!form.teacher_id) { setBlockedSlots([]); return; }
    api.get(`/teacher_avail.php?teacher_id=${form.teacher_id}`)
      .then((ids) => setBlockedSlots(ids))
      .catch(() => setBlockedSlots([]));
  }, [form.teacher_id]);

  // Re-check conflicts whenever form changes
  useEffect(() => {
    if (!form.teacher_id || !form.class_id || !form.room_id || !form.time_slot_id) {
      setViolations([]);
      return;
    }

    // Exclude the entry being edited from the conflict check
    const others = entries.filter((e) => !entry?.id || e.id !== entry.id);
    const vs = [];

    // Rules 1-3: teacher/class/room clashes
    vs.push(...checkConflicts(others, form));

    // Rule 4: availability
    const avail = checkAvailability(blockedSlots, form);
    if (avail) vs.push(avail);

    // Rule 5: weekly hours
    if (form.subject_id) {
      const subj = subjects.find((s) => s.id === Number(form.subject_id));
      if (subj) {
        const hr = checkHourRule(others, form, subj.weekly_hours);
        if (hr) vs.push(hr);
      }
    }

    setViolations(vs);
  }, [form, entries, blockedSlots, subjects, entry]);

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSave = async () => {
    if (violations.length > 0) return;
    setSaving(true);
    setError('');

    try {
      if (entry?.id) {
        // Edit existing
        await api.put(`/timetable.php?id=${entry.id}`, form);
      } else {
        // Add new
        await api.post('/timetable.php', form);
      }
      onSave();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!entry?.id || !confirm('Delete this entry?')) return;
    try {
      await api.del(`/timetable.php?id=${entry.id}`);
      onSave();
    } catch (err) {
      setError(err.message);
    }
  };

  const hasConflict = violations.length > 0;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl p-6 w-full max-w-md">
        <h2 className="text-lg font-semibold mb-4">
          {entry?.id ? 'Edit Entry' : 'Add Entry'}
        </h2>

        {error && <p className="text-red-600 text-sm mb-3">{error}</p>}

        {/* Conflict warnings */}
        {hasConflict && (
          <div className="bg-red-50 border border-red-300 rounded-md p-3 mb-4">
            {violations.map((v, i) => (
              <p key={i} className="text-red-700 text-sm">⚠ {v.message}</p>
            ))}
          </div>
        )}

        <div className="space-y-3">
          {/* Class */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Class</label>
            <select
              value={form.class_id}
              onChange={(e) => handleChange('class_id', Number(e.target.value))}
              className="w-full border rounded px-3 py-2 text-sm"
            >
              <option value="">Select class...</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>

          {/* Subject (filtered by class) */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Subject</label>
            <select
              value={form.subject_id}
              onChange={(e) => handleChange('subject_id', Number(e.target.value))}
              className="w-full border rounded px-3 py-2 text-sm"
            >
              <option value="">Select subject...</option>
              {subjects
                .filter((s) => !form.class_id || s.class_id === Number(form.class_id))
                .map((s) => (
                  <option key={s.id} value={s.id}>{s.name} ({s.code})</option>
                ))}
            </select>
          </div>

          {/* Teacher */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Teacher</label>
            <select
              value={form.teacher_id}
              onChange={(e) => handleChange('teacher_id', Number(e.target.value))}
              className="w-full border rounded px-3 py-2 text-sm"
            >
              <option value="">Select teacher...</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </div>

          {/* Room */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Room</label>
            <select
              value={form.room_id}
              onChange={(e) => handleChange('room_id', Number(e.target.value))}
              className="w-full border rounded px-3 py-2 text-sm"
            >
              <option value="">Select room...</option>
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>{r.name}</option>
              ))}
            </select>
          </div>

          {/* Time slot */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Time Slot</label>
            <select
              value={form.time_slot_id}
              onChange={(e) => handleChange('time_slot_id', Number(e.target.value))}
              className="w-full border rounded px-3 py-2 text-sm"
            >
              <option value="">Select slot...</option>
              {slots?.map((s) => {
                const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
                return (
                  <option key={s.id} value={s.id}>
                    {DAYS[s.day_of_week - 1]} P{s.period_number} ({s.start_time?.slice(0, 5)}-{s.end_time?.slice(0, 5)})
                  </option>
                );
              })}
            </select>
          </div>
        </div>

        {/* Actions */}
        <div className="flex justify-between mt-6">
          {entry?.id && (
            <button
              onClick={handleDelete}
              className="px-4 py-2 bg-red-600 text-white rounded-md text-sm hover:bg-red-700"
            >
              Delete
            </button>
          )}
          <div className="flex gap-3 ml-auto">
            <button
              onClick={onClose}
              className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={hasConflict || saving}
              className="px-4 py-2 bg-indigo-600 text-white rounded-md text-sm hover:bg-indigo-700 disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
