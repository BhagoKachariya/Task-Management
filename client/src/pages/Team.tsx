import { Link } from 'react-router-dom';
import { useCallback, useEffect, useState } from 'react';
import MemberForm from '../components/MemberForm';
import { api, errorMessage } from '../services/api';
import { useAppSelector } from '../store';
import type { User } from '../types';

export default function Team() {
  const me = useAppSelector((s) => s.auth.user)!;
  const [data, setData] = useState<{ items: User[]; pages: number }>();
  const [query, setQuery] = useState({ search: '', role: '', page: 1 });
  const [editing, setEditing] = useState<User | 'new'>();
  const [message, setMessage] = useState('');

  const load = useCallback((signal?: AbortSignal) =>
    api.get('/users', { params: query, signal }).then((r) => setData(r.data))
      .catch((e) => { if (!signal?.aborted) setMessage(errorMessage(e)); }), [query]);
  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const act = async (question: string, request: () => Promise<unknown>, done: string) => {
    if (!window.confirm(question)) return;
    try { await request(); setMessage(done); await load(); } catch (e) { setMessage(errorMessage(e)); }
  };
  const box = 'rounded-md border border-slate-300 bg-white px-3 py-2';
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-bold">Team members</h1>
        <input className={box} placeholder="Search name or email" aria-label="Search members"
          onChange={(e) => setQuery({ ...query, search: e.target.value, page: 1 })} />
        <select className={box} aria-label="Filter by role" onChange={(e) => setQuery({ ...query, role: e.target.value, page: 1 })}>
          <option value="">All roles</option><option value="admin">Admin</option><option value="manager">Manager</option><option value="member">Team member</option>
        </select>
        <button className="rounded-md bg-indigo-600 px-4 py-2 text-white" onClick={() => setEditing('new')}>Add member</button>
      </div>
      {message && <p role="status" className="mb-3 rounded-md bg-indigo-50 p-3 text-sm">{message}</p>}
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b text-slate-500">
            <tr>{['Name', 'Email', 'Role', 'Department', 'Designation', 'Status', 'Actions'].map((h) => <th key={h} className="p-3">{h}</th>)}</tr>
          </thead>
          <tbody>
            {data?.items.map((u) => (
              <tr key={u.id} className="border-b border-slate-100 hover:bg-slate-50">
                <td className="p-3 font-medium"><Link className="text-indigo-700 underline" to={`/tasks?member=${u.id}`}>{u.fullName}</Link></td><td className="p-3">{u.email}</td><td className="p-3">{u.role}</td>
                <td className="p-3">{u.department}</td><td className="p-3">{u.designation}</td>
                <td className="p-3">{u.isActive ? 'Active' : 'Inactive'}</td>
                <td className="space-x-3 whitespace-nowrap p-3 text-indigo-700">
                  <button onClick={() => setEditing(u)}>Edit</button>
                  {u.id !== me.id && <>
                    <button onClick={() => act(`${u.isActive ? 'Deactivate' : 'Activate'} ${u.fullName}?`, () => api.put(`/users/${u.id}`, { isActive: !u.isActive }), 'Status updated')}>
                      {u.isActive ? 'Deactivate' : 'Activate'}</button>
                    <button className="text-red-600" onClick={() => act(`Delete ${u.fullName}? This cannot be undone.`, () => api.delete(`/users/${u.id}`), 'Member deleted')}>Delete</button>
                  </>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {data?.items.length === 0 && <p className="p-4">No members match your search.</p>}
      </div>
      <div className="mt-3 flex items-center gap-3 text-sm">
        <button className={box} disabled={query.page <= 1} onClick={() => setQuery({ ...query, page: query.page - 1 })}>Previous</button>
        Page {query.page} of {data?.pages ?? 1}
        <button className={box} disabled={query.page >= (data?.pages ?? 1)} onClick={() => setQuery({ ...query, page: query.page + 1 })}>Next</button>
      </div>
      {editing && <MemberForm member={editing === 'new' ? undefined : editing}
        onClose={(saved) => { setEditing(undefined); if (saved) { setMessage('Member saved'); load(); } }} />}
    </>
  );
}
