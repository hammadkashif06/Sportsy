import { useEffect, useState } from "react";

export interface MeInfo { name: string; username: string | null; hasVenue: boolean }
let cache: MeInfo | null | undefined;
let inflight: Promise<MeInfo | null> | null = null;

export function refreshMe(): Promise<MeInfo | null> {
  inflight = fetch("/api/me", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((d) => (cache = d?.user ?? null)).catch(() => (cache = null)).finally(() => { inflight = null; });
  return inflight;
}

// Signed-in user for the navigation (undefined while loading). Fetched once and shared.
export function useMe(): MeInfo | null | undefined {
  const [me, setMe] = useState<MeInfo | null | undefined>(cache);
  useEffect(() => {
    if (cache !== undefined) return;
    (inflight ?? refreshMe()).then(setMe);
  }, []);
  return me;
}
