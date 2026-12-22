import { useState, type ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button, Card } from "./ui";

export interface Series { key: string; name: string; color: string }
type Row = Record<string, string | number>;

const axis = { stroke: "var(--line)", tick: { fill: "var(--muted)", fontSize: 13 }, tickLine: false } as const;
const tooltip = {
  contentStyle: { background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 12, color: "var(--ink)", maxWidth: 340, whiteSpace: "normal" as const },
  labelStyle: { color: "var(--ink)", fontWeight: 600 },
  itemStyle: { color: "var(--ink)" },
};
const legend = <Legend itemSorter={null} iconType="circle" iconSize={10} formatter={(v) => <span style={{ color: "var(--ink)" }}>{v}</span>} />;

/** A chart card. Every chart can also be read as a table. */
export function ChartCard({ title, text, rows, columns, empty, children, className }: {
  title: string; text?: string; rows: Row[]; columns: { key: string; name: string }[]; empty?: boolean; children: ReactNode; className?: string;
}) {
  const [table, setTable] = useState(false);
  return (
    <Card className={`min-w-0 p-5 ${className ?? ""}`}>
      <div className="flex items-start justify-between gap-3">
        <div><h2 className="font-bold">{title}</h2>{text && <p className="text-sm text-muted">{text}</p>}</div>
        {!empty && <Button look="ghost" className="-mt-2 -mr-2 shrink-0 !px-3 text-sm" onClick={() => setTable(!table)}>{table ? "Show chart" : "Show table"}</Button>}
      </div>
      <div className="mt-4">
        {empty ? <p className="flex h-56 items-center justify-center text-muted">Nothing to show yet. This fills in as people take part.</p>
          : table ? (
            <div className="max-h-72 overflow-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-surface"><tr>{columns.map((c) => <th key={c.key} className="px-2 py-1.5 text-left font-semibold text-muted">{c.name}</th>)}</tr></thead>
                <tbody>{rows.map((r, i) => <tr key={i} className="border-t border-line">{columns.map((c) => <td key={c.key} className="px-2 py-1.5 tabular-nums">{r[c.key]}</td>)}</tr>)}</tbody>
              </table>
            </div>
          ) : children}
      </div>
    </Card>
  );
}

const shortDay = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

export function DailyLines({ rows, series }: { rows: Row[]; series: Series[] }) {
  return (
    <ResponsiveContainer width="100%" height={270}>
      <LineChart data={rows} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--line)" />
        <XAxis dataKey="date" {...axis} tickFormatter={shortDay} minTickGap={28} />
        <YAxis {...axis} axisLine={false} allowDecimals={false} />
        <Tooltip {...tooltip} labelFormatter={(d) => shortDay(String(d))} cursor={{ stroke: "var(--muted)" }} />
        {series.length > 1 && legend}
        {series.map((s) => <Line key={s.key} dataKey={s.key} name={s.name} stroke={s.color} strokeWidth={2} dot={false} activeDot={{ r: 5, stroke: "var(--surface)", strokeWidth: 2 }} isAnimationActive={false} />)}
      </LineChart>
    </ResponsiveContainer>
  );
}

export function Columns({ rows, x, series, stacked, labels, tooltipLabel, hideTicks, day }: {
  rows: Row[]; x: string; series: Series[]; stacked?: boolean; labels?: boolean; tooltipLabel?: (row: Row) => string; hideTicks?: boolean; day?: boolean;
}) {
  return (
    <ResponsiveContainer width="100%" height={270}>
      <BarChart data={rows} margin={{ top: 20, right: 12, left: -16, bottom: 0 }} barGap={2} barCategoryGap={rows.length > 40 ? 1 : "20%"}>
        <CartesianGrid vertical={false} stroke="var(--line)" />
        <XAxis dataKey={x} {...axis} tick={hideTicks ? false : axis.tick} minTickGap={day ? 28 : 5} interval={day ? undefined : 0} tickFormatter={day ? shortDay : undefined} />
        <YAxis {...axis} axisLine={false} allowDecimals={false} />
        <Tooltip {...tooltip} cursor={{ fill: "var(--sunken)" }}
          labelFormatter={(label, payload) => (tooltipLabel && payload?.[0] ? tooltipLabel(payload[0].payload as Row) : day ? shortDay(String(label)) : String(label))} />
        {series.length > 1 && legend}
        {series.map((s, i) => (
          <Bar key={s.key} dataKey={s.key} name={s.name} fill={s.color} maxBarSize={24} stackId={stacked ? "all" : undefined}
            stroke={stacked ? "var(--surface)" : undefined} strokeWidth={stacked ? 1 : 0}
            radius={!stacked || i === series.length - 1 ? [4, 4, 0, 0] : 0} isAnimationActive={false}
            label={labels ? { position: "top", fill: "var(--ink)", fontSize: 13 } : undefined} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

export function Meter({ percent, label }: { percent: number; label: string }) {
  return (
    <div>
      <p className="text-5xl font-bold tracking-tight">{percent}%</p>
      <div role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-label={label} className="mt-4 h-3 overflow-hidden rounded-full bg-sunken">
        <div className="h-full rounded-full bg-[var(--series-1)]" style={{ width: `${percent}%` }} />
      </div>
      <p className="mt-2 text-sm text-muted">{label}</p>
    </div>
  );
}
