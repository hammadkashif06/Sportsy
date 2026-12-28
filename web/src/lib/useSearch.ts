import { useEffect, useRef, useState } from "react";
import { searchVenues, type VenueHit } from "@/lib/api";

// Live search: waits briefly after typing, keeps showing the previous results while the next ones load.
export function useVenueSearch(p: { type: string; area: string; q: string }) {
  const [hits, setHits] = useState<VenueHit[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const seq = useRef(0);
  useEffect(() => {
    const id = ++seq.current;
    setLoading(true);
    const t = setTimeout(() => {
      searchVenues(p).then((h) => { if (id === seq.current) { setHits(h); setError(""); setLoading(false); } })
        .catch((e) => { if (id === seq.current) { setError(e.message); setLoading(false); } });
    }, p.q ? 220 : 0);
    return () => clearTimeout(t);
  }, [p.type, p.area, p.q]);
  return { hits, loading, error };
}

// Every venue once, for suggestions while typing.
let all: Promise<VenueHit[]> | null = null;
export function useAllVenues() {
  const [v, setV] = useState<VenueHit[]>([]);
  useEffect(() => { (all ??= searchVenues({}).catch(() => { all = null; return []; })).then(setV); }, []);
  return v;
}
