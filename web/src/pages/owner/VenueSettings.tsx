import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, Chip, PageFrame, fieldClass } from "@/components/PageFrame";

interface Rule { weekdays: number[] | null; from: string; to: string; price: number }
interface S { name: string; slotMinutes: number; paymentWindowMinutes: number; minSlots: number; maxSlots: number; maxAdvanceDays: number; rules: Rule[]; units: { id: string; name: string }[]; unitRules: Record<string, Rule[] | null> }

const DAYS: [number, string][] = [[1, "Mon"], [2, "Tue"], [3, "Wed"], [4, "Thu"], [5, "Fri"], [6, "Sat"], [0, "Sun"]];
const WINDOWS: [number, string][] = [[60, "1 hour"], [120, "2 hours"], [240, "4 hours"], [720, "12 hours"], [1440, "1 day"], [2880, "2 days"], [4320, "3 days"], [10080, "7 days"]];
const ADVANCE: [number, string][] = [[7, "1 week"], [30, "1 month"], [60, "2 months"], [90, "3 months"], [180, "6 months"], [365, "1 year"]];
const fmtT = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
// Whole hours normally; half hours only when slots are 90 minutes. A value already saved is always kept in the list.
const timeOptions = (step: number, cur: string, end: boolean) => {
  const out = Array.from({ length: Math.floor(1440 / step) + 1 }, (_, i) => fmtT(i * step)).filter((t) => (end ? t !== "00:00" : t !== "24:00"));
  return out.includes(cur) ? out : [...out, cur].sort();
};
const label = (t: string) => { const [h, m] = t.split(":").map(Number); return t === "24:00" ? "12:00 am (end)" : `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`; };

function Select({ value, onChange, children, label: l }: { value: string | number; onChange: (v: string) => void; children: React.ReactNode; label: string }) {
  return <select aria-label={l} className={`${fieldClass} !mt-0`} value={value} onChange={(e) => onChange(e.target.value)}>{children}</select>;
}

export function VenueSettings() {
  const { slug = "" } = useParams();
  const [s, setS] = useState<S | null>(null);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [scope, setScope] = useState("");

  useEffect(() => {
    fetch(`/api/owner/venues/${slug}/settings`, { cache: "no-store" }).then(async (r) => {
      if (r.status === 401) return location.replace("/signin");
      const d = await r.json();
      if (!r.ok) throw new Error(d.error ?? "Could not load");
      setS(d);
    }).catch((e) => setError(e.message));
  }, [slug]);

  if (error && !s) return <PageFrame title="Venue settings" back={`/owner/${slug}`}><p className="mt-5 text-sm text-muted">{error}</p></PageFrame>;
  if (!s) return <PageFrame title="Venue settings" back={`/owner/${slug}`}><p className="mt-5 text-sm text-muted">Loading...</p></PageFrame>;

  const upd = (patch: Partial<S>) => { setS({ ...s, ...patch }); setSaved(false); };
  // Rules being edited: the venue prices, or one hall's own prices.
  const own = scope ? s.unitRules[scope] : s.rules;
  const rules = own ?? s.rules;
  const setRules = (next: Rule[]) => (scope ? upd({ unitRules: { ...s.unitRules, [scope]: next } }) : upd({ rules: next }));
  const setRule = (i: number, p: Partial<Rule>) => setRules(rules.map((r, j) => (j === i ? { ...r, ...p } : r)));
  const toggleDay = (i: number, d: number) => { const cur = rules[i].weekdays ?? []; setRule(i, { weekdays: cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d] }); };
  const step = s.slotMinutes === 90 ? 30 : 60;
  const per = s.slotMinutes === 60 ? "hour" : `${s.slotMinutes} min`;

  async function save() {
    setBusy(true); setError(""); setSaved(false);
    const r = await fetch(`/api/owner/venues/${slug}/settings`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(s) });
    if (r.ok) setSaved(true); else setError((await r.json().catch(() => ({}))).error ?? "Could not save.");
    setBusy(false);
  }

  return (
    <PageFrame title="Venue settings" subtitle={s.name} back={`/owner/${slug}`} width="max-w-2xl">
      <div className="mt-4 space-y-4">
        <Card>
          <div className="flex items-center justify-between gap-4"><div><h2 className="text-base font-semibold">Venue details</h2><p className="mt-1 text-sm text-muted">Name, photos, hours, halls, payment details</p></div><Button asChild variant="outline" className="h-10 px-4 text-sm"><Link to={`/owner/${slug}/edit`}>Edit</Link></Button></div>
        </Card>
        <Card>
          <div className="flex items-center justify-between gap-4"><div><h2 className="text-base font-semibold">Venue site</h2><p className="mt-1 text-sm text-muted">Logo, tagline, cover, sections, banner, links</p></div><Button asChild variant="outline" className="h-10 px-4 text-sm"><Link to={`/owner/${slug}/site`}>Customize</Link></Button></div>
        </Card>
        <Card>
          <h2 className="text-base font-semibold">Booking rules</h2>
          <div className="mt-4 grid grid-cols-2 gap-4">
            <label className="col-span-2 block text-sm font-medium">Hold unpaid requests for
              <select className={fieldClass} value={s.paymentWindowMinutes} onChange={(e) => upd({ paymentWindowMinutes: Number(e.target.value) })}>
                {!WINDOWS.some(([v]) => v === s.paymentWindowMinutes) && <option value={s.paymentWindowMinutes}>{s.paymentWindowMinutes} minutes</option>}
                {WINDOWS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
              <span className="mt-1.5 block text-xs font-normal text-muted">After this, an unpaid request is released. You can change it for one booking from the dashboard.</span>
            </label>
            <label className="col-span-2 block text-sm font-medium">Longest booking
              <select className={fieldClass} value={s.maxSlots} onChange={(e) => upd({ maxSlots: Number(e.target.value) })}>{[1, 2, 3, 4, 5, 6, 8, 10, 12].map((n) => <option key={n} value={n}>{n} × {s.slotMinutes} min</option>)}</select>
            </label>
            <label className="col-span-2 block text-sm font-medium">Book up to
              <select className={fieldClass} value={s.maxAdvanceDays} onChange={(e) => upd({ maxAdvanceDays: Number(e.target.value) })}>
                {!ADVANCE.some(([v]) => v === s.maxAdvanceDays) && <option value={s.maxAdvanceDays}>{s.maxAdvanceDays} days</option>}
                {ADVANCE.map(([v, l]) => <option key={v} value={v}>{l} ahead</option>)}
              </select>
            </label>
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between"><h2 className="text-base font-semibold">Pricing</h2><Button variant="outline" className="h-9 px-3 text-sm" onClick={() => setRules([...rules, { weekdays: null, from: "00:00", to: "24:00", price: rules[0]?.price ?? 0 }])} disabled={!!scope && own === null || rules.length >= 12}><Plus size={15} className="mr-1" />Add rule</Button></div>
          <p className="mt-1 text-sm text-muted">Price per {per}. If rules overlap, the most specific one wins: a rule for chosen days beats one for every day.</p>
          {s.units.length > 1 && (
            <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
              <Chip on={!scope} onClick={() => setScope("")}>All</Chip>
              {s.units.map((u) => <Chip key={u.id} on={scope === u.id} onClick={() => setScope(u.id)}>{u.name}</Chip>)}
            </div>
          )}
          {scope && (
            <label className="mt-3 flex items-center gap-2.5 text-sm"><input type="checkbox" className="h-4 w-4 accent-[var(--brand)]" checked={own === null} onChange={(e) => upd({ unitRules: { ...s.unitRules, [scope]: e.target.checked ? null : s.rules.map((r) => ({ ...r })) } })} />Use the venue prices for this {s.units.find((u) => u.id === scope)?.name}</label>
          )}
          <ul className="mt-4 space-y-3">
            {(scope && own === null ? [] : rules).map((r, i) => (
              <li key={i} className="rounded-xl border border-line bg-bg p-4">
                <p className="text-xs font-medium text-muted">Days {r.weekdays === null || r.weekdays.length === 0 ? "(every day)" : ""}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {DAYS.map(([d, n]) => <Chip key={d} on={!!r.weekdays?.includes(d)} onClick={() => toggleDay(i, d)}>{n}</Chip>)}
                </div>
                <div className="mt-4 grid grid-cols-3 gap-3">
                  <label className="block text-xs font-medium text-muted">From<Select label="From" value={r.from} onChange={(v) => setRule(i, { from: v })}>{timeOptions(step, r.from, false).map((t) => <option key={t} value={t}>{label(t)}</option>)}</Select></label>
                  <label className="block text-xs font-medium text-muted">To<Select label="To" value={r.to} onChange={(v) => setRule(i, { to: v })}>{timeOptions(step, r.to, true).map((t) => <option key={t} value={t}>{label(t)}</option>)}</Select></label>
                  <label className="block text-xs font-medium text-muted">Price (Rs)<input aria-label="Price" className={`${fieldClass} !mt-0`} type="number" min={0} value={r.price} onChange={(e) => setRule(i, { price: Number(e.target.value) })} /></label>
                </div>
                {rules.length > 1 && <button type="button" className="mt-3 flex items-center gap-1.5 text-sm text-muted hover:text-fg" onClick={() => setRules(rules.filter((_, j) => j !== i))}><Trash2 size={14} />Remove rule</button>}
              </li>
            ))}
          </ul>
        </Card>

        {error && <p role="alert" className="text-sm" style={{ color: "var(--danger)" }}>{error}</p>}
        {saved && <p role="status" className="text-sm" style={{ color: "var(--brand)" }}>Saved.</p>}
        <Button className="w-full" onClick={save} disabled={busy}>{busy ? "Saving..." : "Save changes"}</Button>
      </div>
    </PageFrame>
  );
}
