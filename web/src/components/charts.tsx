import { useEffect, useRef, useState } from "react";

// Small SVG charts for the owner dashboard. Colors come from the --viz-* tokens in index.css.

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(320);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const ro = new ResizeObserver(() => setW(Math.max(200, Math.round(el.clientWidth))));
    ro.observe(el); setW(Math.max(200, Math.round(el.clientWidth)));
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

const niceMax = (v: number) => {
  if (v <= 0) return 4;
  const p = 10 ** Math.floor(Math.log10(v)); const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
};
export const compact = (n: number) => (n >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${+(n / 1e3).toFixed(n >= 1e4 ? 0 : 1)}k` : String(n));

export interface Datum { label: string; short: string; value: number; extra?: string }

// Vertical bars over time with hover or tap details.
export function BarChart({ data, format, height = 190, tickEvery }: { data: Datum[]; format: (n: number) => string; height?: number; tickEvery?: number }) {
  const [ref, w] = useWidth();
  const [hover, setHover] = useState<number | null>(null);
  const pad = { l: 38, r: 6, t: 8, b: 22 };
  const iw = w - pad.l - pad.r, ih = height - pad.t - pad.b;
  const max = niceMax(Math.max(...data.map((d) => d.value), 0));
  const step = iw / data.length;
  const bw = Math.max(3, Math.min(26, step - 3));
  const every = tickEvery ?? Math.max(1, Math.ceil(data.length / Math.max(2, Math.floor(iw / 56))));
  const y = (v: number) => pad.t + ih - (v / max) * ih;
  const h = hover !== null ? data[hover] : null;
  return (
    <div ref={ref} className="relative" onMouseLeave={() => setHover(null)}>
      <svg width={w} height={height} role="img" aria-label="Bar chart" className="block overflow-visible">
        {[0, 0.5, 1].map((f) => (
          <g key={f}>
            <line x1={pad.l} x2={w - pad.r} y1={y(max * f)} y2={y(max * f)} stroke="var(--viz-grid)" strokeWidth={1} />
            <text x={pad.l - 6} y={y(max * f) + 4} textAnchor="end" fontSize={11} fill="var(--viz-axis)">{compact(Math.round(max * f))}</text>
          </g>
        ))}
        {data.map((d, i) => {
          const x = pad.l + i * step + (step - bw) / 2;
          const bh = Math.max(d.value > 0 ? 2 : 0, (d.value / max) * ih);
          return (
            <g key={i} onMouseEnter={() => setHover(i)} onClick={() => setHover(i)}>
              <rect x={pad.l + i * step} y={pad.t} width={step} height={ih} fill="transparent" />
              {bh > 0 && <path d={`M${x} ${pad.t + ih} V${pad.t + ih - bh + Math.min(4, bh)} Q${x} ${pad.t + ih - bh} ${x + Math.min(4, bw / 2)} ${pad.t + ih - bh} H${x + bw - Math.min(4, bw / 2)} Q${x + bw} ${pad.t + ih - bh} ${x + bw} ${pad.t + ih - bh + Math.min(4, bh)} V${pad.t + ih} Z`} fill="var(--viz-bar)" opacity={hover === null || hover === i ? 1 : 0.45} />}
              {i % every === 0 && <text x={x + bw / 2} y={height - 6} textAnchor="middle" fontSize={11} fill="var(--viz-axis)">{d.short}</text>}
            </g>
          );
        })}
      </svg>
      {h && hover !== null && (
        <div className="pointer-events-none absolute z-10 -translate-x-1/2 rounded-lg border border-line bg-card px-2.5 py-1.5 text-xs shadow-md" style={{ left: Math.min(w - 70, Math.max(70, pad.l + hover * step + step / 2)), top: 0 }}>
          <p className="font-medium text-fg">{h.label}</p><p className="text-muted">{format(h.value)}{h.extra ? ` · ${h.extra}` : ""}</p>
        </div>
      )}
    </div>
  );
}

// Weekday by hour grid: darker means more bookings.
export function Heatmap({ grid, hourLabel }: { grid: number[][]; hourLabel: (h: number) => string }) {
  const [ref, w] = useWidth();
  const [tip, setTip] = useState<{ d: number; h: number } | null>(null);
  const names = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const order = [1, 2, 3, 4, 5, 6, 0];
  const used = grid.flatMap((r) => r.map((v, h) => (v ? h : -1))).filter((h) => h >= 0);
  const lo = used.length ? Math.min(...used) : 8, hi = used.length ? Math.max(...used) : 22;
  const hours = Array.from({ length: Math.max(hi - lo + 1, 6) }, (_, i) => lo + i).filter((h) => h < 24);
  const max = Math.max(...grid.flat(), 1);
  const lab = 34, gap = 2;
  const cw = (w - lab) / hours.length, ch = 24;
  const level = (v: number) => (v === 0 ? 0 : Math.min(5, 1 + Math.floor((v / max) * 4.999)));
  const every = Math.max(1, Math.ceil(46 / cw));
  return (
    <div ref={ref} className="relative" onMouseLeave={() => setTip(null)}>
      <svg width={w} height={order.length * ch + 22} role="img" aria-label="Busiest days and hours" className="block">
        {order.map((d, r) => (
          <g key={d}>
            <text x={0} y={r * ch + ch / 2 + 4} fontSize={11} fill="var(--viz-axis)">{names[r]}</text>
            {hours.map((h, c) => (
              <rect key={h} x={lab + c * cw + gap / 2} y={r * ch + gap / 2} width={Math.max(2, cw - gap)} height={ch - gap} rx={4} fill={`var(--heat-${level(grid[d][h])})`}
                onMouseEnter={() => setTip({ d, h })} onClick={() => setTip({ d, h })} />
            ))}
          </g>
        ))}
        {hours.map((h, c) => c % every === 0 && <text key={h} x={lab + c * cw + cw / 2} y={order.length * ch + 15} textAnchor="middle" fontSize={11} fill="var(--viz-axis)">{hourLabel(h)}</text>)}
      </svg>
      {tip && (
        <div className="pointer-events-none absolute z-10 -translate-x-1/2 rounded-lg border border-line bg-card px-2.5 py-1.5 text-xs shadow-md" style={{ left: Math.min(w - 60, Math.max(60, lab + hours.indexOf(tip.h) * cw + cw / 2)), top: order.indexOf(tip.d) * ch - 34 }}>
          <p className="font-medium">{names[order.indexOf(tip.d)]} {hourLabel(tip.h)}</p><p className="text-muted">{grid[tip.d][tip.h]} booking{grid[tip.d][tip.h] === 1 ? "" : "s"}</p>
        </div>
      )}
      <div className="mt-2 flex items-center justify-end gap-1.5 text-xs text-muted">Fewer{[0, 1, 2, 3, 4, 5].map((l) => <span key={l} className="h-3 w-4 rounded-[3px]" style={{ background: `var(--heat-${l})` }} />)}More</div>
    </div>
  );
}

// One horizontal bar per hall, in a fixed color order.
export function HallBars({ rows, format }: { rows: { name: string; value: number; sub: string }[]; format: (n: number) => string }) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <ul className="space-y-3.5">
      {rows.map((r, i) => (
        <li key={r.name}>
          <div className="flex items-baseline justify-between gap-3 text-sm"><span className="flex min-w-0 items-center gap-2"><span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: `var(--viz-${(i % 4) + 1})` }} /><span className="truncate font-medium">{r.name}</span></span><span className="shrink-0 font-semibold">{format(r.value)}</span></div>
          <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-[var(--viz-grid)]"><div className="h-full rounded-full" style={{ width: `${Math.max(r.value ? 3 : 0, (r.value / max) * 100)}%`, background: `var(--viz-${(i % 4) + 1})` }} /></div>
          <p className="mt-1 text-xs text-muted">{r.sub}</p>
        </li>
      ))}
    </ul>
  );
}

// Share of bookings by state: one bar split in segments, always with labels.
export function StatusBar({ confirmed, awaiting, cancelled }: { confirmed: number; awaiting: number; cancelled: number }) {
  const total = confirmed + awaiting + cancelled;
  const parts = [
    { k: "Confirmed", n: confirmed, c: "var(--viz-ok)", mark: "✓" },
    { k: "Awaiting payment", n: awaiting, c: "var(--viz-wait)", mark: "…" },
    { k: "Cancelled or expired", n: cancelled, c: "var(--viz-off)", mark: "×" },
  ];
  return (
    <div>
      <div className="flex h-3 gap-0.5 overflow-hidden rounded-full" role="img" aria-label="Booking status split">
        {total === 0 ? <div className="h-full w-full bg-[var(--viz-grid)]" /> : parts.filter((p) => p.n).map((p) => <div key={p.k} style={{ width: `${(p.n / total) * 100}%`, background: p.c }} />)}
      </div>
      <ul className="mt-3 grid gap-2 sm:grid-cols-3">
        {parts.map((p) => (
          <li key={p.k} className="flex items-center gap-2 text-sm"><span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white" style={{ background: p.c }}>{p.mark}</span><span className="text-muted">{p.k}</span><span className="ml-auto font-semibold sm:ml-1">{p.n}{total ? ` (${Math.round((p.n / total) * 100)}%)` : ""}</span></li>
        ))}
      </ul>
    </div>
  );
}
