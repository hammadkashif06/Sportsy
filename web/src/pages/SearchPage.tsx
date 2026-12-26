import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { SearchX } from "lucide-react";
import { Card, Chip, PageFrame, fieldClass } from "@/components/PageFrame";
import { VenueCard } from "@/components/VenueCard";
import { getAreas, searchVenues, type Area, type VenueHit } from "@/lib/api";

export function SearchPage() {
  const [params, setParams] = useSearchParams();
  const type = params.get("type") ?? "";
  const area = params.get("area") ?? "";
  const q = params.get("q") ?? "";
  const [areas, setAreas] = useState<Area[]>([]);
  const [hits, setHits] = useState<VenueHit[] | null>(null);
  const [error, setError] = useState("");
  const [text, setText] = useState(q);

  useEffect(() => { getAreas().then(setAreas); }, []);
  useEffect(() => {
    setHits(null); setError("");
    searchVenues({ type, area, q }).then(setHits).catch((e) => setError(e.message));
  }, [type, area, q]);

  const set = (k: string, v: string) => setParams((p) => { const n = new URLSearchParams(p); v ? n.set(k, v) : n.delete(k); return n; }, { replace: true });

  return (
    <PageFrame title="Find a venue" subtitle="Cricket in Karachi" back="/" width="max-w-5xl">
      <form className="mt-5 grid gap-3 sm:grid-cols-[1fr_220px]" onSubmit={(e) => { e.preventDefault(); set("q", text.trim()); }}>
        <input className={`${fieldClass} !mt-0`} type="search" value={text} onChange={(e) => setText(e.target.value)} onBlur={() => set("q", text.trim())} placeholder="Search by venue or area" aria-label="Search venues" />
        <select className={`${fieldClass} !mt-0`} value={area} onChange={(e) => set("area", e.target.value)} aria-label="Area">
          <option value="">All areas</option>
          {areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
      </form>
      <div className="mt-3 flex gap-2 overflow-x-auto">
        <Chip on={!type} onClick={() => set("type", "")}>All</Chip>
        <Chip on={type === "indoor"} onClick={() => set("type", "indoor")}>Indoor halls</Chip>
        <Chip on={type === "ground"} onClick={() => set("type", "ground")}>Outdoor grounds</Chip>
      </div>

      {error ? <p className="mt-8 text-sm text-muted">{error}</p> : !hits ? (
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">{[0, 1, 2].map((i) => <li key={i} className="h-72 animate-pulse rounded-2xl border border-line bg-card" />)}</ul>
      ) : hits.length === 0 ? (
        <Card className="mt-8 flex flex-col items-center px-6 py-12 text-center">
          <SearchX size={28} className="text-muted" />
          <p className="mt-3 font-medium">No venues found</p>
          <p className="mt-1 text-sm text-muted">Try another area or clear the filters.</p>
        </Card>
      ) : (
        <>
          <p className="mt-5 text-sm text-muted">{hits.length} venue{hits.length === 1 ? "" : "s"}</p>
          <ul className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{hits.map((v, i) => <li key={v.slug}><VenueCard v={v} n={i} /></li>)}</ul>
        </>
      )}
    </PageFrame>
  );
}
