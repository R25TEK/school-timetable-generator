import { useState, useEffect } from 'react';
import { api } from './api/client';
import Login from './pages/Login';
import Admin from './pages/Admin';
import Timetable from './pages/Timetable';

export default function App() {
  const [user, setUser] = useState(null);
  const [view, setView] = useState('admin'); // 'admin' | 'timetable'
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [generateResult, setGenerateResult] = useState(null);
  const [triggerGenerate, setTriggerGenerate] = useState(0);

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

  const handleGenerate = async () => {
    setGenerating(true);
    setGenerateResult(null);
    try {
      const res = await api.post('/generate.php');
      setGenerateResult(res);
      setTriggerGenerate((n) => n + 1); // signal Timetable to re-fetch
      setView('timetable');
    } catch (err) {
      setGenerateResult({ ok: false, error: err.message });
    } finally {
      setGenerating(false);
    }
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
            <button
              onClick={handleGenerate}
              disabled={generating}
              className="bg-green-500 hover:bg-green-600 text-white px-4 py-1 rounded text-sm font-medium disabled:opacity-50"
            >
              {generating ? 'Generating...' : 'Generate'}
            </button>
            <span className="text-indigo-200 text-sm">{user.name}</span>
            <button onClick={handleLogout} className="text-sm hover:underline">
              Logout
            </button>
          </div>
        </div>
      </header>

      {/* Generate result banner */}
      {generateResult && (
        <div className={`max-w-5xl mx-auto px-4 mt-4 no-print`}>
          {generateResult.ok ? (
            <div className="bg-green-100 border border-green-300 text-green-800 rounded-lg p-4">
              <p className="font-semibold">
                Timetable generated — {generateResult.placed} entries placed
                {generateResult.unplaced?.length > 0 && ` (${generateResult.unplaced.length} unscheduled)`}
              </p>
              {generateResult.unplaced?.length > 0 && (
                <ul className="mt-2 text-sm list-disc list-inside">
                  {generateResult.unplaced.map((u, i) => (
                    <li key={i}>{u.class_name} — {u.subject_name}: {u.reason}</li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <div className="bg-red-100 border border-red-300 text-red-800 rounded-lg p-4">
              <p className="font-semibold">Generation failed: {generateResult.error}</p>
            </div>
          )}
        </div>
      )}

      {/* Main content */}
      <main className="max-w-5xl mx-auto px-4 py-6">
        {view === 'admin' && <Admin />}
        {view === 'timetable' && <Timetable triggerGenerate={triggerGenerate} />}
      </main>
    </div>
  );
}
