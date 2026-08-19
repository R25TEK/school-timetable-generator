import { useEffect, useState } from 'react';
import { api } from '../api/client';
import DataTable from './DataTable';
import EntityForm from './EntityForm';

const FIELDS = [
  { name: 'name', label: 'Name' },
  { name: 'email', label: 'Email', type: 'email' },
  { name: 'max_hours_per_week', label: 'Max Hours/Week', type: 'number' },
];

export default function TeachersManager() {
  const [teachers, setTeachers] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [editTeacher, setEditTeacher] = useState(null);
  const [assigning, setAssigning] = useState(null);
  const [error, setError] = useState('');

  const load = () => {
    api.get('/teachers.php').then(setTeachers);
    api.get('/subjects.php').then(setSubjects);
  };

  useEffect(load, []);

  const handleSave = async (values) => {
    try {
      if (editTeacher?.id) {
        await api.put(`/teachers.php?id=${editTeacher.id}`, values);
      } else {
        await api.post('/teachers.php', values);
      }
      setShowForm(false);
      setEditTeacher(null);
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this teacher?')) return;
    try {
      await api.del(`/teachers.php?id=${id}`);
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const toggleSubject = async (teacherId, subjectId, has) => {
    try {
      if (has) {
        await api.del(`/teacher_subject.php?teacher_id=${teacherId}&subject_id=${subjectId}`);
      } else {
        await api.post('/teacher_subject.php', { teacher_id: teacherId, subject_id: subjectId });
      }
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const columns = [
    { key: 'name', label: 'Name' },
    { key: 'email', label: 'Email' },
    {
      key: 'subject_names',
      label: 'Subjects',
      render: (val, row) => (
        <button
          onClick={() => setAssigning(row)}
          className="text-indigo-600 hover:underline text-xs"
        >
          {val?.length ? val.join(', ') : 'Assign subjects'}
        </button>
      ),
    },
  ];

  return (
    <div>
      {error && <p className="text-red-600 text-sm mb-3">{error}</p>}
      <div className="flex justify-between items-center mb-3">
        <h3 className="font-semibold text-gray-800">Teachers</h3>
        <button
          onClick={() => { setEditTeacher(null); setShowForm(true); }}
          className="bg-indigo-600 text-white px-4 py-2 rounded-md text-sm hover:bg-indigo-700"
        >
          + Add Teacher
        </button>
      </div>
      <DataTable columns={columns} rows={teachers} onEdit={(r) => { setEditTeacher(r); setShowForm(true); }} onDelete={handleDelete} />

      {showForm && (
        <EntityForm
          fields={FIELDS}
          initial={editTeacher || {}}
          onSubmit={handleSave}
          onClose={() => { setShowForm(false); setEditTeacher(null); }}
        />
      )}

      {assigning && (
        <SubjectAssignModal
          teacher={assigning}
          subjects={subjects}
          onToggle={toggleSubject}
          onClose={() => setAssigning(null)}
        />
      )}
    </div>
  );
}

function SubjectAssignModal({ teacher, subjects, onToggle, onClose }) {
  const assigned = new Set(teacher.subject_ids || []);

  return (
    <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl p-6 w-full max-w-md max-h-[80vh] overflow-y-auto">
        <h2 className="text-lg font-semibold mb-4">
          Assign Subjects — {teacher.name}
        </h2>
        <div className="space-y-2">
          {subjects.map((s) => {
            const has = assigned.has(s.id);
            return (
              <label
                key={s.id}
                className="flex items-center gap-3 p-2 rounded hover:bg-gray-50 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={has}
                  onChange={() => onToggle(teacher.id, s.id, has)}
                  className="h-4 w-4"
                />
                <span className="text-sm">
                  {s.name} <span className="text-gray-400">({s.code})</span>
                </span>
              </label>
            );
          })}
        </div>
        <div className="mt-4 text-right">
          <button
            onClick={onClose}
            className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
