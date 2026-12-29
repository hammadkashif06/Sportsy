import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { PageFrame } from "@/components/PageFrame";
import { VenueForm, defaultHours, newUnit, type AreaO, type FormF } from "@/components/owner/VenueForm";

const KEY = "sportsy_venue_draft";
const blank = (): FormF => ({ name: "", type: "indoor", areaId: "", address: "", phone: "", description: "", pay: "", slotMinutes: 60, published: true, hours: defaultHours(), units: [newUnit("indoor", 1)], keepPhotos: [], addPhotos: [], price: 5000 });

export function NewVenue() {
  const [areas, setAreas] = useState<AreaO[]>([]);
  const [f, setF] = useState<FormF>(blank);
  const [restored, setRestored] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ready = useRef(false);

  useEffect(() => {
    fetch("/api/me").then((r) => { if (!r.ok) location.replace("/signin?next=/owner/venues/new"); });
    fetch("/api/areas").then((r) => r.json()).then((d) => { setAreas(d.areas); setF((v) => ({ ...v, areaId: v.areaId || d.areas[0]?.id || "" })); }).catch(() => {});
    try {
      const d = localStorage.getItem(KEY);
      if (d) { setF({ ...blank(), ...JSON.parse(d) }); setRestored(true); }
    } catch { /* ignore */ }
    ready.current = true;
  }, []);

  // Keep what has been typed so leaving the app does not lose it.
  useEffect(() => {
    if (!ready.current) return;
    const t = setTimeout(() => {
      try { localStorage.setItem(KEY, JSON.stringify(f)); } catch {
        try { localStorage.setItem(KEY, JSON.stringify({ ...f, addPhotos: [], units: f.units.map((u) => ({ ...u, addPhotos: [] })) })); } catch { /* ignore */ }
      }
    }, 500);
    return () => clearTimeout(t);
  }, [f]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    const r = await fetch("/owner/venues", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(f) });
    const d = await r.json().catch(() => ({}));
    if (r.ok) { try { localStorage.removeItem(KEY); } catch { /* ignore */ } return location.assign(`/owner/${d.slug}`); }
    setError(d.error ?? "Something went wrong. Please try again."); setBusy(false);
  }

  return (
    <PageFrame title="Open a venue" subtitle="Your booking page goes live right away" back="/owner" width="max-w-2xl">
      <form onSubmit={submit} className="mt-5">
        {restored && <p className="mb-3 flex items-center justify-between rounded-xl border border-line bg-card px-3.5 py-2.5 text-sm text-muted">Your unfinished venue was restored.<button type="button" className="font-medium text-fg underline" onClick={() => { try { localStorage.removeItem(KEY); } catch { /* ignore */ } setF({ ...blank(), areaId: areas[0]?.id ?? "" }); setRestored(false); }}>Start over</button></p>}
        <VenueForm v={f} set={(p) => setF((x) => ({ ...x, ...p, ...(p.type && p.type !== x.type ? { units: x.units.map((u, i) => (/^(Hall|Pitch) \d+$/.test(u.name) ? { ...u, name: `${p.type === "indoor" ? "Hall" : "Pitch"} ${i + 1}` } : u)) } : {}) }))} areas={areas} mode="create" />
        {error && <p role="alert" className="mt-4 text-sm" style={{ color: "var(--danger)" }}>{error}</p>}
        <Button type="submit" className="mt-4 w-full" disabled={busy}>{busy ? "Creating..." : "Open venue"}</Button>
      </form>
    </PageFrame>
  );
}
