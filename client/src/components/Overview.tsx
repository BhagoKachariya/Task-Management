import { useGet } from '../hooks/useGet';
import type { Overview as Data } from '../types/reports';
import Chart from './Charts';

export default function Overview() {
  const { data, error } = useGet<Data>('/dashboard/overview');
  if (!data) return <div className={`mt-4 h-64 rounded-lg bg-slate-200 ${error ? '' : 'animate-pulse'}`}>{error}</div>;
  const card = 'rounded-lg border border-slate-200 bg-white p-4 text-sm';
  const list = (title: string, items: Data['recent']) => (
    <section className={card}>
      <h2 className="mb-2 font-bold">{title}</h2>
      {items.map((t) => <p key={t.id}>{t.taskId}: {t.title} {t.dueDate && `(due ${t.dueDate.slice(0, 10)})`}</p>)}
      {items.length === 0 && <p>Nothing to show.</p>}
    </section>
  );
  return (
    <div className="mt-4 grid gap-4 lg:grid-cols-2">
      <Chart title="Task completion" data={data.byStatus} series={[['value', '#4f46e5']]} />
      <section className={card}>
        <h2 className="mb-2 font-bold">Project progress</h2>
        {data.projects.map((p) => <label key={p.id} className="mb-2 block">{p.name}: {p.progress}%<progress className="w-full" max={100} value={p.progress} /></label>)}
        {data.projects.length === 0 && <p>No projects yet.</p>}
      </section>
      {list('Upcoming deadlines', data.upcoming)}
      {list('Recently created tasks', data.recent)}
    </div>
  );
}
