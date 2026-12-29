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
      <svg width={w} height={height} role="img" aria-label="Bar chart" className="block select-none overflow-visible">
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
export function Heatmap({ grid, hourLabel, from, to }: { grid: number[][]; hourLabel: (h: number) => string; from: number; to: number }) {
  const [ref, w] = useWidth();
  const [tip, setTip] = useState<{ d: number; h: number } | null>(null);
  const names = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const order = [1, 2, 3, 4, 5, 6, 0];
  const hours = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  const max = Math.max(...grid.flat(), 1);
  const lab = 34, gap = hours.length > 14 ? 1.5 : 2.5;
  const cw = (w - lab) / hours.length, ch = 24;
  const level = (v: number) => (v === 0 ? 0 : Math.min(5, 1 + Math.floor((v / max) * 4.999)));
  const every = Math.max(1, Math.ceil(40 / cw));
  return (
    <div ref={ref} className="relative select-none" onMouseLeave={() => setTip(null)}>
      <svg width={w} height={order.length * ch + 22} role="img" aria-label="Busiest days and hours" className="block">
        {order.map((d, r) => (
          <g key={d}>
            <text x={0} y={r * ch + ch / 2 + 4} fontSize={11} fill="var(--viz-axis)">{names[r]}</text>
            {hours.map((h, c) => (
              <rect key={h} x={lab + c * cw + gap / 2} y={r * ch + 1} width={Math.max(2, cw - gap)} height={ch - 2} rx={Math.min(4, cw / 3)} fill={`var(--heat-${level(grid[d][h])})`}
                onMouseEnter={() => setTip({ d, h })} onClick={() => setTip({ d, h })} />
            ))}
          </g>
        ))}
        {hours.map((h, c) => c % every === 0 && <text key={h} x={lab + c * cw + (c === hours.length - 1 && every > 1 ? cw : cw / 2)} y={order.length * ch + 15} textAnchor={c === hours.length - 1 && every > 1 ? "end" : "middle"} fontSize={11} fill="var(--viz-axis)">{hourLabel(h)}</text>)}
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

export interface Slice { label: string; value: number; color: string; mark?: string }

// Donut with the total in the middle and a labelled legend (never color alone).
export function Donut({ slices, center, sub, fmt }: { slices: Slice[]; center: string; sub: string; fmt?: (n: number) => string }) {
  const [hover, setHover] = useState<number | null>(null);
  const total = slices.reduce((t, x) => t + x.value, 0);
  const R = 52, C = 2 * Math.PI * R;
  let acc = 0;
  const shown = hover !== null ? slices[hover] : null;
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:gap-6">
      <div className="relative h-36 w-36 shrink-0 select-none">
        <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90" role="img" aria-label="Share chart">
          <circle cx="70" cy="70" r={R} fill="none" stroke="var(--viz-grid)" strokeWidth="16" />
          {total > 0 && slices.map((x, i) => {
            if (!x.value) return null;
            const len = (x.value / total) * C;
            const el = <circle key={x.label} cx="70" cy="70" r={R} fill="none" stroke={x.color} strokeWidth={hover === i ? 19 : 16} strokeDasharray={`${Math.max(0, len - 2)} ${C - Math.max(0, len - 2)}`} strokeDashoffset={-acc} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onClick={() => setHover(hover === i ? null : i)} opacity={hover === null || hover === i ? 1 : 0.4} />;
            acc += len; return el;
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-lg font-semibold leading-tight">{shown ? (fmt ? fmt(shown.value) : shown.value) : center}</span>
          <span className="max-w-[5.5rem] truncate text-[11px] text-muted">{shown ? shown.label : sub}</span>
        </div>
      </div>
      <ul className="w-full min-w-0 flex-1 space-y-2">
        {slices.map((x, i) => (
          <li key={x.label} className="flex items-center gap-2.5 text-sm" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
            {x.mark ? <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white" style={{ background: x.color }}>{x.mark}</span> : <span className="ml-1 mr-0.5 h-3 w-3 shrink-0 rounded-full" style={{ background: x.color }} />}
            <span className="min-w-0 flex-1 truncate text-muted">{x.label}</span>
            <span className="shrink-0 font-semibold">{fmt ? fmt(x.value) : x.value}</span>
            <span className="w-10 shrink-0 text-right text-xs text-muted">{total ? `${Math.round((x.value / total) * 100)}%` : "0%"}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// One horizontal bar per hall, in a fixed color order.
export function HallBars({ rows, format }: { rows: { name: string; value: number; sub: string }[]; format: (n: number) => string }) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <ul className="space-y-3">
      {rows.map((r, i) => (
        <li key={r.name}>
          <div className="flex items-baseline justify-between gap-3 text-sm"><span className="flex min-w-0 items-center gap-2"><span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: `var(--viz-${(i % 4) + 1})` }} /><span className="truncate font-medium">{r.name}</span></span><span className="shrink-0 font-semibold">{format(r.value)}</span></div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[var(--viz-grid)]"><div className="h-full rounded-full" style={{ width: `${Math.max(r.value ? 3 : 0, (r.value / max) * 100)}%`, background: `var(--viz-${(i % 4) + 1})` }} /></div>
          <p className="mt-1 text-xs text-muted">{r.sub}</p>
        </li>
      ))}
    </ul>
  );
}
