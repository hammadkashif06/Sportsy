import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { MapPin, Search, Store, X } from "lucide-react";
import type { Area } from "@/lib/api";
import { useAllVenues } from "@/lib/useSearch";

// Search field with suggestions: matching venues open the venue, matching areas filter by that area.
export function SearchBox({ value, onChange, areas, onPickArea, autoFocus }: {
  value: string; onChange: (v: string) => void; areas: Area[]; onPickArea: (id: string) => void; autoFocus?: boolean;
}) {
  const navigate = useNavigate();
  const venues = useAllVenues();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const q = value.trim().toLowerCase();

  useEffect(() => {
    const close = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const sugg = useMemo(() => {
    if (!q) return { v: venues.slice(0, 3), a: areas.slice(0, 4) };
    return {
      v: venues.filter((x) => x.name.toLowerCase().includes(q) || x.area.toLowerCase().includes(q)).slice(0, 4),
      a: areas.filter((x) => x.name.toLowerCase().includes(q)).slice(0, 3),
    };
  }, [q, venues, areas]);
  const any = sugg.v.length + sugg.a.length > 0;

  return (
    <div ref={box} className="relative">
      <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
      <input
        className="h-11 w-full rounded-xl border border-line bg-card pl-10 pr-10 text-[15px] text-fg outline-none placeholder:text-muted focus:border-brand"
        type="text" role="combobox" aria-expanded={open} aria-label="Search venues" placeholder="Search venue or area" autoFocus={autoFocus}
        value={value} onChange={(e) => { onChange(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)}
        onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }}
      />
      {value && <button type="button" aria-label="Clear" onClick={() => { onChange(""); setOpen(false); }} className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-muted hover:text-fg"><X size={16} /></button>}
      {open && any && (
        <div className="absolute inset-x-0 top-[calc(100%+6px)] z-30 overflow-hidden rounded-2xl border border-line bg-card p-1.5 shadow-lg">
          {sugg.a.length > 0 && <p className="px-3 pb-1 pt-2 text-xs font-medium uppercase tracking-wide text-muted">Areas</p>}
          {sugg.a.map((a) => (
            <button key={a.id} type="button" onClick={() => { onPickArea(a.id); onChange(""); setOpen(false); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm hover:bg-bg"><MapPin size={16} className="text-muted" />{a.name}, {a.city}</button>
          ))}
          {sugg.v.length > 0 && <p className="px-3 pb-1 pt-2 text-xs font-medium uppercase tracking-wide text-muted">Venues</p>}
          {sugg.v.map((v) => (
            <button key={v.slug} type="button" onClick={() => navigate(`/v/${v.slug}`)} className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm hover:bg-bg"><Store size={16} className="shrink-0 text-muted" /><span className="min-w-0 flex-1 truncate">{v.name}</span><span className="shrink-0 text-xs text-muted">{v.area.split(",")[0]}</span></button>
          ))}
        </div>
      )}
    </div>
  );
}
