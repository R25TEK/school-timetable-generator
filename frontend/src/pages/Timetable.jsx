import { useState, useEffect } from 'react';
import { api } from '../api/client';
import TimetableGrid from '../components/TimetableGrid';

/**
 * Timetable views: Master / Per-Class / Per-Teacher.
 * WHY: Three views cover all stakeholder needs — admin sees master,
 * each class sees their own schedule, each teacher sees their personal load.
 */
export default function Timetable({ triggerGenerate }) {
  const [entries, setEntries] = useState([]);
  const [classes, setClasses] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [view, setView] = useState('master');
  const [filterId, setFilterId] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    Promise.all([
      api.get('/timetable.php'),
      api.get('/classes.php'),
      api.get('/teachers.php'),
    ]).then(([e, c, t]) => {
      setEntries(e);
      setClasses(c);
      setTeachers(t);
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
      </div>

      <TimetableGrid
        entries={filtered}
        mode={view}
        filterId={filterId}
      />
    </div>
  );
}
