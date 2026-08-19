import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { DAYS, PERIODS } from '../utils/constants';

export default function AvailabilityManager() {
  const [teachers, setTeachers] = useState([]);
  const [slots, setSlots] = useState([]);
  const [selectedTeacher, setSelectedTeacher] = useState(null);
  const [blocked, setBlocked] = useState(new Set());
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/teachers.php').then(setTeachers);
    api.get('/time_slots.php').then(setSlots);
  }, []);

  useEffect(() => {
    if (!selectedTeacher) { setBlocked(new Set()); return; }
    // WHY: Fetches blocked slot IDs for this teacher from the teacher_avail endpoint.
    // The GET endpoint returns an array of slot IDs the teacher is NOT available in.
    api.get(`/teacher_avail.php?teacher_id=${selectedTeacher.id}`)
      .then((slotIds) => setBlocked(new Set(slotIds)))
      .catch(() => setBlocked(new Set()));
  }, [selectedTeacher]);

  const toggleSlot = async (slotId) => {
    if (!selectedTeacher) return;
    const isBlocked = blocked.has(slotId);
    try {
      if (isBlocked) {
        await api.del(`/teacher_avail.php?teacher_id=${selectedTeacher.id}&time_slot_id=${slotId}`);
        setBlocked((prev) => { const n = new Set(prev); n.delete(slotId); return n; });
      } else {
        await api.post('/teacher_avail.php', { teacher_id: selectedTeacher.id, time_slot_id: slotId });
        setBlocked((prev) => new Set(prev).add(slotId));
      }
    } catch (err) {
      setError(err.message);
    }
  };

  // Build slot lookup: slotId -> { day_of_week, period_number }
  const slotMap = {};
  slots.forEach((s) => { slotMap[s.id] = s; });

  return (
    <div>
      {error && <p className="text-red-600 text-sm mb-3">{error}</p>}
      <div className="flex justify-between items-center mb-3">
        <h3 className="font-semibold text-gray-800">Teacher Availability</h3>
        <select
          value={selectedTeacher?.id || ''}
          onChange={(e) => {
            const t = teachers.find((x) => x.id === Number(e.target.value));
            setSelectedTeacher(t || null);
          }}
          className="border border-gray-300 rounded-md px-3 py-2 text-sm"
        >
          <option value="">Select teacher...</option>
          {teachers.map((t) => (
            <option key={t.id} value={t.id}>{t.name}</option>
          ))}
        </select>
      </div>

      {selectedTeacher && (
        <p className="text-sm text-gray-500 mb-3">
          Click a cell to mark the teacher as <strong>unavailable</strong> (red = blocked).
        </p>
      )}

      {selectedTeacher && (
        <div className="tt-grid" style={{ maxWidth: 700 }}>
          <div className="tt-header"></div>
          {DAYS.map((d) => (
            <div key={d} className="tt-header">{d}</div>
          ))}
          {PERIODS.map((p) => (
            <div key={p} className="tt-period-label" style={{ gridColumn: '1' }}>
              P{p}
            </div>
          ))}
          {PERIODS.map((p) =>
            DAYS.map((d, di) => {
              const dayNum = di + 1;
              const slot = slots.find((s) => s.day_of_week === dayNum && s.period_number === p);
              const isBlocked = slot ? blocked.has(slot.id) : false;
              return (
                <div
                  key={`${p}-${di}`}
                  className={`tt-cell ${isBlocked ? 'tt-conflict' : ''}`}
                  style={isBlocked ? { background: '#fca5a5' } : {}}
                  onClick={() => slot && toggleSlot(slot.id)}
                  title={`${d} P${p} — click to ${isBlocked ? 'unblock' : 'block'}`}
                >
                  <div className="text-xs text-center pt-2" style={{ color: isBlocked ? '#991b1b' : '#6b7280' }}>
                    {isBlocked ? 'BLOCKED' : 'Free'}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {!selectedTeacher && (
        <p className="text-gray-400 text-sm mt-4">Select a teacher to manage their availability.</p>
      )}
    </div>
  );
}
