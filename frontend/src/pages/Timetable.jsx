import { useState, useEffect } from 'react';
import { api } from '../api/client';
import TimetableGrid from '../components/TimetableGrid';
import EditEntryModal from '../components/EditEntryModal';
import { exportPDF, exportCSV, printView } from '../utils/export';

/**
 * Timetable views: Master / Per-Class / Per-Teacher.
 * WHY: Three views cover all stakeholder needs — admin sees master,
 * each class sees their own schedule, each teacher sees their personal load.
 */
export default function Timetable({ triggerGenerate }) {
  const [entries, setEntries] = useState([]);
  const [classes, setClasses] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [slots, setSlots] = useState([]);
  const [view, setView] = useState('master');
  const [filterId, setFilterId] = useState(null);
  const [loading, setLoading] = useState(true);

  // Modal state
  const [editEntry, setEditEntry] = useState(null);
  const [editDay, setEditDay] = useState(null);
  const [editPeriod, setEditPeriod] = useState(null);

  const load = () => {
    setLoading(true);
    Promise.all([
      api.get('/timetable.php'),
      api.get('/classes.php'),
      api.get('/teachers.php'),
      api.get('/rooms.php'),
      api.get('/subjects.php'),
      api.get('/time_slots.php'),
    ]).then(([e, c, t, r, s, sl]) => {
      setEntries(e);
      setClasses(c);
      setTeachers(t);
      setRooms(r);
      setSubjects(s);
      setSlots(sl);
    }).finally(() => setLoading(false));
  };

  useEffect(load, []);

  // Re-fetch when triggerGenerate changes (parent signals generation finished)
  useEffect(() => { if (triggerGenerate > 0) load(); }, [triggerGenerate]);

  // Filter entries by view
  const filtered = entries.filter((e) => {
    if (view === 'master') return true;
    if (view === 'class') return filterId ? e.class_id === filterId : true;
    if (view === 'teacher') return filterId ? e.teacher_id === filterId : true;
    return true;
  });

  // Derive filter name for export filenames
  const filterName = view === 'class' && filterId
    ? classes.find((c) => c.id === filterId)?.name
    : view === 'teacher' && filterId
      ? teachers.find((t) => t.id === filterId)?.name
      : '';

  // Handle cell click — open modal
  const handleCellClick = (cellEntries, dayNum, periodNum) => {
    const slot = slots.find((s) => s.day_of_week === dayNum && s.period_number === periodNum);
    if (cellEntries.length > 0) {
      // Edit existing entry
      setEditEntry(cellEntries[0]);
    } else {
      // Add new entry — pre-fill slot
      setEditEntry({ time_slot_id: slot?.id });
    }
    setEditDay(dayNum);
    setEditPeriod(periodNum);
  };

  const handleModalSave = () => {
    setEditEntry(null);
    load(); // refresh entries
  };

  if (loading) {
    return <p className="text-gray-500 mt-4">Loading timetable...</p>;
  }

  return (
    <div>
      {/* View tabs + filter dropdown */}
      <div className="flex flex-wrap items-center gap-4 mb-4">
        <div className="flex gap-1">
          {['master', 'class', 'teacher'].map((v) => (
            <button
              key={v}
              onClick={() => { setView(v); setFilterId(null); }}
              className={`px-3 py-1 text-sm rounded capitalize ${
                view === v ? 'bg-indigo-600 text-white' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
              }`}
            >
              {v === 'master' ? 'Master' : v === 'class' ? 'Per-Class' : 'Per-Teacher'}
            </button>
          ))}
        </div>

        {view === 'class' && (
          <select
            value={filterId || ''}
            onChange={(e) => setFilterId(Number(e.target.value) || null)}
            className="border border-gray-300 rounded px-2 py-1 text-sm"
          >
            <option value="">All classes</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        )}

        {view === 'teacher' && (
          <select
            value={filterId || ''}
            onChange={(e) => setFilterId(Number(e.target.value) || null)}
            className="border border-gray-300 rounded px-2 py-1 text-sm"
          >
            <option value="">All teachers</option>
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
        )}

        <span className="text-sm text-gray-400">
          {filtered.length} entries
        </span>

        {/* Export buttons — no-print so they don't appear in print view */}
        <div className="ml-auto flex gap-2 no-print">
          <button
            onClick={() => exportPDF(filtered, view, filterName)}
            className="px-3 py-1 text-sm bg-gray-200 text-gray-700 rounded hover:bg-gray-300"
          >
            PDF
          </button>
          <button
            onClick={() => exportCSV(filtered, view, filterName)}
            className="px-3 py-1 text-sm bg-gray-200 text-gray-700 rounded hover:bg-gray-300"
          >
            CSV
          </button>
          <button
            onClick={printView}
            className="px-3 py-1 text-sm bg-gray-200 text-gray-700 rounded hover:bg-gray-300"
          >
            Print
          </button>
        </div>
      </div>

      <TimetableGrid
        entries={filtered}
        onCellClick={handleCellClick}
      />

      {/* Edit/Add modal */}
      {editEntry && (
        <EditEntryModal
          entry={editEntry.id ? editEntry : null}
          dayOfWeek={editDay}
          periodNumber={editPeriod}
          entries={entries}
          classes={classes}
          teachers={teachers}
          rooms={rooms}
          subjects={subjects}
          slots={slots}
          onClose={() => setEditEntry(null)}
          onSave={handleModalSave}
        />
      )}
    </div>
  );
}
