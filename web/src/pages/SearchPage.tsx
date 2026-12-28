import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { SearchX } from "lucide-react";
import { Card, Chip, PageFrame, fieldClass } from "@/components/PageFrame";
import { SearchBox } from "@/components/SearchBox";
import { VenueCard } from "@/components/VenueCard";
import { getAreas, type Area } from "@/lib/api";
import { useVenueSearch } from "@/lib/useSearch";

export function SearchPage() {
  const [params, setParams] = useSearchParams();
  const type = params.get("type") ?? "";
  const area = params.get("area") ?? "";
  const q = params.get("q") ?? "";
  const [areas, setAreas] = useState<Area[]>([]);
  const [text, setText] = useState(q);
  const { hits, loading, error } = useVenueSearch({ type, area, q: text.trim() });

  useEffect(() => { getAreas().then(setAreas); }, []);
  const set = (k: string, v: string) => setParams((p) => { const n = new URLSearchParams(p); v ? n.set(k, v) : n.delete(k); return n; }, { replace: true });
  useEffect(() => { const t = setTimeout(() => text.trim() !== q && set("q", text.trim()), 400); return () => clearTimeout(t); }, [text]); // eslint-disable-line react-hooks/exhaustive-deps

  const areaName = areas.find((a) => a.id === area)?.name;
  return (
    <PageFrame title="Find a venue" subtitle="Cricket in Karachi" tab width="max-w-5xl">
      <div className="mt-4 grid gap-2.5 sm:grid-cols-[1fr_220px]">
        <SearchBox value={text} onChange={setText} areas={areas} onPickArea={(id) => set("area", id)} />
        <select className={`${fieldClass} !mt-0 !h-11`} value={area} onChange={(e) => set("area", e.target.value)} aria-label="Area">
          <option value="">All areas</option>
          {areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
      </div>
      <div className="mt-2.5 flex gap-2 overflow-x-auto pb-1">
        <Chip on={!type} onClick={() => set("type", "")}>All</Chip>
        <Chip on={type === "indoor"} onClick={() => set("type", "indoor")}>Indoor halls</Chip>
        <Chip on={type === "ground"} onClick={() => set("type", "ground")}>Outdoor grounds</Chip>
      </div>

      {error ? <p className="mt-8 text-sm text-muted">{error}</p> : !hits ? (
        <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">{[0, 1, 2].map((i) => <li key={i} className="h-28 animate-pulse sm:h-64 rounded-2xl border border-line bg-card" />)}</ul>
      ) : hits.length === 0 ? (
        <Card className="mt-6 flex flex-col items-center px-6 py-10 text-center">
          <SearchX size={26} className="text-muted" />
          <p className="mt-3 font-medium">No venues found</p>
          <p className="mt-1 text-sm text-muted">Try another area or clear the filters.</p>
        </Card>
      ) : (
        <>
          <p className="mt-4 text-sm text-muted">{hits.length} venue{hits.length === 1 ? "" : "s"}{areaName ? ` in ${areaName}` : ""}</p>
          <ul className={`mt-2.5 grid gap-4 transition-opacity sm:grid-cols-2 lg:grid-cols-3 ${loading ? "opacity-60" : ""}`}>{hits.map((v, i) => <li key={v.slug}><VenueCard v={v} n={i} /></li>)}</ul>
        </>
      )}
    </PageFrame>
  );
}
