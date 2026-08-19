import { useState } from 'react';
import { api } from '../api/client';
import DataTable from '../components/DataTable';
import EntityForm from '../components/EntityForm';
import TeachersManager from '../components/TeachersManager';
import AvailabilityManager from '../components/AvailabilityManager';

const TABS = [
  'Classes',
  'Subjects',
  'Teachers',
  'Rooms',
  'Time Slots',
  'Availability',
];

export default function Admin() {
  const [activeTab, setActiveTab] = useState('Teachers');

  return (
    <div className="max-w-5xl mx-auto px-4 py-6">
      <h2 className="text-xl font-bold text-gray-800 mb-4">Admin Panel</h2>
      <div className="flex gap-1 mb-6 border-b">
        {TABS.map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 text-sm font-medium rounded-t-md transition ${
              activeTab === tab
                ? 'bg-indigo-600 text-white'
                : 'text-gray-600 hover:bg-gray-100'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>
      <div className="bg-white rounded-lg shadow p-6">
        {activeTab === 'Classes' && <ClassesManager />}
        {activeTab === 'Subjects' && <SubjectsManager />}
        {activeTab === 'Teachers' && <TeachersManager />}
        {activeTab === 'Rooms' && <RoomsManager />}
        {activeTab === 'Time Slots' && <TimeSlotsManager />}
        {activeTab === 'Availability' && <AvailabilityManager />}
      </div>
    </div>
  );
}

/* ---- Generic CRUD managers for each entity ---- */

function useCrud(resource, fields, columns) {
  const [items, setItems] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [error, setError] = useState('');

  const load = () => api.get(`/${resource}.php`).then(setItems).catch((e) => setError(e.message));

  const handleSave = async (values) => {
    try {
      if (editItem?.id) {
        await api.put(`/${resource}.php?id=${editItem.id}`, values);
      } else {
        await api.post(`/${resource}.php`, values);
      }
      setShowForm(false);
      setEditItem(null);
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete?')) return;
    try {
      await api.del(`/${resource}.php?id=${id}`);
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  return { items, load, showForm, setShowForm, editItem, setEditItem, error, setError, handleSave, handleDelete };
}

function CrudManager({ resource, fields, columns }) {
  const { items, load, showForm, setShowForm, editItem, setEditItem, error, setError, handleSave, handleDelete } = useCrud(resource, fields, columns);

  useState(() => { load(); }, []);

  return (
    <div>
      {error && <p className="text-red-600 text-sm mb-3">{error}</p>}
      <div className="flex justify-between items-center mb-3">
        <h3 className="font-semibold text-gray-800 capitalize">{resource.replace('_', ' ')}</h3>
        <button
          onClick={() => { setEditItem(null); setShowForm(true); }}
          className="bg-indigo-600 text-white px-4 py-2 rounded-md text-sm hover:bg-indigo-700"
        >
          + Add
        </button>
      </div>
      <DataTable columns={columns} rows={items} onEdit={(r) => { setEditItem(r); setShowForm(true); }} onDelete={handleDelete} />
      {showForm && (
        <EntityForm
          fields={fields}
          initial={editItem || {}}
          onSubmit={handleSave}
          onClose={() => { setShowForm(false); setEditItem(null); }}
        />
      )}
    </div>
  );
}

/* ---- Per-entity field/column configs ---- */

function ClassesManager() {
  const [rooms, setRooms] = useState([]);
  useState(() => { api.get('/rooms.php').then(setRooms); }, []);

  const fields = [
    { name: 'name', label: 'Class Name' },
    { name: 'room_id', label: 'Room', type: 'select', options: rooms.map((r) => ({ value: r.id, label: r.name })) },
  ];

  const columns = [
    { key: 'name', label: 'Name' },
    { key: 'room_name', label: 'Room' },
  ];

  return <CrudManager resource="classes" fields={fields} columns={columns} />;
}

function SubjectsManager() {
  const [classes, setClasses] = useState([]);
  useState(() => { api.get('/classes.php').then(setClasses); }, []);

  const fields = [
    { name: 'name', label: 'Subject Name' },
    { name: 'code', label: 'Code' },
    { name: 'weekly_hours', label: 'Weekly Hours', type: 'number' },
    { name: 'class_id', label: 'Class', type: 'select', options: classes.map((c) => ({ value: c.id, label: c.name })) },
  ];

  const columns = [
    { key: 'name', label: 'Name' },
    { key: 'code', label: 'Code' },
    { key: 'weekly_hours', label: 'Hours/Week' },
    { key: 'class_name', label: 'Class' },
  ];

  return <CrudManager resource="subjects" fields={fields} columns={columns} />;
}

function RoomsManager() {
  const fields = [
    { name: 'name', label: 'Room Name' },
    { name: 'capacity', label: 'Capacity', type: 'number' },
  ];

  const columns = [
    { key: 'name', label: 'Name' },
    { key: 'capacity', label: 'Capacity' },
  ];

  return <CrudManager resource="rooms" fields={fields} columns={columns} />;
}

function TimeSlotsManager() {
  const fields = [
    { name: 'day_of_week', label: 'Day (1=Mon..5=Fri)', type: 'number' },
    { name: 'period_number', label: 'Period (1-8)', type: 'number' },
    { name: 'start_time', label: 'Start (HH:MM:SS)' },
    { name: 'end_time', label: 'End (HH:MM:SS)' },
  ];

  const columns = [
    { key: 'day_of_week', label: 'Day' },
    { key: 'period_number', label: 'Period' },
    { key: 'start_time', label: 'Start' },
    { key: 'end_time', label: 'End' },
  ];

  return <CrudManager resource="time_slots" fields={fields} columns={columns} />;
}
