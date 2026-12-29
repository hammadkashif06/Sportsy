import { useState } from "react";
import { Plus, Trash2, X } from "lucide-react";
import { Card, Chip, fieldClass } from "@/components/PageFrame";
import { PhotoGrid } from "@/components/owner/PhotoGrid";

export interface UnitF { id?: string; name: string; description: string; facilities: string[]; keepPhotos: string[]; addPhotos: string[] }
export interface HourF { weekday: number; open: boolean; opens: string; closes: string }
export interface FormF {
  name: string; type: "indoor" | "ground"; areaId: string; address: string; phone: string; description: string; pay: string;
  slotMinutes: number; published: boolean; hours: HourF[]; units: UnitF[]; keepPhotos: string[]; addPhotos: string[]; price?: number;
}
export interface AreaO { id: string; name: string; city: string }

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const ORDER = [1, 2, 3, 4, 5, 6, 0];
const IDEAS = ["Floodlights", "Turf", "Parking", "Washroom", "Seating", "Canteen", "Changing room", "Scoreboard"];
export const defaultHours = (): HourF[] => Array.from({ length: 7 }, (_, d) => ({ weekday: d, open: true, opens: "09:00", closes: "23:00" }));
export const newUnit = (type: string, n: number): UnitF => ({ name: `${type === "indoor" ? "Hall" : "Pitch"} ${n}`, description: "", facilities: [], keepPhotos: [], addPhotos: [] });
const is24 = (h: HourF) => h.opens === "00:00" && h.closes >= "23:59";

const Field = ({ t, children, hint }: { t: string; children: React.ReactNode; hint?: string }) => (
  <label className="block text-sm font-medium">{t}{children}{hint && <span className="mt-1 block text-xs font-normal text-muted">{hint}</span>}</label>
);

export function VenueForm({ v, set, areas, mode }: { v: FormF; set: (p: Partial<FormF>) => void; areas: AreaO[]; mode: "create" | "edit" }) {
  const [sel, setSel] = useState(0);
  const [idea, setIdea] = useState("");
  const word = v.type === "indoor" ? "Hall" : "Pitch";
  const u = v.units[Math.min(sel, v.units.length - 1)];
  const ui = v.units.indexOf(u);
  const setUnit = (p: Partial<UnitF>) => set({ units: v.units.map((x, i) => (i === ui ? { ...x, ...p } : x)) });
  const setHour = (wd: number, p: Partial<HourF>) => set({ hours: v.hours.map((h) => (h.weekday === wd ? { ...h, ...p } : h)) });
  const allDay = v.hours.every((h) => h.open && is24(h));
  const addFacility = (f: string) => { const t = f.trim(); if (t && !u.facilities.includes(t) && u.facilities.length < 12) setUnit({ facilities: [...u.facilities, t] }); setIdea(""); };

  return (
    <div className="space-y-4">
      {mode === "edit" && (
        <Card>
          <div className="flex items-center justify-between gap-4">
            <div><h2 className="text-base font-semibold">{v.published ? "Visible to customers" : "Hidden"}</h2><p className="mt-0.5 text-sm text-muted">{v.published ? "People can find and book this venue." : "Not shown in search and can't be booked. Existing bookings stay."}</p></div>
            <Chip on={v.published} onClick={() => set({ published: !v.published })}>{v.published ? "Hide" : "Show"}</Chip>
          </div>
        </Card>
      )}

      <Card>
        <h2 className="text-base font-semibold">Basics</h2>
        <div className="mt-3 space-y-3.5">
          <Field t="Venue name"><input className={fieldClass} value={v.name} onChange={(e) => set({ name: e.target.value })} required maxLength={80} placeholder="e.g. Falcon Indoor Arena" /></Field>
          <div className="flex gap-2"><Chip on={v.type === "indoor"} onClick={() => set({ type: "indoor" })}>Indoor hall</Chip><Chip on={v.type === "ground"} onClick={() => set({ type: "ground" })}>Outdoor ground</Chip></div>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <Field t="Area"><select className={fieldClass} value={v.areaId} onChange={(e) => set({ areaId: e.target.value })}>{areas.map((a) => <option key={a.id} value={a.id}>{a.name}, {a.city}</option>)}</select></Field>
            <Field t="Phone or WhatsApp" hint="Customers see this after booking."><input className={fieldClass} value={v.phone} onChange={(e) => set({ phone: e.target.value })} required inputMode="tel" maxLength={30} placeholder="0300 1234567" /></Field>
          </div>
          <Field t="Address"><input className={fieldClass} value={v.address} onChange={(e) => set({ address: e.target.value })} maxLength={200} /></Field>
          <Field t="About the venue"><textarea className={`${fieldClass} h-auto py-3`} rows={3} value={v.description} onChange={(e) => set({ description: e.target.value })} maxLength={600} /></Field>
        </div>
      </Card>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold">Opening hours</h2>
          <div className="flex gap-2">
            <Chip on={allDay} onClick={() => set({ hours: v.hours.map((h) => ({ ...h, open: true, opens: "00:00", closes: "23:59" })) })}>Open 24/7</Chip>
          </div>
        </div>
        <p className="mt-1 text-sm text-muted">Tap a day to mark it closed.</p>
        <div className="mt-3 space-y-2.5">
          {ORDER.map((wd) => { const h = v.hours.find((x) => x.weekday === wd)!; return (
            <div key={wd} className="grid grid-cols-[3.5rem_1fr_1fr] items-center gap-2">
              <Chip on={h.open} onClick={() => setHour(wd, { open: !h.open })}>{DAYS[wd].slice(0, 3)}</Chip>
              {h.open ? (<>
                <input aria-label={`${DAYS[wd]} opens`} className={`${fieldClass} !mt-0 !h-10 !px-2.5`} type="time" value={h.opens} onChange={(e) => setHour(wd, { opens: e.target.value })} required />
                <input aria-label={`${DAYS[wd]} closes`} className={`${fieldClass} !mt-0 !h-10 !px-2.5`} type="time" value={h.closes} onChange={(e) => setHour(wd, { closes: e.target.value })} required />
              </>) : <span className="col-span-2 text-sm text-muted">Closed</span>}
            </div>); })}
        </div>
        <div className="mt-4"><Field t="Slot length"><select className={fieldClass} value={v.slotMinutes} onChange={(e) => set({ slotMinutes: Number(e.target.value) })}><option value={60}>60 minutes</option><option value={90}>90 minutes</option><option value={120}>120 minutes</option></select></Field></div>
        {mode === "create" && <div className="mt-3.5"><Field t="Price per slot (Rs)" hint="You can add different prices for days and times later, and per hall."><input className={fieldClass} type="number" min={0} value={v.price ?? 0} onChange={(e) => set({ price: Number(e.target.value) })} required /></Field></div>}
      </Card>

      <Card>
        <div className="flex items-center justify-between"><h2 className="text-base font-semibold">{word}s</h2><span className="text-xs text-muted">{v.units.length} of 12</span></div>
        <p className="mt-1 text-sm text-muted">Each {word.toLowerCase()} gets its own tab on your booking page.</p>
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {v.units.map((x, i) => <Chip key={x.id ?? i} on={i === ui} onClick={() => setSel(i)}>{x.name || `${word} ${i + 1}`}</Chip>)}
          {v.units.length < 12 && <button type="button" onClick={() => { set({ units: [...v.units, newUnit(v.type, v.units.length + 1)] }); setSel(v.units.length); }} className="flex h-9 shrink-0 items-center gap-1 rounded-full border border-dashed border-line px-3 text-sm text-muted hover:text-fg"><Plus size={14} />Add</button>}
        </div>
        <div className="mt-3 space-y-3.5 rounded-xl border border-line bg-bg p-3.5">
          <Field t={`${word} name`}><input className={fieldClass} value={u.name} onChange={(e) => setUnit({ name: e.target.value })} maxLength={40} required /></Field>
          <Field t="Description"><textarea className={`${fieldClass} h-auto py-3`} rows={2} value={u.description} onChange={(e) => setUnit({ description: e.target.value })} maxLength={400} placeholder="Size, surface, who it suits" /></Field>
          <div>
            <p className="text-sm font-medium">Facilities</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {u.facilities.map((f) => <span key={f} className="flex items-center gap-1 rounded-full bg-tag py-1 pl-3 pr-1.5 text-sm text-tag-fg">{f}<button type="button" aria-label={`Remove ${f}`} onClick={() => setUnit({ facilities: u.facilities.filter((x) => x !== f) })}><X size={14} /></button></span>)}
              {IDEAS.filter((f) => !u.facilities.includes(f)).slice(0, 5).map((f) => <button key={f} type="button" onClick={() => addFacility(f)} className="rounded-full border border-dashed border-line px-3 py-1 text-sm text-muted hover:text-fg">+ {f}</button>)}
            </div>
            <input className={`${fieldClass} !h-10`} value={idea} placeholder="Add your own and press Enter" maxLength={40} onChange={(e) => setIdea(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addFacility(idea); } }} />
          </div>
          <div><p className="mb-2 text-sm font-medium">Photos of this {word.toLowerCase()}</p><PhotoGrid small max={4} keep={u.keepPhotos} add={u.addPhotos} onChange={(k, a) => setUnit({ keepPhotos: k, addPhotos: a })} /></div>
          {v.units.length > 1 && <button type="button" onClick={() => { set({ units: v.units.filter((_, i) => i !== ui) }); setSel(0); }} className="flex items-center gap-1.5 text-sm text-muted hover:text-fg"><Trash2 size={14} />Remove this {word.toLowerCase()}</button>}
        </div>
        {mode === "edit" && <p className="mt-2.5 text-xs text-muted">One with bookings can't be removed, only renamed.</p>}
      </Card>

      <Card>
        <h2 className="text-base font-semibold">How customers pay you</h2>
        <textarea className={`${fieldClass} h-auto py-3`} rows={3} value={v.pay} onChange={(e) => set({ pay: e.target.value })} maxLength={400} placeholder="e.g. Easypaisa 0300 1234567 (Name). Send a screenshot on WhatsApp." />
      </Card>

      <Card>
        <h2 className="text-base font-semibold">Venue photos</h2>
        <p className="mb-3 mt-1 text-sm text-muted">Up to 8. The first one is your cover.</p>
        <PhotoGrid max={8} keep={v.keepPhotos} add={v.addPhotos} onChange={(k, a) => set({ keepPhotos: k, addPhotos: a })} />
      </Card>
    </div>
  );
}

