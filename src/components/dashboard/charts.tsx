"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  type TooltipContentProps,
  type TooltipValueType,
  XAxis,
  YAxis,
} from "recharts";
import { formatCents } from "@/lib/money";

/*
 * Chart choices (from the dataviz guidelines):
 * - Spending by category = ranked horizontal bars in ONE hue. Ten colours would be
 *   hard to tell apart (especially with colour blindness); the category name on
 *   the axis is the identity, and its colour dot sits beside the name.
 * - Monthly trend = columns with emphasis: the selected month in the accent hue,
 *   other months in grey.
 * - Thin marks (<= 24px), rounded data end, square at the baseline, one value
 *   label per bar, hover tooltip on every bar, and a table view underneath.
 */

const AXIS_TICK = { fill: "var(--viz-text-secondary)", fontSize: 12 };

export type CategorySpend = { name: string; color: string; spentCents: number };

/** Short money for axes: $1.2K, $850. */
function compactDollars(cents: number): string {
  const dollars = cents / 100;
  return dollars >= 1000 ? `$${(dollars / 1000).toFixed(1)}K` : `$${Math.round(dollars)}`;
}

function ValueTooltip({
  active,
  payload,
  label,
}: TooltipContentProps<TooltipValueType, string | number>) {
  if (!active || !payload?.length) return null;
  const value = Number(payload[0].value ?? 0);
  return (
    <div className="rounded-md border bg-popover px-3 py-2 text-sm shadow-md">
      {/* Value first and strong; the name is secondary. */}
      <div className="font-semibold">{formatCents(value)}</div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </div>
  );
}

/** Ranked horizontal bars: where the money went this month. */
export function SpendingByCategoryChart({ data }: { data: CategorySpend[] }) {
  if (data.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">No spending this month.</p>
    );
  }
  const rowHeight = 36;
  const colorByName = new Map(data.map((d) => [d.name, d.color]));

  return (
    <figure>
      <div style={{ height: data.length * rowHeight + 16 }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            layout="vertical"
            margin={{ top: 0, right: 72, bottom: 0, left: 0 }}
            accessibilityLayer
          >
            <XAxis type="number" hide />
            <YAxis
              type="category"
              dataKey="name"
              width={140}
              axisLine={false}
              tickLine={false}
              tick={(props) => {
                const { x, y, payload } = props as {
                  x: number;
                  y: number;
                  payload: { value: string };
                };
                return (
                  <g transform={`translate(${x},${y})`}>
                    <circle
                      cx={-128}
                      cy={0}
                      r={4}
                      fill={colorByName.get(payload.value) ?? "var(--viz-muted)"}
                    />
                    <text x={-118} y={0} dy={4} textAnchor="start" {...AXIS_TICK}>
                      {payload.value}
                    </text>
                  </g>
                );
              }}
            />
            <Tooltip content={ValueTooltip} cursor={{ fill: "var(--muted)" }} />
            <Bar dataKey="spentCents" fill="var(--viz-accent)" barSize={20} radius={[0, 4, 4, 0]}>
              <LabelList
                dataKey="spentCents"
                position="right"
                formatter={(v) => formatCents(Number(v))}
                style={{ fill: "var(--foreground)", fontSize: 12 }}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <TableView
        caption="Spending by category"
        headers={["Category", "Spent"]}
        rows={data.map((d) => [d.name, formatCents(d.spentCents)])}
      />
    </figure>
  );
}

export type MonthTotal = { month: string; label: string; outCents: number };

/** Six columns of monthly spending; the selected month is highlighted. */
export function MonthlyTrendChart({ data, selected }: { data: MonthTotal[]; selected: string }) {
  return (
    <figure>
      <div className="h-56">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 20, right: 8, bottom: 0, left: 0 }}
            accessibilityLayer
          >
            <CartesianGrid vertical={false} stroke="var(--viz-grid)" />
            <XAxis dataKey="label" axisLine={false} tickLine={false} tick={AXIS_TICK} />
            <YAxis
              axisLine={false}
              tickLine={false}
              tick={AXIS_TICK}
              tickFormatter={(v) => compactDollars(Number(v))}
              width={52}
            />
            <Tooltip content={ValueTooltip} cursor={{ fill: "var(--muted)" }} />
            <Bar dataKey="outCents" barSize={24} radius={[4, 4, 0, 0]}>
              {data.map((d) => (
                <Cell
                  key={d.month}
                  fill={d.month === selected ? "var(--viz-accent)" : "var(--viz-muted)"}
                />
              ))}
              {/* Label only the selected month; the axis and tooltip carry the rest. */}
              <LabelList
                dataKey="outCents"
                position="top"
                content={(props) => {
                  const { x, y, width, value, index } = props as {
                    x: number;
                    y: number;
                    width: number;
                    value: number;
                    index: number;
                  };
                  if (data[index]?.month !== selected || !value) return null;
                  return (
                    <text
                      x={x + width / 2}
                      y={y - 6}
                      textAnchor="middle"
                      fontSize={12}
                      fill="var(--foreground)"
                    >
                      {compactDollars(value)}
                    </text>
                  );
                }}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <TableView
        caption="Spending per month"
        headers={["Month", "Spent"]}
        rows={data.map((d) => [d.label, formatCents(d.outCents)])}
      />
    </figure>
  );
}

/** Every chart's numbers as a plain table, for screen readers and anyone who prefers it. */
function TableView({
  caption,
  headers,
  rows,
}: {
  caption: string;
  headers: string[];
  rows: string[][];
}) {
  return (
    <details className="mt-2 text-sm">
      <summary className="cursor-pointer text-xs text-muted-foreground">View as table</summary>
      <table className="mt-2 w-full text-left">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="text-xs text-muted-foreground">
            {headers.map((h) => (
              <th key={h} className="py-1 font-medium last:text-right">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r[0]} className="border-t">
              {r.map((cell, i) => (
                <td key={i} className="py-1 last:text-right tabular-nums">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}
