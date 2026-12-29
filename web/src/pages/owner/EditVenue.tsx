import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { PageFrame } from "@/components/PageFrame";
import { VenueForm, type AreaO, type FormF } from "@/components/owner/VenueForm";

export function EditVenue() {
  const { slug = "" } = useParams();
  const [f, setF] = useState<FormF | null>(null);
  const [areas, setAreas] = useState<AreaO[]>([]);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const back = `/owner/${slug}/settings`;

  const load = () => fetch(`/api/owner/venues/${slug}/details`, { cache: "no-store" }).then(async (r) => {
    if (r.status === 401) return location.replace("/signin");
    const j = await r.json();
    if (!r.ok) throw new Error(j.error ?? "Could not load");
    setAreas(j.areas); setF({ ...j, keepPhotos: j.photos, addPhotos: [] });
  }).catch((e) => setError(e.message));
  useEffect(() => { load(); }, [slug]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!f) return <PageFrame title="Edit venue" back={back}><p className="mt-5 text-sm text-muted">{error || "Loading..."}</p></PageFrame>;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(""); setSaved(false);
    const r = await fetch(`/api/owner/venues/${slug}/details`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(f) });
    const j = await r.json().catch(() => ({}));
    if (r.ok) { await load(); setSaved(true); } else setError(j.error ?? "Could not save.");
    setBusy(false);
  }

  return (
    <PageFrame title="Edit venue" subtitle={f.name} back={back} width="max-w-2xl">
      <form onSubmit={save} className="mt-5" onChange={() => setSaved(false)}>
        <VenueForm v={f} set={(p) => { setF({ ...f, ...p }); setSaved(false); }} areas={areas} mode="edit" />
        {error && <p role="alert" className="mt-4 text-sm" style={{ color: "var(--danger)" }}>{error}</p>}
        {saved && <p role="status" className="mt-4 text-sm" style={{ color: "var(--brand)" }}>Saved.</p>}
        <Button type="submit" className="mt-4 w-full" disabled={busy}>{busy ? "Saving..." : "Save changes"}</Button>
      </form>
    </PageFrame>
  );
}
