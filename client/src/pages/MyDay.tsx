import { useCallback, useEffect, useState } from 'react';
import { api, errorMessage } from '../services/api';
import { useGet } from '../hooks/useGet';
import { Button, PriorityLabel, StatusBadge } from '../components/ui';
import { PRIORITIES, dueLabel } from '../components/taskTypes';

type Point = { id: string; taskId: string; title: string; priority: string; status: string; description?: string; own?: boolean; dueDate?: string; overdue: boolean };
type Day = { todo: Point[]; completed: Point[]; progress: Point[]; blockers: string; sentAt?: string };
const card = 'md-card';
const field = 'md-field';

export default function MyDay() {
  const { data, error, reload } = useGet<Day>('/my-day');
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [edit, setEdit] = useState<{ id: string; title: string; description: string; priority: string }>();
  // Edited text is kept for today in this browser
  const draftKey = `myday-draft-${new Date().toDateString()}`;
  const [drafts, setDrafts] = useState<{ task?: string; update?: string }>(() => {
    try { return JSON.parse(localStorage.getItem(draftKey) ?? '{}'); } catch { return {}; }
  });
  useEffect(() => {
    try { localStorage.setItem(draftKey, JSON.stringify(drafts)); } catch { /* memory only */ }
  }, [draftKey, drafts]);
  const [tab, setTab] = useState<'task' | 'update'>('task');
  const [priority, setPriority] = useState('Medium');
  const [blockers, setBlockers] = useState<string>();
  const [message, setMessage] = useState('');
  const [ai, setAi] = useState<Record<string, string>>({});
  const [aiNote, setAiNote] = useState('');
  const [writing, setWriting] = useState(false);
  // Changes only when a task is added, renamed or moved, so AI is not called needlessly
  const signature = data ? [...data.todo, ...data.completed].map((t) => `${t.taskId}:${t.status}:${t.title}:${t.description}`).join('|') : '';
  const write = useCallback(async () => {
    setWriting(true);
    try {
      const r = (await api.post<{ points: Record<string, string>; sample?: boolean }>('/my-day/ai')).data;
      setAi(r.points); setAiNote(r.sample ? 'Sample points: Gemini is not connected in this demo.' : '');
    } catch (e) { setAiNote(errorMessage(e)); }
    finally { setWriting(false); }
  }, []);
  useEffect(() => {
    if (!signature) return;
    const timer = setTimeout(write, 800);
    return () => clearTimeout(timer);
  }, [signature, write]);
  const run = async (request: () => Promise<unknown>, done: string) => {
    try { await request(); setMessage(done); reload(); } catch (e) { setMessage(errorMessage(e)); }
  };
  if (!data) return <p className="p-6">{error || 'Loading…'}</p>;
  const note = blockers ?? data.blockers;
  const word = (t: Point) => ai[t.taskId] ?? (t.description ? `${t.title} - ${t.description}` : t.title);
  const date = new Date().toLocaleDateString('en-GB').replace(/\//g, '-');
  const block = (heading: string, lines: string[]) => `${heading} ( ${date} ) :\n\n${lines.map((l) => `• ${l}`).join('\n')}`;
  const taskLines = [...data.todo, ...data.completed].map(word);
  const updateLines = [
    ...data.completed.map((t) => `${word(t)} (Completed)`),
    ...data.progress.map((t) => `${word(t)} (${t.status})`),
    ...(note.trim() ? [`Blocker: ${note.trim()}`] : []),
  ];
  const copy = (text: string) => navigator.clipboard.writeText(text).then(() => setMessage('Copied'), () => setMessage('Copy is blocked here. Select the text instead.'));
  const preview = (heading: string, lines: string[], empty: string) => {
    const key = heading === 'Today Task' ? 'task' as const : 'update' as const;
    const draft = drafts[key];
    const text = draft ?? (lines.length ? block(heading, lines) : '');
    return (
      <div className="md-format">
        <textarea className={`${field} w-full`} rows={10} aria-label={`${heading} text`} value={text} placeholder={empty} onChange={(e) => setDrafts({ ...drafts, [key]: e.target.value })} />
        {draft !== undefined && <p className="md-muted">Edited by you. New task changes are not added until you reset.</p>}
        <div className="flex flex-wrap gap-2 mt-2">
          <Button disabled={!text} onClick={() => copy(text)}>Copy {heading}</Button>
          {draft !== undefined && <Button onClick={() => setDrafts({ ...drafts, [key]: undefined })}>Reset to auto text</Button>}
        </div>
      </div>
    );
  };
  const saveEdit = () => {
    if (!edit) return;
    const { id, ...body } = edit;
    if (body.title.trim().length < 2) return setMessage('Write a task name first');
    run(async () => { await api.put(`/tasks/${id}`, body); setEdit(undefined); }, 'Task updated');
  };
  const remove = async (t: Point) => {
    if (!window.confirm(`Delete "${t.title}"?`)) return;
    run(() => api.delete(`/tasks/${t.id}`), 'Task deleted');
  };
  const row = (t: Point, done: boolean) => edit?.id === t.id ? (
    <li key={t.id} className="md-row md-edit">
      <label>Task name<textarea className={field} rows={3} autoFocus value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} /></label>
      <label>Details<textarea className={field} rows={2} value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })} /></label>
      <label>Priority<select className={field} value={edit.priority} onChange={(e) => setEdit({ ...edit, priority: e.target.value })}>{PRIORITIES.map((p) => <option key={p}>{p}</option>)}</select></label>
      <div className="flex gap-2">
        <Button variant="primary" onClick={saveEdit}>Save changes</Button>
        <Button onClick={() => setEdit(undefined)}>Cancel</Button>
      </div>
    </li>
  ) : (
    <li key={t.id} className="md-row">
      <input type="checkbox" checked={done} aria-label={`${done ? 'Reopen' : 'Complete'} ${t.title}`}
        onChange={() => run(() => api.patch(`/tasks/${t.id}/status`, { status: done ? 'To Do' : 'Completed' }), done ? `${t.taskId} is back in TODO` : `${t.taskId} added to today’s update`)} />
      <div className="min-w-0 flex-1">
        <p className={done ? 'md-done' : 'font-medium'}>{t.title}</p>
        {(ai[t.taskId] ?? t.description) && <p className="md-muted">{ai[t.taskId] ?? t.description}</p>}
        <p className="md-meta">
          <span>{t.taskId}</span><PriorityLabel priority={t.priority} /><StatusBadge status={t.status} />{!done && <span>{dueLabel(t)}</span>}
        </p>
      </div>
      {t.own && <div className="md-actions">
        <Button size="sm" aria-label={`Edit ${t.title}`} onClick={() => setEdit({ id: t.id, title: t.title, description: t.description ?? '', priority: t.priority })}>Edit</Button>
        <Button size="sm" aria-label={`Delete ${t.title}`} onClick={() => remove(t)}>Delete</Button>
      </div>}
    </li>
  );

  const done = data.completed.length;
  const total = done + data.todo.length;

  const overdue = data.todo.filter((t) => t.overdue).length;
  const today = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <div className="md">
      <header className="md-head">
        <h1>My day</h1>
        <p className="md-muted">{today}</p>
        <Button variant="primary" onClick={() => {
          setTitle(''); setDetails(''); setPriority('Medium'); setEdit(undefined); setMessage('');
          document.getElementById('new-task')?.focus();
        }}>+ New task</Button>
      </header>
      <div className="md-stats">
        <div><b>{data.todo.length}</b><span className="md-muted">To do</span></div>
        <div><b>{done}</b><span className="md-muted">Done today</span></div>
        <div className={overdue ? 'bad' : ''}><b>{overdue}</b><span className="md-muted">Overdue</span></div>
      </div>
      {message && <p role="status" className="md-card">{message}</p>}

      <div className="md-cols">
        <div className="md-col">
          <section className={card}>
            <h2>Add a task</h2>
            <form className="md-add" onSubmit={(e) => {
              e.preventDefault();
              if (title.trim().length < 2) return setMessage('Write a task name first');
              run(async () => { await api.post('/tasks', { title: title.trim(), description: details.trim(), priority, status: 'To Do', dueDate: new Date().toISOString().slice(0, 10) }); if (drafts.task !== undefined) setDrafts({ ...drafts, task: `${drafts.task}\n• ${title.trim()}${details.trim() ? ` - ${details.trim()}` : ''}` });
                setTitle(''); setDetails(''); }, 'Task added to your list');
            }}>
              <label className="md-wide">Task name<textarea id="new-task" className={field} rows={3} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Example: Fix the login page" /></label>
              <label>Priority<select className={field} value={priority} onChange={(e) => setPriority(e.target.value)}>{PRIORITIES.map((p) => <option key={p}>{p}</option>)}</select></label>
              <label className="md-wide">Details (optional)<textarea className={field} rows={2} value={details} onChange={(e) => setDetails(e.target.value)} placeholder="What needs to be done?" /></label>
              <Button type="submit" variant="primary">Add task</Button>
            </form>
          </section>

          <section className={card}>
            <h2>Your tasks</h2>
            {data.todo.length ? <ul>{data.todo.map((t) => row(t, false))}</ul> : <p className="md-muted">{done ? 'All done. Great work.' : 'No tasks yet. Add your first task above.'}</p>}
            {done > 0 && <><h3>Done today</h3><ul>{data.completed.map((t) => row(t, true))}</ul></>}
          </section>
        </div>

        <aside className={`${card} md-side`}>
          <h2>Daily report</h2>
          <div className="md-tabs">
            <button type="button" aria-pressed={tab === 'task'} onClick={() => setTab('task')}>Today Task</button>
            <button type="button" aria-pressed={tab === 'update'} onClick={() => setTab('update')}>Today Update</button>
          </div>
          {writing && <p className="md-muted" role="status">AI is writing your points…</p>}
          {aiNote && <p className="md-muted" role="status">{aiNote}</p>}
          {tab === 'task'
            ? preview('Today Task', taskLines, 'Add a task to see your Today Task list.')
            : preview('Today Update', updateLines, 'Tick a finished task to see your Today Update.')}
          <Button onClick={write} disabled={writing || !total}>Rewrite with AI</Button>
          {tab === 'update' && <>
            <textarea className={`${field} w-full mt-3`} rows={2} value={note} onChange={(e) => setBlockers(e.target.value)} placeholder="Is anything stopping your work? (optional)" aria-label="Blockers" />
            <div className="flex flex-wrap items-center gap-2 mt-3">
              <Button variant="primary" disabled={!total} onClick={() => run(() => api.post('/my-day/send', { blockers: note, taskText: drafts.task, updateText: drafts.update }), 'Update sent to your manager')}>Send to manager</Button>
              {data.sentAt && <span className="md-muted">Sent at {new Date(data.sentAt).toLocaleTimeString()}</span>}
            </div>
          </>}
        </aside>
      </div>
    </div>
  );
}
