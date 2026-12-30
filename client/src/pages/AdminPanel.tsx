import { Link } from 'react-router-dom';
import { useCallback, useEffect, useState } from 'react';
import { Users, Clock, FileText, AlertCircle } from 'lucide-react';
import { api, errorMessage } from '../services/api';
import { useAppSelector } from '../store';
import type { User, UserStatus } from '../types';
import { Button } from '../components/ui';

type Tab = 'pending' | 'users' | 'updates';

export default function AdminPanel() {
  const me = useAppSelector((s) => s.auth.user)!;
  const [tab, setTab] = useState<Tab>('pending');
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [managers, setManagers] = useState<User[]>([]);
  const [todos, setTodos] = useState<any[]>([]);
  const [eods, setEods] = useState<any[]>([]);
  const [query, setQuery] = useState({ user: '', date: '', page: 1 });
  const [approving, setApproving] = useState<{ id: string; role: string; manager: string } | null>(null);
  const [statusFilter, setStatusFilter] = useState<UserStatus | ''>('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const [uRes, mRes, tRes, eRes] = await Promise.all([
        api.get('/users', { params: { search: '', role: '', page: 1 }, signal }),
        api.get('/users', { params: { search: '', role: 'manager', page: 1 }, signal }),
        api.get('/todos', { params: { ...query, page: query.page }, signal }),
        api.get('/eods', { params: { ...query, page: query.page }, signal }),
      ]);
      setAllUsers(uRes.data.items);
      setManagers(mRes.data.items);
      setTodos(tRes.data.items);
      setEods(eRes.data.items);
    } catch (e) {
      if (!signal?.aborted) setError(errorMessage(e));
    }
  }, [query]);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const pending = allUsers.filter((u: User) => u.status === 'pending');

  const approve = async (id: string) => {
    const a = approving;
    if (!a || a.id !== id) return;
    try {
      await api.patch(`/users/${id}/approve`, {
        status: 'approved',
        role: a.role,
        manager: a.manager || undefined,
      });
      setMessage('User approved');
      setApproving(null);
      await load();
    } catch (e) { setError(errorMessage(e)); }
  };

  const reject = async (id: string) => {
    try {
      await api.patch(`/users/${id}/approve`, { status: 'rejected' });
      setMessage('User rejected');
      await load();
    } catch (e) { setError(errorMessage(e)); }
  };

  const toggleActive = async (u: User) => {
    try {
      await api.put(`/users/${u.id}`, { isActive: !u.isActive });
      setMessage(`${u.fullName} ${u.isActive ? 'deactivated' : 'activated'}`);
      await load();
    } catch (e) { setError(errorMessage(e)); }
  };

  const remove = async (id: string) => {
    try {
      await api.delete(`/users/${id}`);
      setMessage('Member removed');
      await load();
    } catch (e) { setError(errorMessage(e)); }
  };

  const box = 'rounded-md border border-slate-300 bg-white px-3 py-2 text-sm';
  const tabBtn = (name: Tab, icon: React.ReactNode, label: string) => (
    <button
      onClick={() => setTab(name)}
      className={`px-3 py-2 text-sm border-b-2 font-medium transition ${
        tab === name ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-500 hover:text-slate-700'
      }`}
    >
      <span className="flex items-center gap-1">{icon} <span>{label}</span></span>
    </button>
  );

  const pendingRows = pending.map((u) => {
    const a = approving?.id === u.id ? approving : null;
    const isMgr = a?.role === 'manager';
    return (
      <tr key={u.id} className="border-b border-slate-100 hover:bg-slate-50">
        <td className="p-3 font-medium">{u.fullName}</td>
        <td className="p-3">{u.email}</td>
        <td className="p-3">{u.department}</td>
        <td className="p-3">{u.designation}</td>
        <td className="p-3">
          {a ? (
            <div className="flex items-center gap-2">
              <select
                className={box}
                value={a.role}
                onChange={(e) => setApproving({ ...a, role: e.target.value })}
                disabled={isMgr && !a.manager}
              >
                <option value="member">Team member</option>
                <option value="manager">Manager</option>
              </select>
              {isMgr && (
                <select className={box} value={a.manager} onChange={(e) => setApproving({ ...a, manager: e.target.value })}>
                  <option value="">Select manager</option>
                  {managers.map((m) => (m.id !== u.id ? <option key={m.id} value={m.id}>{m.fullName}</option> : null))}
                </select>
              )}
              <Button variant="primary" size="sm" onClick={() => approve(u.id)} disabled={isMgr && !a.manager}>
                Approve
              </Button>
              <Button variant="danger" size="sm" onClick={() => reject(u.id)}>Reject</Button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" onClick={() => setApproving({ id: u.id, role: 'member', manager: '' })}>
                Approve
              </Button>
              <Button variant="danger" size="sm" onClick={() => reject(u.id)}>Reject</Button>
            </div>
          )}
        </td>
      </tr>
    );
  });

  const userRows = allUsers.filter((u) => {
    if (statusFilter && u.status !== statusFilter) return false;
    if (query.user && !u.fullName.toLowerCase().includes(query.user.toLowerCase()) && !u.email.toLowerCase().includes(query.user.toLowerCase())) return false;
    return true;
  }).map((u) => {
    const mgrName = managers.find((m) => m.id === u.manager)?.fullName || '—';
    return (
      <tr key={u.id} className="border-b border-slate-100 hover:bg-slate-50">
        <td className="p-3 font-medium">{u.fullName}</td>
        <td className="p-3">{u.email}</td>
        <td className="p-3">{u.role}</td>
        <td className="p-3">
          <span className={`px-2 py-0.5 rounded text-xs font-medium ${
            u.status === 'approved' ? 'bg-green-100 text-green-700' :
            u.status === 'pending' ? 'bg-yellow-100 text-yellow-700' :
            'bg-red-100 text-red-700'
          }`}>{u.status}</span>
        </td>
        <td className="p-3">{mgrName}</td>
        <td className="space-x-2 whitespace-nowrap p-3 text-indigo-700">
          <button onClick={() => toggleActive(u)}>
            {u.isActive ? 'Deactivate' : 'Activate'}
          </button>
          {u.id !== me.id && <button className="text-red-600" onClick={() => remove(u.id)}>Delete</button>}
        </td>
      </tr>
    );
  });

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayISO = today.toISOString().slice(0, 10);

  const updateRows = [
    ...todos.map((t: any) => ({ ...t, type: 'TODO' })),
    ...eods.map((e: any) => ({ ...e, type: 'EOD' })),
  ].sort((a: any, b: any) => new Date(b.date).getTime() - new Date(a.date).getTime()).map((item: any) => (
    <tr key={`${item.type}-${item.user}-${item.date}`} className="border-b border-slate-100 hover:bg-slate-50">
      <td className="p-3 font-medium">{item.user?.fullName || item.user}</td>
      <td className="p-3 mono">{new Date(item.date).toLocaleDateString()}</td>
      <td className="p-3">{item.type}</td>
      <td className="p-3">{item.sentAt ? new Date(item.sentAt).toLocaleString() : 'Draft'}</td>
      <td className="p-3">{item.points?.length ?? 0}</td>
    </tr>
  ));

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Users size={20} className="text-indigo-600" />
          <h1 className="text-2xl font-bold">Admin Panel</h1>
        </div>
        <div className="flex gap-2">
          {tabBtn('pending', <AlertCircle size={14} />, 'Pending Approvals')}
          {tabBtn('users', <Users size={14} />, 'All Members')}
          {tabBtn('updates', <FileText size={14} />, 'TODOs & Updates')}
        </div>
      </div>

      {error && <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {message && <p role="status" className="rounded-md bg-green-50 p-3 text-sm text-green-700">{message}</p>}

      {tab === 'pending' && (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b text-slate-500">
              <tr>
                <th className="p-3">Name</th>
                <th className="p-3">Email</th>
                <th className="p-3">Department</th>
                <th className="p-3">Designation</th>
                <th className="p-3">Action</th>
              </tr>
            </thead>
            <tbody>
              {pending.length === 0 ? (
                <tr><td colSpan={5} className="p-4 text-center text-slate-500">No pending approvals.</td></tr>
              ) : pendingRows}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'users' && (
        <div>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <input className={box} placeholder="Search name or email" aria-label="Search members"
              onChange={(e) => setQuery({ ...query, user: e.target.value, page: 1 })} />
            <select className={box} aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as UserStatus | '')}>
              <option value="">All statuses</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>
            <select className={box} aria-label="Filter by role"
              onChange={(e) => setQuery({ ...query, user: e.target.value, page: 1 })}>
              <option value="">All roles</option>
              <option value="admin">Admin</option>
              <option value="manager">Manager</option>
              <option value="member">Team member</option>
            </select>
          </div>
          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b text-slate-500">
                <tr>
                  <th className="p-3">Name</th>
                  <th className="p-3">Email</th>
                  <th className="p-3">Role</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Manager</th>
                  <th className="p-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {allUsers.length === 0 ? (
                  <tr><td colSpan={6} className="p-4 text-center text-slate-500">No members match your search.</td></tr>
                ) : userRows}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'updates' && (
        <div>
          <div className="grid md:grid-cols-3 gap-4">
            <div className="stack gap-2">
              <label className="text-sm font-medium">Filter by user</label>
              <select className={box} value={query.user}
                onChange={(e) => setQuery({ ...query, user: e.target.value, page: 1 })}>
                <option value="">All users</option>
                {allUsers.map((u) => <option key={u.id} value={u.id}>{u.fullName}</option>)}
              </select>
            </div>
            <div className="stack gap-2">
              <label className="text-sm font-medium">Date</label>
              <input className={box} type="date" value={query.date}
                onChange={(e) => setQuery({ ...query, date: e.target.value, page: 1 })} />
            </div>
          </div>
          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b text-slate-500">
                <tr>
                  <th className="p-3">User</th>
                  <th className="p-3">Date</th>
                  <th className="p-3">Type</th>
                  <th className="p-3">Sent</th>
                  <th className="p-3">Points</th>
                </tr>
              </thead>
              <tbody>
                {updateRows.length === 0 ? (
                  <tr><td colSpan={5} className="p-4 text-center text-slate-500">No updates yet.</td></tr>
                ) : updateRows}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
