import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import TaskModal, { PRIORITIES, STATUSES, same, type Task } from '../components/TaskModal';
import { pairs, useGet, type Options } from '../hooks/useGet';
import { api, errorMessage } from '../services/api';
import { useAppSelector } from '../store';

export default function Tasks({ mine }: { mine?: boolean }) {
  const role = useAppSelector((s) => s.auth.user?.role);
  const [params] = useSearchParams();
  const [q, setQ] = useState({ search: params.get('search') ?? '', status: params.get('status') ?? '', priority: '', project: params.get('project') ?? '', member: params.get('member') ?? '', view: mine ? 'mine' : '', sort: '-createdAt', page: 1 });
  const { data, error, reload } = useGet<{ items: Task[]; pages: number }>('/tasks', q);
  const options = useGet<Options>('/options').data;
  const [editing, setEditing] = useState<Task | 'new'>();
  const [message, setMessage] = useState('');
  const remove = async (t: Task) => {
    if (!window.confirm(`Delete ${t.taskId}?`)) return;
    try { await api.delete(`/tasks/${t.id}`); reload(); } catch (e) { setMessage(errorMessage(e)); }
  };
  const box = 'rounded-md border border-slate-300 bg-white px-2 py-2 text-sm';
  const filter = (key: keyof typeof q, label: string, opts: [string, string][]) => (
    <select aria-label={label} className={box} value={q[key]} onChange={(e) => setQ({ ...q, [key]: e.target.value, page: 1 })}>
      <option value="">{label}</option>{opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  );
  return (
    <>
      <div className="mb-3 flex justify-between">
        <h1 className="text-2xl font-bold">{mine ? 'My tasks' : 'All tasks'}</h1>
        <button className="rounded-md bg-indigo-600 px-4 py-2 text-white" onClick={() => setEditing('new')}>Create task</button>
      </div>
      <div className="mb-3 flex flex-wrap gap-2">
        <input className={box} placeholder="Search title or ID" aria-label="Search tasks" onChange={(e) => setQ({ ...q, search: e.target.value, page: 1 })} />
        {mine && <select aria-label="View" className={box} value={q.view} onChange={(e) => setQ({ ...q, view: e.target.value, page: 1 })}>
          <option value="mine">My tasks</option><option value="created">Created by me</option><option value="assigned">Assigned to me</option><option value="overdue">Overdue</option>
        </select>}
        {filter('status', 'All statuses', same(STATUSES))}
        {filter('priority', 'All priorities', same(PRIORITIES))}
        {filter('project', 'All projects', pairs(options?.projects))}
        {!mine && role !== 'member' && filter('member', 'All members', pairs(options?.users))}
        <select aria-label="Sort" className={box} onChange={(e) => setQ({ ...q, sort: e.target.value, page: 1 })}>
          <option value="-createdAt">Newest first</option><option value="dueDate">By deadline</option>
        </select>
      </div>
      <p className="text-red-600">{error || message}</p>
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b text-slate-500"><tr>{['ID', 'Title', 'Project', 'Assigned to', 'Assigned by', 'Priority', 'Status', 'Due', ''].map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead>
          <tbody>
            {data?.items.map((t) => (
              <tr key={t.id} className="border-b border-slate-100">
                <td className="whitespace-nowrap p-3">{t.taskId}</td><td className="p-3 font-medium">{t.title}</td><td className="p-3">{t.projectName ?? 'Personal'}</td>
                <td className="p-3">{t.assigneeName}</td><td className="p-3">{t.creatorName}</td><td className="p-3">{t.priority}</td><td className="p-3">{t.status}</td>
                <td className={`whitespace-nowrap p-3 ${t.overdue ? 'font-bold text-red-600' : ''}`}>{t.dueDate?.slice(0, 10)}{t.overdue && ' (overdue)'}</td>
                <td className="space-x-3 whitespace-nowrap p-3 text-indigo-700">
                  <button onClick={() => setEditing(t)}>Open</button>
                  {t.editable.includes('title') && <button className="text-red-600" onClick={() => remove(t)}>Delete</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {data?.items.length === 0 && <p className="p-4">No tasks found. Create one or change the filters.</p>}
      </div>
      <div className="mt-3 flex items-center gap-3 text-sm">
        <button className={box} disabled={q.page <= 1} onClick={() => setQ({ ...q, page: q.page - 1 })}>Previous</button>
        Page {q.page} of {data?.pages ?? 1}
        <button className={box} disabled={q.page >= (data?.pages ?? 1)} onClick={() => setQ({ ...q, page: q.page + 1 })}>Next</button>
      </div>
      {editing && options && <TaskModal task={editing} options={options}
        onClose={(saved) => { setEditing(undefined); if (saved) reload(); }} />}
    </>
  );
}
