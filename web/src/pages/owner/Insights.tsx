import { useEffect, useState } from "react";
import { BarChart3, CircleDollarSign, Clock, Receipt, Table2 } from "lucide-react";
import { Card, Chip } from "@/components/PageFrame";
import { BarChart, compact, Donut, HallBars, Heatmap } from "@/components/charts";
import { pkr } from "@/lib/api";

interface Ins {
  days: number; openHours: { from: number; to: number }; series: { d: string; bookings: number; revenue: number }[]; heat: number[][]; halls: { name: string; bookings: number; revenue: number }[];
  status: { confirmed: number; awaiting: number; cancelled: number };
  totals: { revenue: number; bookings: number; avg: number; awaitingValue: number; cancelled: number };
}
const dateLabel = (d: string, o: Intl.DateTimeFormatOptions) => new Date(d + "T12:00:00Z").toLocaleDateString("en-GB", { timeZone: "UTC", ...o });
const hour = (h: number) => `${h % 12 || 12}${h < 12 ? "am" : "pm"}`;

function Kpi({ Icon, label, value, note }: { Icon: typeof Clock; label: string; value: string; note?: string }) {
  return (
    <Card className="!p-3.5">
      <div className="flex items-center gap-2 text-xs text-muted sm:text-sm"><span className="flex h-7 w-7 items-center justify-center rounded-lg bg-tag text-tag-fg"><Icon size={15} /></span>{label}</div>
      <p className="mt-1.5 text-lg font-semibold tracking-tight sm:text-xl">{value}</p>
      {note && <p className="mt-0.5 text-xs text-muted">{note}</p>}
    </Card>
  );
}

export function Insights({ slug }: { slug: string }) {
  const [days, setDays] = useState(30);
  const [d, setD] = useState<Ins | null>(null);
  const [error, setError] = useState("");
  const [metric, setMetric] = useState<"revenue" | "bookings">("revenue");
  const [table, setTable] = useState(false);

  useEffect(() => {
    setError("");
    fetch(`/api/owner/venues/${slug}/insights?days=${days}`, { cache: "no-store" }).then(async (r) => {
      const j = await r.json(); if (!r.ok) throw new Error(j.error ?? "Could not load"); setD(j);
    }).catch((e) => setError(e.message));
  }, [slug, days]);

  if (error) return <Card className="mt-4 py-8 text-center text-sm text-muted">{error}</Card>;
  if (!d) return <div className="mt-4 grid gap-3 sm:grid-cols-2"><div className="h-64 animate-pulse rounded-2xl border border-line bg-card" /><div className="h-64 animate-pulse rounded-2xl border border-line bg-card" /></div>;

  const format = metric === "revenue" ? pkr : (n: number) => `${n} booking${n === 1 ? "" : "s"}`;
  const data = d.series.map((p) => ({ label: dateLabel(p.d, { weekday: "short", day: "numeric", month: "short" }), short: dateLabel(p.d, { day: "numeric", month: "short" }), value: p[metric], extra: metric === "revenue" ? `${p.bookings} booking${p.bookings === 1 ? "" : "s"}` : pkr(p.revenue) }));
  const empty = d.totals.bookings === 0 && d.status.cancelled === 0;
  const halls = [...d.halls].sort((a, b) => b.revenue - a.revenue || b.bookings - a.bookings);

  return (
    <div className="mt-4 space-y-4">
      <div className="flex items-center gap-2">
        {[7, 30, 90].map((n) => <Chip key={n} on={days === n} onClick={() => setDays(n)}>{n} days</Chip>)}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi Icon={CircleDollarSign} label="Revenue" value={pkr(d.totals.revenue)} note="Confirmed and paid" />
        <Kpi Icon={BarChart3} label="Bookings" value={String(d.totals.bookings)} note={`${d.status.confirmed} confirmed`} />
        <Kpi Icon={Receipt} label="Average booking" value={pkr(d.totals.avg)} />
        <Kpi Icon={Clock} label="Waiting for payment" value={pkr(d.totals.awaitingValue)} note={`${d.status.awaiting} request${d.status.awaiting === 1 ? "" : "s"}`} />
      </div>

      {empty ? (
        <Card className="py-9 text-center"><BarChart3 className="mx-auto text-muted" size={26} /><p className="mt-3 font-medium">No bookings in the last {d.days} days</p><p className="mt-1 text-sm text-muted">Charts appear here as soon as bookings come in.</p></Card>
      ) : (
        <>
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold">{metric === "revenue" ? "Revenue" : "Bookings"} per day</h2>
              <div className="flex items-center gap-2">
                <Chip on={metric === "revenue"} onClick={() => setMetric("revenue")}>Revenue</Chip>
                <Chip on={metric === "bookings"} onClick={() => setMetric("bookings")}>Bookings</Chip>
                <button type="button" aria-label="View as table" aria-pressed={table} onClick={() => setTable(!table)} className={`flex h-9 w-9 items-center justify-center rounded-full border ${table ? "border-[var(--pick-stroke)] bg-[var(--pick-fill)] text-[var(--pick-fg)]" : "border-line bg-card"}`}><Table2 size={16} /></button>
              </div>
            </div>
            <div className="mt-4">
              {table ? (
                <div className="max-h-64 overflow-y-auto pr-1"><table className="w-full table-fixed text-sm"><thead className="sticky top-0 bg-card text-left text-muted"><tr><th className="w-1/2 py-1.5 font-medium">Day</th><th className="w-1/4 py-1.5 text-right font-medium">Bookings</th><th className="w-1/4 py-1.5 text-right font-medium">Revenue</th></tr></thead>
                  <tbody>{d.series.map((p) => <tr key={p.d} className="border-t border-line"><td className="py-1.5">{dateLabel(p.d, { weekday: "short", day: "numeric", month: "short" })}</td><td className="py-1.5 text-right">{p.bookings}</td><td className="py-1.5 text-right">{pkr(p.revenue)}</td></tr>)}</tbody></table></div>
              ) : <BarChart data={data} format={format} />}
            </div>
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <h2 className="text-base font-semibold">Busiest days and hours</h2>
              <p className="mb-3 mt-0.5 text-sm text-muted">When bookings start. Darker means busier.</p>
              <Heatmap grid={d.heat} hourLabel={hour} from={d.openHours.from} to={d.openHours.to} />
            </Card>
            <Card>
              <h2 className="text-base font-semibold">Booking status</h2>
              <p className="mb-3 mt-0.5 text-sm text-muted">Share of all requests in this period</p>
              <Donut center={String(d.status.confirmed + d.status.awaiting + d.status.cancelled)} sub="requests" slices={[
                { label: "Confirmed", value: d.status.confirmed, color: "var(--viz-ok)", mark: "✓" },
                { label: "Awaiting payment", value: d.status.awaiting, color: "var(--viz-wait)", mark: "…" },
                { label: "Cancelled or expired", value: d.status.cancelled, color: "var(--viz-off)", mark: "×" },
              ]} />
            </Card>
          </div>
          {halls.length > 1 && (
            <Card>
              <h2 className="text-base font-semibold">By hall</h2>
              <p className="mb-3 mt-0.5 text-sm text-muted">Revenue share and bookings for each hall</p>
              <div className="grid gap-5 md:grid-cols-2 md:items-center">
                <Donut center={`Rs ${compact(d.totals.revenue)}`} sub="revenue" fmt={pkr} slices={halls.map((h, i) => ({ label: h.name, value: h.revenue, color: `var(--viz-${(i % 4) + 1})` }))} />
                <HallBars rows={halls.map((h) => ({ name: h.name, value: h.bookings, sub: pkr(h.revenue) }))} format={(n) => `${n} booking${n === 1 ? "" : "s"}`} />
              </div>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
