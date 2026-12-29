import { useState } from 'react';
import { Link } from 'react-router-dom';
import FormModal, { type Field } from '../components/FormModal';
import { pairs, useGet, type Options } from '../hooks/useGet';
import { api, errorMessage } from '../services/api';
import { useAppSelector } from '../store';

type Project = { id: string; name: string; key: string; description?: string; status: string; manager?: string; members: string[]; startDate?: string; endDate?: string; tasks: number; progress: number };

export default function Projects() {
  const admin = useAppSelector((s) => s.auth.user?.role === 'admin');
  const { data, error, reload } = useGet<Project[]>('/projects');
  const options = useGet<Options>('/options').data;
  const [editing, setEditing] = useState<Partial<Project>>();
  const [message, setMessage] = useState('');
  const users = pairs(options?.users);
  const fields: Field[] = [
    { name: 'name', label: 'Project name', required: true }, { name: 'key', label: 'Project key (e.g. WEB)', required: true },
    { name: 'description', label: 'Description', type: 'area' },
    { name: 'startDate', label: 'Start date', type: 'date' }, { name: 'endDate', label: 'End date', type: 'date' },
    { name: 'manager', label: 'Project manager', type: 'select', options: [['', 'None'], ...users] },
    { name: 'members', label: 'Team members (Ctrl+click for several)', type: 'multi', options: users },
    { name: 'status', label: 'Status', type: 'select', options: ['Planned', 'Active', 'Completed', 'Archived'].map((s) => [s, s]) },
  ];
  const remove = async (p: Project) => {
    if (!window.confirm(`Delete ${p.name}?`)) return;
    try { await api.delete(`/projects/${p.id}`); reload(); } catch (e) { setMessage(errorMessage(e)); }
  };
  return (
    <>
      <div className="mb-4 flex justify-between">
        <h1 className="text-2xl font-bold">Projects</h1>
        {admin && <button className="rounded-md bg-indigo-600 px-4 py-2 text-white" onClick={() => setEditing({ status: 'Active', members: [] })}>Create project</button>}
      </div>
      <p className="text-red-600">{error || message}</p>
      {data?.length === 0 && <p>No projects yet.</p>}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {data?.map((p) => (
          <div key={p.id} className="rounded-lg border border-slate-200 bg-white p-4">
            <h2 className="font-bold">{p.name} <span className="text-sm font-normal text-slate-500">{p.key}</span></h2>
            <p className="text-sm">{p.description}</p>
            <p className="my-2 text-sm">{p.status}, {p.tasks} tasks, {p.progress}% complete</p>
            <progress className="w-full" max={100} value={p.progress} />
            <div className="mt-2 flex gap-3 text-sm text-indigo-700">
              <Link to={`/tasks?project=${p.id}`}>View tasks</Link>
              {admin && <><button onClick={() => setEditing(p)}>Edit</button><button className="text-red-600" onClick={() => remove(p)}>Delete</button></>}
            </div>
          </div>
        ))}
      </div>
      {editing && options && <FormModal title={editing.id ? 'Edit project' : 'Create project'} fields={fields}
        values={Object.fromEntries(fields.map((f) => {
          const v = editing[f.name as keyof Project] ?? (f.type === 'multi' ? [] : '');
          return [f.name, f.type === 'date' ? String(v).slice(0, 10) : v];
        }))}
        onSave={(v) => (editing.id ? api.put(`/projects/${editing.id}`, v) : api.post('/projects', v))}
        onClose={(saved) => { setEditing(undefined); if (saved) reload(); }} />}
    </>
  );
}
