import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { ImagePlus, Plus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, Chip, PageFrame, fieldClass } from "@/components/PageFrame";
import { resize } from "./NewVenue";

interface D {
  slug: string; name: string; type: "indoor" | "ground"; areaId: string; address: string; phone: string; description: string; pay: string;
  slotMinutes: number; published: boolean;
  hours: { weekday: number; open: boolean; opens: string; closes: string }[];
  units: { id?: string; name: string }[];
  photos: string[];
  areas: { id: string; name: string; city: string }[];
}
const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const ORDER = [1, 2, 3, 4, 5, 6, 0];
const Label = ({ t, children }: { t: string; children: React.ReactNode }) => <label className="block text-sm font-medium">{t}{children}</label>;

export function EditVenue() {
  const { slug = "" } = useParams();
  const [d, setD] = useState<D | null>(null);
  const [added, setAdded] = useState<string[]>([]);
  const [keep, setKeep] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch(`/api/owner/venues/${slug}/details`, { cache: "no-store" }).then(async (r) => {
      if (r.status === 401) return location.replace("/signin");
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? "Could not load");
      setD(j); setKeep(j.photos);
    }).catch((e) => setError(e.message));
  }, [slug]);

  const back = `/owner/${slug}/settings`;
  if (!d) return <PageFrame title="Edit venue" back={back}><p className="mt-8 text-sm text-muted">{error || "Loading..."}</p></PageFrame>;

  const upd = (p: Partial<D>) => { setD({ ...d, ...p }); setSaved(false); };
  const set = (k: keyof D) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => upd({ [k]: e.target.value } as Partial<D>);
  const setHour = (wd: number, p: Partial<D["hours"][number]>) => upd({ hours: d.hours.map((h) => (h.weekday === wd ? { ...h, ...p } : h)) });
  const unitWord = d.type === "indoor" ? "Hall" : "Pitch";
  const total = keep.length + added.length;

  async function addPhotos(e: React.ChangeEvent<HTMLInputElement>) {
    const out: string[] = [];
    for (const fl of [...(e.target.files ?? [])]) { if (total + out.length >= 6) break; try { out.push(await resize(fl)); } catch { /* skip */ } }
    setAdded((p) => [...p, ...out]); setSaved(false); e.target.value = "";
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(""); setSaved(false);
    const r = await fetch(`/api/owner/venues/${slug}/details`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...d, keepPhotos: keep, addPhotos: added }) });
    const j = await r.json().catch(() => ({}));
    if (r.ok) {
      const fresh = await fetch(`/api/owner/venues/${slug}/details`, { cache: "no-store" }).then((x) => x.json());
      setD(fresh); setKeep(fresh.photos); setAdded([]); setSaved(true);
    } else setError(j.error ?? "Could not save.");
    setBusy(false);
  }

  return (
    <PageFrame title="Edit venue" subtitle={d.name} back={back} width="max-w-2xl">
      <form onSubmit={save} className="mt-6 space-y-4">
        <Card>
          <div className="flex items-center justify-between gap-4">
            <div><h2 className="text-base font-semibold">{d.published ? "Visible to customers" : "Hidden"}</h2><p className="mt-1 text-sm text-muted">{d.published ? "People can find and book this venue." : "Not shown in search and can't be booked. Existing bookings stay."}</p></div>
            <Chip on={d.published} onClick={() => upd({ published: !d.published })}>{d.published ? "Hide venue" : "Show venue"}</Chip>
          </div>
        </Card>

        <Card>
          <h2 className="text-base font-semibold">Basics</h2>
          <div className="mt-4 space-y-4">
            <Label t="Venue name"><input className={fieldClass} value={d.name} onChange={set("name")} required maxLength={80} /></Label>
            <div className="flex gap-2"><Chip on={d.type === "indoor"} onClick={() => upd({ type: "indoor" })}>Indoor hall</Chip><Chip on={d.type === "ground"} onClick={() => upd({ type: "ground" })}>Outdoor ground</Chip></div>
            <Label t="Area"><select className={fieldClass} value={d.areaId} onChange={set("areaId")}>{d.areas.map((a) => <option key={a.id} value={a.id}>{a.name}, {a.city}</option>)}</select></Label>
            <Label t="Address"><input className={fieldClass} value={d.address} onChange={set("address")} maxLength={200} /></Label>
            <Label t="Phone or WhatsApp"><input className={fieldClass} value={d.phone} onChange={set("phone")} maxLength={30} inputMode="tel" /></Label>
            <Label t="About the venue"><textarea className={`${fieldClass} h-auto py-3`} rows={3} value={d.description} onChange={set("description")} maxLength={600} /></Label>
          </div>
        </Card>

        <Card>
          <h2 className="text-base font-semibold">Opening hours</h2>
          <p className="mt-1 text-sm text-muted">Changes apply to new bookings. Existing bookings keep their time.</p>
          <div className="mt-4 space-y-2">
            {ORDER.map((wd) => { const h = d.hours.find((x) => x.weekday === wd)!; return (
              <div key={wd} className="grid grid-cols-2 items-center gap-2 border-b border-line pb-3 last:border-0 sm:grid-cols-[7rem_1fr_1fr] sm:pb-0 sm:border-0">
                <div className="col-span-2 flex items-center gap-3 sm:col-span-1"><Chip on={h.open} onClick={() => setHour(wd, { open: !h.open })}>{DAY_NAMES[wd].slice(0, 3)}</Chip>{!h.open && <span className="text-sm text-muted">Closed</span>}</div>
                {h.open && (<>
                  <input aria-label={`${DAY_NAMES[wd]} opens`} className={`${fieldClass} !mt-0`} type="time" value={h.opens} onChange={(e) => setHour(wd, { opens: e.target.value })} required />
                  <input aria-label={`${DAY_NAMES[wd]} closes`} className={`${fieldClass} !mt-0`} type="time" value={h.closes} onChange={(e) => setHour(wd, { closes: e.target.value })} required />
                </>)}
              </div>); })}
          </div>
          <div className="mt-5"><Label t="Slot length"><select className={fieldClass} value={d.slotMinutes} onChange={(e) => upd({ slotMinutes: Number(e.target.value) })}><option value={60}>60 minutes</option><option value={90}>90 minutes</option><option value={120}>120 minutes</option></select></Label></div>
        </Card>

        <Card>
          <div className="flex items-center justify-between"><h2 className="text-base font-semibold">{unitWord}s</h2><Button type="button" variant="outline" className="h-9 px-3 text-sm" disabled={d.units.length >= 12} onClick={() => upd({ units: [...d.units, { name: `${unitWord} ${d.units.length + 1}` }] })}><Plus size={15} className="mr-1" />Add</Button></div>
          <ul className="mt-4 space-y-2">
            {d.units.map((u, i) => (
              <li key={u.id ?? `n${i}`} className="flex items-center gap-2">
                <input aria-label={`${unitWord} name`} className={`${fieldClass} !mt-0`} value={u.name} maxLength={40} required onChange={(e) => upd({ units: d.units.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })} />
                {d.units.length > 1 && <button type="button" aria-label="Remove" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-line text-muted hover:text-fg" onClick={() => upd({ units: d.units.filter((_, j) => j !== i) })}><Trash2 size={16} /></button>}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted">One with bookings can't be removed, only renamed.</p>
        </Card>

        <Card>
          <h2 className="text-base font-semibold">How customers pay you</h2>
          <textarea className={`${fieldClass} h-auto py-3`} rows={3} value={d.pay} onChange={set("pay")} maxLength={400} />
        </Card>

        <Card>
          <h2 className="text-base font-semibold">Photos</h2>
          <p className="mt-1 text-sm text-muted">Up to 6. The first one is your cover.</p>
          <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-4">
            {keep.map((id) => (
              <div key={id} className="relative aspect-square overflow-hidden rounded-xl border border-line">
                <img src={`/photos/${id}`} alt="" className="h-full w-full object-cover" />
                <button type="button" aria-label="Remove photo" onClick={() => { setKeep((x) => x.filter((y) => y !== id)); setSaved(false); }} className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white"><X size={14} /></button>
              </div>
            ))}
            {added.map((p, i) => (
              <div key={i} className="relative aspect-square overflow-hidden rounded-xl border border-line">
                <img src={p} alt="" className="h-full w-full object-cover" />
                <button type="button" aria-label="Remove photo" onClick={() => setAdded((x) => x.filter((_, j) => j !== i))} className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white"><X size={14} /></button>
              </div>
            ))}
            {total < 6 && <button type="button" onClick={() => file.current?.click()} className="flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-line text-sm text-muted hover:border-muted"><ImagePlus size={22} />Add</button>}
          </div>
          <input ref={file} type="file" accept="image/*" multiple className="hidden" onChange={addPhotos} />
        </Card>

        {error && <p role="alert" className="text-sm" style={{ color: "var(--danger)" }}>{error}</p>}
        {saved && <p role="status" className="text-sm" style={{ color: "var(--brand)" }}>Saved.</p>}
        <Button type="submit" className="w-full" disabled={busy}>{busy ? "Saving..." : "Save changes"}</Button>
      </form>
    </PageFrame>
  );
}
