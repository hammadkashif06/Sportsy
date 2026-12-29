import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Ban, CalendarDays, CheckCircle2, CircleDollarSign, Clock, ExternalLink, Phone, Settings, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, Chip, PageFrame, fieldClass } from "@/components/PageFrame";
import { SlideTabs } from "@/components/SlideTabs";
import { Insights } from "@/pages/owner/Insights";
import { Team } from "@/pages/owner/Team";
import { payWithin, pkr } from "@/lib/api";

export interface DashData {
  venue: { name: string; slug: string; slotMinutes: number };
  role: string; can: { manage: boolean; team: boolean; edit: boolean };
  stats: { totalBookings: number; revenue: number; monthRevenue: number; awaiting: number };
  bookings: { id: string; unit: string; unitId: string; expiresAt: string | null; startsAt: string; endsAt: string; status: string; price: number; customer: { name: string; username: string | null; phone: string | null } | null }[];
}
type Booking = DashData["bookings"][number];

const fmt = (iso: string, o: Intl.DateTimeFormatOptions) => new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Karachi", ...o });
const dayText = (iso: string) => fmt(iso, { weekday: "short", day: "numeric", month: "short" });
const timeText = (b: Booking) => `${fmt(b.startsAt, { hour: "numeric", minute: "2-digit", hour12: true })} to ${fmt(b.endsAt, { hour: "numeric", minute: "2-digit", hour12: true })}`;

function Stat({ Icon, label, value }: { Icon: typeof Wallet; label: string; value: string }) {
  return (
    <Card className="flex items-center gap-3 !p-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-tag text-tag-fg"><Icon size={17} /></span>
      <div className="min-w-0">
        <p className="truncate text-base font-semibold leading-tight tracking-tight sm:text-lg">{value}</p>
        <p className="truncate text-xs text-muted">{label}</p>
      </div>
    </Card>
  );
}

function BookingRow({ b, can, busy, onAct, onMove, onExpiry }: { b: Booking; can: boolean; busy: boolean; onAct: (id: string, status: string) => void; onMove: (b: Booking) => void; onExpiry: (id: string, minutes: number | null) => void }) {
  const blocked = b.status === "blocked";
  const past = new Date(b.endsAt).getTime() <= Date.now();
  return (
    <li className="rounded-2xl border border-line bg-card p-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{blocked ? "Blocked by you" : b.customer?.name}</p>
          {!blocked && b.customer && (
            <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-sm text-muted">
              {b.customer.username && <span>@{b.customer.username}</span>}
              {b.customer.phone && <a href={`tel:${b.customer.phone}`} className="flex items-center gap-1 hover:underline"><Phone size={13} />{b.customer.phone}</a>}
              {!b.customer.username && !b.customer.phone && <span>Signed-in customer</span>}
            </p>
          )}
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${b.status === "confirmed" ? "bg-tag text-tag-fg" : b.status === "awaiting_payment" ? "bg-[var(--cta)] text-[var(--cta-fg)]" : "border border-line text-muted"}`}>
          {{ confirmed: "Confirmed", awaiting_payment: "Awaiting payment", cancelled: "Cancelled", blocked: "Blocked" }[b.status]}
        </span>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[13px]">
        <span>{dayText(b.startsAt)} · {timeText(b)} · <span className="text-muted">{b.unit}</span></span>
        {!blocked && <span className="font-semibold">{pkr(b.price)}</span>}
      </div>
      {b.status === "awaiting_payment" && !past && <p className="mt-1 text-sm font-medium" style={{ color: "var(--cta)" }}>{payWithin(b.expiresAt)}</p>}
      {can && !past && (b.status === "awaiting_payment" || b.status === "confirmed" || blocked) && (
        <div className="mt-3 flex gap-2 border-t border-line pt-3">
          {b.status === "awaiting_payment" && <Button className="h-9 flex-1 px-3 text-[13px]" disabled={busy} onClick={() => onAct(b.id, "confirmed")}><CheckCircle2 size={16} className="mr-1.5" />Mark paid</Button>}
          <Button variant="outline" className="h-9 flex-1 px-3 text-[13px]" disabled={busy} onClick={() => onAct(b.id, "cancelled")}>{blocked ? "Unblock" : "Cancel booking"}</Button>
        </div>
      )}
      {can && !past && !blocked && (b.status === "awaiting_payment" || b.status === "confirmed") && (
        <div className="mt-2 flex gap-2">
          <Button variant="outline" className="h-9 flex-1 px-3 text-[13px]" disabled={busy} onClick={() => onMove(b)}>Change time</Button>
          {b.status === "awaiting_payment" && (
            <select aria-label="Payment window" className="h-9 flex-1 rounded-xl border border-line bg-card px-2 text-[13px]" value="" disabled={busy}
              onChange={(e) => { const v = e.target.value; if (v) onExpiry(b.id, v === "none" ? null : Number(v)); }}>
              <option value="">Hold for...</option>
              <option value="60">1 hour</option><option value="240">4 hours</option><option value="1440">1 day</option><option value="2880">2 days</option><option value="10080">7 days</option><option value="none">No deadline</option>
            </select>
          )}
        </div>
      )}
    </li>
  );
}

function BlockSheet({ data, slug, onClose, onDone }: { data: DashData; slug: string; onClose: () => void; onDone: () => void }) {
  const [units, setUnits] = useState<{ id: string; name: string }[]>([]);
  const [f, setF] = useState({ date: new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 10), unitId: "", start: "1080", slots: "1" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const step = data.venue.slotMinutes;
  useEffect(() => { fetch(`/api/venues/${slug}`).then((r) => r.json()).then((v) => { setUnits(v.units); setF((x) => ({ ...x, unitId: v.units[0]?.id ?? "" })); }); }, [slug]);
  const starts = Array.from({ length: Math.floor(1440 / step) }, (_, i) => i * step);
  const label = (m: number) => `${Math.floor(m / 60) % 12 || 12}:${String(m % 60).padStart(2, "0")} ${m < 720 ? "am" : "pm"}`;
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((v) => ({ ...v, [k]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError("");
    const r = await fetch(`/api/owner/venues/${slug}/block`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ unitId: f.unitId, date: f.date, start: Number(f.start), slots: Number(f.slots) }) });
    if (r.ok) return onDone();
    setError((await r.json().catch(() => ({}))).error ?? "Could not block that time."); setBusy(false);
  }
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/50 sm:items-center" onClick={onClose}>
      <form onClick={(e) => e.stopPropagation()} onSubmit={submit} role="dialog" aria-modal="true" aria-label="Block a time" className="w-full max-w-md rounded-t-3xl border border-line bg-card p-6 sm:rounded-3xl">
        <h2 className="text-lg font-semibold">Block a time</h2>
        <p className="mt-1 text-sm text-muted">Customers will see this time as booked.</p>
        <div className="mt-5 grid grid-cols-2 gap-4">
          <label className="col-span-2 block text-sm font-medium">Date<input className={fieldClass} type="date" value={f.date} onChange={set("date")} required /></label>
          {units.length > 1 && <label className="col-span-2 block text-sm font-medium">Hall or pitch<select className={fieldClass} value={f.unitId} onChange={set("unitId")}>{units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select></label>}
          <label className="block text-sm font-medium">From<select className={fieldClass} value={f.start} onChange={set("start")}>{starts.map((m) => <option key={m} value={m}>{label(m)}</option>)}</select></label>
          <label className="block text-sm font-medium">Slots<select className={fieldClass} value={f.slots} onChange={set("slots")}>{[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n} × {step} min</option>)}</select></label>
        </div>
        {error && <p role="alert" className="mt-3 text-sm" style={{ color: "var(--danger)" }}>{error}</p>}
        <div className="mt-5 flex gap-3"><Button type="button" variant="outline" className="flex-1" onClick={onClose}>Cancel</Button><Button type="submit" className="flex-1" disabled={busy}>{busy ? "Blocking..." : "Block time"}</Button></div>
      </form>
    </div>
  );
}

function MoveSheet({ b, data, slug, onClose, onDone }: { b: Booking; data: DashData; slug: string; onClose: () => void; onDone: () => void }) {
  const step = data.venue.slotMinutes;
  const pk = (iso: string) => new Date(new Date(iso).getTime() + 5 * 3600e3); // Karachi wall time as UTC fields
  const s0 = pk(b.startsAt);
  const [units, setUnits] = useState<{ id: string; name: string }[]>([]);
  const [f, setF] = useState({ date: s0.toISOString().slice(0, 10), unitId: b.unitId, start: String(s0.getUTCHours() * 60 + s0.getUTCMinutes()), slots: String(Math.max(1, Math.round((+new Date(b.endsAt) - +new Date(b.startsAt)) / 60000 / step))) });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { fetch(`/api/venues/${slug}`).then((r) => r.json()).then((v) => setUnits(v.units)); }, [slug]);
  const starts = Array.from({ length: Math.floor(1440 / step) }, (_, i) => i * step);
  const label = (m: number) => `${Math.floor(m / 60) % 12 || 12}:${String(m % 60).padStart(2, "0")} ${m < 720 ? "am" : "pm"}`;
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((v) => ({ ...v, [k]: e.target.value }));
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError("");
    const r = await fetch(`/api/owner/venues/${slug}/bookings/${b.id}/move`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ unitId: f.unitId, date: f.date, start: Number(f.start), slots: Number(f.slots) }) });
    if (r.ok) return onDone();
    setError((await r.json().catch(() => ({}))).error ?? "Could not move this booking."); setBusy(false);
  }
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/50 sm:items-center" onClick={onClose}>
      <form onClick={(e) => e.stopPropagation()} onSubmit={submit} role="dialog" aria-modal="true" aria-label="Change time" className="w-full max-w-md rounded-t-3xl border border-line bg-card p-6 sm:rounded-3xl">
        <h2 className="text-lg font-semibold">Change time</h2>
        <p className="mt-1 text-sm text-muted">{b.customer?.name}. The customer sees the new time on their booking.</p>
        <div className="mt-5 grid grid-cols-2 gap-4">
          <label className="col-span-2 block text-sm font-medium">Date<input className={fieldClass} type="date" value={f.date} onChange={set("date")} required /></label>
          {units.length > 1 && <label className="col-span-2 block text-sm font-medium">Hall or pitch<select className={fieldClass} value={f.unitId} onChange={set("unitId")}>{units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select></label>}
          <label className="block text-sm font-medium">From<select className={fieldClass} value={f.start} onChange={set("start")}>{starts.map((m) => <option key={m} value={m}>{label(m)}</option>)}</select></label>
          <label className="block text-sm font-medium">Slots<select className={fieldClass} value={f.slots} onChange={set("slots")}>{[1, 2, 3, 4, 5, 6, 8, 10, 12].map((n) => <option key={n} value={n}>{n} × {step} min</option>)}</select></label>
        </div>
        {error && <p role="alert" className="mt-3 text-sm" style={{ color: "var(--danger)" }}>{error}</p>}
        <div className="mt-5 flex gap-3"><Button type="button" variant="outline" className="flex-1" onClick={onClose}>Cancel</Button><Button type="submit" className="flex-1" disabled={busy}>{busy ? "Saving..." : "Save"}</Button></div>
      </form>
    </div>
  );
}

export function Dashboard() {
  const { slug = "" } = useParams();
  const [data, setData] = useState<DashData | null>(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<"bookings" | "insights" | "team">("bookings");
  const [filter, setFilter] = useState<"awaiting" | "upcoming" | "past">("awaiting");
  const [busyId, setBusyId] = useState("");
  const [block, setBlock] = useState(false);
  const [moving, setMoving] = useState<Booking | null>(null);
  const [actError, setActError] = useState("");

  const load = useCallback(() => {
    fetch(`/api/owner/venues/${slug}/bookings`, { cache: "no-store" }).then(async (r) => {
      if (r.status === 401) return location.replace("/signin");
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? "Could not load");
      setData(await r.json());
    }).catch((e) => setError(e.message));
  }, [slug]);
  useEffect(load, [load]);

  async function act(id: string, status: string) {
    setBusyId(id); setActError("");
    const r = await fetch(`/api/owner/venues/${slug}/bookings/${id}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ status }) });
    if (!r.ok) setActError((await r.json().catch(() => ({}))).error ?? "Could not update.");
    setBusyId(""); load();
  }

  async function setExpiry(id: string, minutes: number | null) {
    setBusyId(id); setActError("");
    const r = await fetch(`/api/owner/venues/${slug}/bookings/${id}/expiry`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ minutes }) });
    if (!r.ok) setActError((await r.json().catch(() => ({}))).error ?? "Could not update.");
    setBusyId(""); load();
  }

  if (error) return <PageFrame title="Venue" back="/owner"><p className="mt-5 text-sm text-muted">{error}</p></PageFrame>;
  if (!data) return <PageFrame title="Venue" back="/owner"><p className="mt-5 text-sm text-muted">Loading...</p></PageFrame>;

  const now = Date.now();
  const live = (b: Booking) => new Date(b.endsAt).getTime() > now;
  const list = data.bookings.filter((b) =>
    filter === "awaiting" ? b.status === "awaiting_payment" && live(b)
    : filter === "upcoming" ? (b.status === "confirmed" || b.status === "blocked") && live(b)
    : !live(b) || b.status === "cancelled").sort((x, y) => (filter === "past" ? +new Date(y.startsAt) - +new Date(x.startsAt) : +new Date(x.startsAt) - +new Date(y.startsAt)));

  return (
    <PageFrame title={data.venue.name} subtitle={`Your role: ${data.role}`} back="/owner" width="max-w-4xl"
      actions={<div className="flex gap-2">
        {data.can.edit && <Button asChild variant="outline" className="h-8 px-3 text-[13px]"><Link to={`/owner/${data.venue.slug}/settings`}><Settings size={14} className="sm:mr-1.5" /><span className="hidden sm:inline">Settings</span></Link></Button>}
        <Button asChild variant="outline" className="hidden h-8 px-3 text-[13px] sm:inline-flex"><a href={`/v/${data.venue.slug}`}><ExternalLink size={14} className="mr-1.5" />View page</a></Button>
      </div>}>
      <div className={`mt-3 grid-cols-2 gap-2.5 lg:grid-cols-4 ${tab === "insights" ? "hidden" : "grid"}`}>
        <Stat Icon={CalendarDays} label="Confirmed bookings" value={String(data.stats.totalBookings)} />
        <Stat Icon={CircleDollarSign} label="Revenue" value={pkr(data.stats.revenue)} />
        <Stat Icon={Wallet} label="This month" value={pkr(data.stats.monthRevenue)} />
        <Stat Icon={Clock} label="Awaiting payment" value={String(data.stats.awaiting)} />
      </div>

      <div className="mt-3">
        <SlideTabs id="dash-tab" value={tab} onChange={setTab} tabs={[{ id: "bookings", label: "Bookings" }, { id: "insights", label: "Insights" }, ...(data.can.team ? [{ id: "team" as const, label: "Team" }] : [])]} />
      </div>

      {tab === "bookings" ? (
        <>
          <div className="mt-3 flex items-center gap-2 overflow-x-auto">
            <Chip on={filter === "awaiting"} onClick={() => setFilter("awaiting")}>Needs payment{data.stats.awaiting ? ` (${data.stats.awaiting})` : ""}</Chip>
            <Chip on={filter === "upcoming"} onClick={() => setFilter("upcoming")}>Upcoming</Chip>
            <Chip on={filter === "past"} onClick={() => setFilter("past")}>History</Chip>
            {data.can.manage && <Button variant="outline" className="ml-auto h-8 shrink-0 px-2.5 text-[13px]" aria-label="Block time" onClick={() => setBlock(true)}><Ban size={14} className="sm:mr-1.5" /><span className="hidden sm:inline">Block time</span></Button>}
          </div>
          {actError && <p role="alert" className="mt-3 text-sm" style={{ color: "var(--danger)" }}>{actError}</p>}
          {list.length === 0 ? (
            <Card className="mt-3 py-8 text-center text-sm text-muted">{filter === "awaiting" ? "No bookings are waiting for payment." : filter === "upcoming" ? "No upcoming bookings yet." : "Nothing here yet."}</Card>
          ) : (
            <ul className="mt-3 grid gap-2.5 md:grid-cols-2">{list.map((b) => <BookingRow key={b.id} b={b} can={data.can.manage} busy={busyId === b.id} onAct={act} onMove={setMoving} onExpiry={setExpiry} />)}</ul>
          )}
        </>
      ) : tab === "insights" ? <Insights slug={slug} /> : <Team slug={slug} />}

      {moving && <MoveSheet b={moving} data={data} slug={slug} onClose={() => setMoving(null)} onDone={() => { setMoving(null); load(); }} />}
      {block && <BlockSheet data={data} slug={slug} onClose={() => setBlock(false)} onDone={() => { setBlock(false); load(); }} />}
    </PageFrame>
  );
}
