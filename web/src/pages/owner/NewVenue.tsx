import { useEffect, useRef, useState } from "react";
import { ImagePlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, Chip, PageFrame, fieldClass } from "@/components/PageFrame";

export function resize(file: File): Promise<string> {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, 800 / Math.max(img.width, img.height));
      const cv = document.createElement("canvas");
      cv.width = Math.round(img.width * s); cv.height = Math.round(img.height * s);
      cv.getContext("2d")!.drawImage(img, 0, 0, cv.width, cv.height);
      let q = 0.8, d = cv.toDataURL("image/jpeg", q);
      while (d.length > 200000 && q > 0.3) { q -= 0.1; d = cv.toDataURL("image/jpeg", q); }
      URL.revokeObjectURL(img.src); res(d);
    };
    img.onerror = () => rej(new Error("bad image"));
    img.src = URL.createObjectURL(file);
  });
}

const Label = ({ t, children }: { t: string; children: React.ReactNode }) => <label className="block text-sm font-medium">{t}{children}</label>;

export function NewVenue() {
  const [areas, setAreas] = useState<{ id: string; name: string; city: string }[]>([]);
  const [f, setF] = useState({ name: "", type: "indoor", areaId: "", address: "", phone: "", description: "", opens: "09:00", closes: "23:00", slotMinutes: "60", price: "5000", units: "1", pay: "" });
  const [photos, setPhotos] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF((v) => ({ ...v, [k]: e.target.value }));

  useEffect(() => {
    fetch("/api/me").then((r) => { if (!r.ok) location.replace("/signin?next=/owner/venues/new"); });
    fetch("/api/areas").then((r) => r.json()).then((d) => { setAreas(d.areas); setF((v) => ({ ...v, areaId: v.areaId || d.areas[0]?.id || "" })); }).catch(() => {});
  }, []);

  async function addPhotos(e: React.ChangeEvent<HTMLInputElement>) {
    const out: string[] = [];
    for (const fl of [...(e.target.files ?? [])]) { if (photos.length + out.length >= 6) break; try { out.push(await resize(fl)); } catch { /* skip */ } }
    setPhotos((p) => [...p, ...out]); e.target.value = "";
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    const r = await fetch("/owner/venues", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...f, photos }) });
    const d = await r.json().catch(() => ({}));
    if (r.ok) return location.assign(`/owner/${d.slug}`);
    setError(d.error ?? "Something went wrong. Please try again."); setBusy(false);
  }

  const unitWord = f.type === "indoor" ? "halls" : "pitches";
  return (
    <PageFrame title="Open a venue" subtitle="Your booking page goes live right away" back="/owner" width="max-w-2xl">
      <form onSubmit={submit} className="mt-6 space-y-4">
        <Card>
          <h2 className="text-base font-semibold">Basics</h2>
          <div className="mt-4 space-y-4">
            <Label t="Venue name"><input className={fieldClass} value={f.name} onChange={set("name")} required maxLength={80} placeholder="e.g. Gully Arena DHA" /></Label>
            <div>
              <span className="block text-sm font-medium">Type</span>
              <div className="mt-1.5 flex gap-2"><Chip on={f.type === "indoor"} onClick={() => setF((v) => ({ ...v, type: "indoor" }))}>Indoor hall</Chip><Chip on={f.type === "ground"} onClick={() => setF((v) => ({ ...v, type: "ground" }))}>Outdoor ground</Chip><span className="ml-auto self-center text-sm text-muted">Cricket</span></div>
            </div>
            <Label t="Area"><select className={fieldClass} value={f.areaId} onChange={set("areaId")} required>{areas.map((a) => <option key={a.id} value={a.id}>{a.name}, {a.city}</option>)}</select></Label>
            <Label t="Address"><input className={fieldClass} value={f.address} onChange={set("address")} maxLength={200} placeholder="Street, landmark" /></Label>
            <Label t="Phone or WhatsApp"><input className={fieldClass} value={f.phone} onChange={set("phone")} maxLength={30} inputMode="tel" placeholder="03xx xxxxxxx" /></Label>
            <Label t="About the venue"><textarea className={`${fieldClass} h-auto py-3`} rows={3} value={f.description} onChange={set("description")} maxLength={600} placeholder="Turf type, lights, parking, facilities" /></Label>
          </div>
        </Card>

        <Card>
          <h2 className="text-base font-semibold">Hours and price</h2>
          <div className="mt-4 grid grid-cols-2 gap-4">
            <Label t="Opens"><input className={fieldClass} type="time" value={f.opens} onChange={set("opens")} required /></Label>
            <Label t="Closes"><input className={fieldClass} type="time" value={f.closes} onChange={set("closes")} required /></Label>
            <Label t="Slot length"><select className={fieldClass} value={f.slotMinutes} onChange={set("slotMinutes")}><option value="60">60 minutes</option><option value="90">90 minutes</option><option value="120">120 minutes</option></select></Label>
            <Label t="Price per slot (PKR)"><input className={fieldClass} type="number" min={0} max={1000000} value={f.price} onChange={set("price")} required /></Label>
            <Label t={`Number of ${unitWord}`}><input className={fieldClass} type="number" min={1} max={6} value={f.units} onChange={set("units")} required /></Label>
          </div>
        </Card>

        <Card>
          <h2 className="text-base font-semibold">How customers pay you</h2>
          <p className="mt-1 text-sm text-muted">Shown to customers after they request a slot.</p>
          <textarea className={`${fieldClass} h-auto py-3`} rows={3} value={f.pay} onChange={set("pay")} maxLength={400} placeholder="Easypaisa or JazzCash number, bank account title and number" />
        </Card>

        <Card>
          <h2 className="text-base font-semibold">Photos</h2>
          <p className="mt-1 text-sm text-muted">Up to 6. The first one is your cover.</p>
          <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-4">
            {photos.map((p, i) => (
              <div key={i} className="relative aspect-square overflow-hidden rounded-xl border border-line">
                <img src={p} alt="" className="h-full w-full object-cover" />
                <button type="button" aria-label="Remove photo" onClick={() => setPhotos((x) => x.filter((_, j) => j !== i))} className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white"><X size={14} /></button>
              </div>
            ))}
            {photos.length < 6 && (
              <button type="button" onClick={() => file.current?.click()} className="flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-line text-sm text-muted hover:border-muted"><ImagePlus size={22} />Add</button>
            )}
          </div>
          <input ref={file} type="file" accept="image/*" multiple className="hidden" onChange={addPhotos} />
        </Card>

        {error && <p role="alert" className="text-sm" style={{ color: "var(--danger)" }}>{error}</p>}
        <Button type="submit" className="w-full" disabled={busy}>{busy ? "Creating..." : "Create my venue page"}</Button>
      </form>
    </PageFrame>
  );
}
