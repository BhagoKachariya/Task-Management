import Chart from '../components/Charts';
import { useGet } from '../hooks/useGet';
import type { MemberStat, Overview } from '../types/reports';

const COLUMNS = ['name', 'total', 'completed', 'pending', 'overdue', 'rate'] as const;
const LABELS = ['Member', 'Total', 'Completed', 'Pending', 'Overdue', 'Completion %'];

export default function Reports() {
  const overview = useGet<Overview>('/dashboard/overview');
  const members = useGet<MemberStat[]>('/dashboard/member-stats');
  const exportCsv = () => {
    // Quote cells and neutralise spreadsheet formulas
    const cell = (v: unknown) => `"${String(v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
    const rows = [LABELS, ...(members.data ?? []).map((m) => COLUMNS.map((c) => m[c]))];
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([rows.map((r) => r.map(cell).join(',')).join('\n')], { type: 'text/csv' }));
    link.download = 'member-productivity.csv';
    link.click();
    URL.revokeObjectURL(link.href);
  };
  return (
    <div className="space-y-4">
      <div className="flex justify-between">
        <h1 className="text-2xl font-bold">Reports and analytics</h1>
        <button className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm" disabled={!members.data} onClick={exportCsv}>Export CSV</button>
      </div>
      <p className="text-red-600">{overview.error || members.error}</p>
      {overview.data && <div className="grid gap-4 lg:grid-cols-2">
        <Chart title="Tasks by status" data={overview.data.byStatus} series={[['value', '#4f46e5']]} />
        <Chart title="Tasks by priority" data={overview.data.byPriority} series={[['value', '#d97706']]} />
      </div>}
      {members.data && <Chart title="Workload by member" data={members.data} series={[['completed', '#16a34a'], ['pending', '#4f46e5']]} />}
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead><tr>{LABELS.map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead>
          <tbody>{members.data?.map((m) => <tr key={m.id} className="border-t border-slate-100">{COLUMNS.map((c) => <td key={c} className="p-3">{m[c]}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}
