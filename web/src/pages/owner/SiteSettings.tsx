import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { ImagePlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, Chip, PageFrame, fieldClass } from "@/components/PageFrame";
import { resize } from "@/lib/image";

interface Site {
  name: string; slug: string; tagline: string; accent: string; coverPhotoId: string | null; logoPhotoId: string | null;
  banner: { on: boolean; text: string }; links: { instagram: string; facebook: string; website: string };
  sections: Record<string, boolean>; photos: string[];
}
const COLORS = [["#1D4A35", "Green"], ["#1F4E79", "Blue"], ["#7A1F2B", "Maroon"], ["#4B2E83", "Purple"], ["#0F5E63", "Teal"], ["#2B2B2B", "Charcoal"]];
const SECTIONS: [string, string, string][] = [
  ["about", "About", "The description of your venue"], ["halls", "Halls or pitches", "A tab with details for each one"], ["gallery", "Photos", "A tab with all venue photos"],
  ["prices", "Prices", "Show prices on the page"], ["hours", "Opening hours", "Show the weekly hours"], ["contact", "Contact", "Phone, WhatsApp, address, how to pay"],
];

export function SiteSettings() {
  const { slug = "" } = useParams();
  const [s, setS] = useState<Site | null>(null);
  const [logo, setLogo] = useState<string | null>(null); // new logo (data URL)
  const [rmLogo, setRmLogo] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const back = `/owner/${slug}/settings`;

  const load = () => fetch(`/api/owner/venues/${slug}/site`, { cache: "no-store" }).then(async (r) => {
    if (r.status === 401) return location.replace("/signin");
    const j = await r.json();
    if (!r.ok) throw new Error(j.error ?? "Could not load");
    setS(j); setLogo(null); setRmLogo(false);
  }).catch((e) => setError(e.message));
  useEffect(() => { load(); }, [slug]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!s) return <PageFrame title="Venue site" back={back}><p className="mt-8 text-sm text-muted">{error || "Loading..."}</p></PageFrame>;
  const upd = (p: Partial<Site>) => { setS({ ...s, ...p }); setSaved(false); };

  async function save() {
    setBusy(true); setError(""); setSaved(false);
    const r = await fetch(`/api/owner/venues/${slug}/site`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...s, newLogo: logo, removeLogo: rmLogo }) });
    const j = await r.json().catch(() => ({}));
    if (r.ok) { await load(); setSaved(true); } else setError(j.error ?? "Could not save.");
    setBusy(false);
  }

  const logoSrc = logo ?? (!rmLogo && s.logoPhotoId ? `/photos/${s.logoPhotoId}` : null);
  return (
    <PageFrame title="Venue site" subtitle={s.name} back={back} width="max-w-2xl">
      <div className="mt-5 space-y-4">
        <Card>
          <h2 className="text-base font-semibold">Look</h2>
          <div className="mt-3 space-y-4">
            <div className="flex items-center gap-3.5">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-line bg-bg">{logoSrc ? <img src={logoSrc} alt="" className="h-full w-full object-cover" /> : <ImagePlus size={20} className="text-muted" />}</div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" className="h-9 px-3.5 text-sm" onClick={() => file.current?.click()}>{logoSrc ? "Change logo" : "Add logo"}</Button>
                {logoSrc && <Button type="button" variant="outline" className="h-9 px-3.5 text-sm" onClick={() => { setLogo(null); setRmLogo(true); setSaved(false); }}>Remove</Button>}
              </div>
              <input ref={file} type="file" accept="image/*" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { try { setLogo(await resize(f, 256, 80000)); setRmLogo(false); setSaved(false); } catch { /* ignore */ } } e.target.value = ""; }} />
            </div>
            <label className="block text-sm font-medium">Tagline<input className={fieldClass} value={s.tagline} maxLength={100} placeholder="e.g. Karachi's best box cricket" onChange={(e) => upd({ tagline: e.target.value })} /></label>
            <div>
              <p className="text-sm font-medium">Brand color</p>
              <div className="mt-2 flex flex-wrap gap-2.5">
                {COLORS.map(([c, n]) => <button key={c} type="button" aria-label={n} aria-pressed={(s.accent || COLORS[0][0]) === c} onClick={() => upd({ accent: c })} className={`h-9 w-9 rounded-full border-2 ${(s.accent || COLORS[0][0]) === c ? "border-fg" : "border-transparent"}`} style={{ background: c }} />)}
              </div>
              <p className="mt-1.5 text-xs text-muted">Used on the light theme. The dark theme keeps its standard look.</p>
            </div>
            {s.photos.length > 1 && (
              <div>
                <p className="text-sm font-medium">Cover photo</p>
                <div className="mt-2 grid grid-cols-4 gap-2 sm:grid-cols-5">
                  {s.photos.map((id, i) => { const on = (s.coverPhotoId ?? s.photos[0]) === id; return <button key={id} type="button" aria-pressed={on} onClick={() => upd({ coverPhotoId: id })} className={`aspect-square overflow-hidden rounded-xl border-2 ${on ? "border-brand" : "border-transparent"}`}><img src={`/photos/${id}`} alt={`Photo ${i + 1}`} className="h-full w-full object-cover" /></button>; })}
                </div>
              </div>
            )}
          </div>
        </Card>

        <Card>
          <h2 className="text-base font-semibold">Sections</h2>
          <p className="mt-1 text-sm text-muted">Choose what customers see on your page.</p>
          <ul className="mt-3 divide-y divide-line">
            {SECTIONS.map(([k, t, d]) => (
              <li key={k} className="flex items-center justify-between gap-3 py-2.5">
                <div><p className="text-[15px] font-medium">{t}</p><p className="text-xs text-muted">{d}</p></div>
                <Chip on={s.sections[k] !== false} onClick={() => upd({ sections: { ...s.sections, [k]: s.sections[k] === false } })}>{s.sections[k] !== false ? "On" : "Off"}</Chip>
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <h2 className="text-base font-semibold">Announcement banner</h2>
          <div className="mt-3 space-y-3">
            <div className="flex gap-2"><Chip on={s.banner.on} onClick={() => upd({ banner: { ...s.banner, on: true } })}>Show</Chip><Chip on={!s.banner.on} onClick={() => upd({ banner: { ...s.banner, on: false } })}>Hide</Chip></div>
            <input className={fieldClass} value={s.banner.text} maxLength={160} placeholder="e.g. Closed on 14 August. Night rates from 8 pm." onChange={(e) => upd({ banner: { ...s.banner, text: e.target.value } })} />
          </div>
        </Card>

        <Card>
          <h2 className="text-base font-semibold">Links</h2>
          <div className="mt-3 space-y-3">
            {(["instagram", "facebook", "website"] as const).map((k) => <label key={k} className="block text-sm font-medium capitalize">{k}<input className={fieldClass} inputMode="url" value={s.links[k]} placeholder="https://" onChange={(e) => upd({ links: { ...s.links, [k]: e.target.value } })} /></label>)}
          </div>
        </Card>

        {error && <p role="alert" className="text-sm" style={{ color: "var(--danger)" }}>{error}</p>}
        {saved && <p role="status" className="text-sm" style={{ color: "var(--brand)" }}>Saved. <a className="underline" href={`/v/${s.slug}`} target="_blank" rel="noreferrer">View your page</a></p>}
        <Button className="w-full" onClick={save} disabled={busy}>{busy ? "Saving..." : "Save changes"}</Button>
      </div>
    </PageFrame>
  );
}
