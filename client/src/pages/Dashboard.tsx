import { useEffect, useState } from 'react';
import Overview from '../components/Overview';
import { useGet } from '../hooks/useGet';
import { api, errorMessage } from '../services/api';

export default function Dashboard() {
  const [stats, setStats] = useState<Record<string, number>>();
  const [error, setError] = useState('');
  const activity = useGet<{ id: string; by: string; message: string; taskId: string; createdAt: string }[]>('/dashboard/activity').data;
  useEffect(() => {
    api.get('/dashboard/stats').then((r) => setStats(r.data)).catch((e) => setError(errorMessage(e)));
  }, []);
  return (
    <>
      <h1 className="mb-4 text-2xl font-bold">Dashboard</h1>
      {error && <p className="text-red-600">{error}</p>}
      {!stats && !error && <p>Loading…</p>}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Object.entries(stats ?? {}).map(([label, value]) => (
          <div key={label} className="rounded-lg border border-slate-200 bg-white p-4">
            <p className="text-sm text-slate-500">{label}</p>
            <p className="text-3xl font-bold">{value}</p>
          </div>
        ))}
      </div>
      <Overview />
      <h2 className="mb-2 mt-6 font-bold">Recent activity</h2>
      <ul className="space-y-1 rounded-lg border border-slate-200 bg-white p-4 text-sm">
        {activity?.map((a) => <li key={a.id}>{a.by} {a.message} ({a.taskId}, {new Date(a.createdAt).toLocaleString()})</li>)}
        {activity?.length === 0 && <li>No activity yet.</li>}
      </ul>
    </>
  );
}
