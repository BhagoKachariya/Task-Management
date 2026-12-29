import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

export default function Chart({ title, data, series }: { title: string; data: object[]; series: [string, string][] }) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4">
      <h2 className="mb-2 font-bold">{title}</h2>
      <ResponsiveContainer width="100%" height={260}>
        <BarChart data={data}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="name" fontSize={11} /><YAxis allowDecimals={false} width={30} />
          <Tooltip contentStyle={{ color: '#0f172a' }} />
          {series.length > 1 && <Legend />}
          {series.map(([key, color]) => <Bar key={key} dataKey={key} name={key === 'value' ? 'Tasks' : key} fill={color} stackId="a" />)}
        </BarChart>
      </ResponsiveContainer>
    </section>
  );
}
