import { useState } from 'react';
import { useGet } from '../hooks/useGet';
import { api, errorMessage } from '../services/api';

type Entry = { id: string; by: string; createdAt: string; text?: string; message?: string };
type Details = { comments: Entry[]; activity: Entry[]; attachments: { id: string; name: string }[] };
const when = (d: string) => new Date(d).toLocaleString();

export default function TaskDetails({ taskId }: { taskId: string }) {
  const { data, error, reload } = useGet<Details>(`/tasks/${taskId}/details`);
  const [text, setText] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    try { await action(); setMessage(''); reload(); } catch (e) { setMessage(errorMessage(e)); }
    setBusy(false);
  };
  const post = () => {
    if (text.trim() && !busy) run(async () => { await api.post(`/tasks/${taskId}/comments`, { text }); setText(''); });
  };
  const upload = (file?: File) => {
    if (!file) return;
    const body = new FormData();
    body.append('file', file);
    run(() => api.post(`/tasks/${taskId}/attachments`, body));
  };
  const download = (id: string, name: string) => run(async () => {
    const { data: blob } = await api.get(`/tasks/${taskId}/attachments/${id}`, { responseType: 'blob' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = name;
    link.click();
    URL.revokeObjectURL(link.href);
  });
  return (
    <div className="space-y-2 text-sm">
      <p className="text-red-600">{error || message}</p>
      <h3 className="font-bold">Attachments</h3>
      {data?.attachments.map((a) => <button type="button" key={a.id} className="block text-indigo-700 underline" onClick={() => download(a.id, a.name)}>{a.name}</button>)}
      <input type="file" aria-label="Add attachment" disabled={busy} onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ''; }} />
      <h3 className="font-bold">Comments</h3>
      {data?.comments.map((c) => <p key={c.id}><b>{c.by}</b> ({when(c.createdAt)}): {c.text}</p>)}
      <div className="flex gap-2">
        <input className="min-w-0 flex-1 rounded-md border border-slate-300 px-3 py-2" placeholder="Write a comment" value={text}
          onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); post(); } }} />
        <button type="button" disabled={busy} className="rounded-md border px-3" onClick={post}>Post comment</button>
      </div>
      <details>
        <summary className="font-bold">Activity</summary>
        {data?.activity.map((a) => <p key={a.id}>{a.by} {a.message} ({when(a.createdAt)})</p>)}
      </details>
    </div>
  );
}
