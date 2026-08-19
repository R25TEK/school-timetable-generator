import { useState, useEffect } from 'react';
import { api } from './api/client';
import Login from './pages/Login';
import Admin from './pages/Admin';

export default function App() {
  const [user, setUser] = useState(null);
  const [view, setView] = useState('admin'); // 'admin' | 'timetable'
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/me.php')
      .then((data) => setUser(data.user))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleLogout = async () => {
    await api.post('/logout.php');
    setUser(null);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <p className="text-gray-500">Loading...</p>
      </div>
    );
  }

  if (!user) {
    return <Login onLogin={(u) => setUser(u)} />;
  }

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Header */}
      <header className="bg-indigo-700 text-white shadow no-print">
        <div className="max-w-5xl mx-auto px-4 py-3 flex justify-between items-center">
          <h1 className="text-lg font-bold">Timetable Generator</h1>
          <div className="flex items-center gap-4">
            <nav className="flex gap-2">
              <button
                onClick={() => setView('admin')}
                className={`px-3 py-1 rounded text-sm ${
                  view === 'admin' ? 'bg-white text-indigo-700 font-semibold' : 'hover:bg-indigo-600'
                }`}
              >
                Admin
              </button>
              <button
                onClick={() => setView('timetable')}
                className={`px-3 py-1 rounded text-sm ${
                  view === 'timetable' ? 'bg-white text-indigo-700 font-semibold' : 'hover:bg-indigo-600'
                }`}
              >
                Timetable
              </button>
            </nav>
            <span className="text-indigo-200 text-sm">{user.name}</span>
            <button onClick={handleLogout} className="text-sm hover:underline">
              Logout
            </button>
          </div>
        </div>
      </header>

      {/* Main content */}
      <main>
        {view === 'admin' && <Admin />}
        {view === 'timetable' && (
          <div className="max-w-5xl mx-auto px-4 py-6 text-gray-500">
            <p>Timetable views — coming in Task 6.</p>
          </div>
        )}
      </main>
    </div>
  );
}
