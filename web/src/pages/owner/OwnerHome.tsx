import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Plus, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, PageFrame } from "@/components/PageFrame";

interface V { id: string; name: string; slug: string; type: string; role: string; awaiting: number; upcoming: number }

export function OwnerHome() {
  const [list, setList] = useState<V[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/owner/venues").then(async (r) => {
      if (r.status === 401) return location.replace("/signin");
      if (!r.ok) throw new Error();
      setList((await r.json()).venues);
    }).catch(() => setError("Could not load your venues."));
  }, []);

  return (
    <PageFrame title="My venues" back="/settings" actions={<Button asChild className="hidden h-10 px-4 text-sm sm:inline-flex"><Link to="/owner/venues/new"><Plus size={16} className="mr-1.5" />Add a venue</Link></Button>}>
      {error ? <p className="mt-8 text-sm text-muted">{error}</p> : !list ? <p className="mt-8 text-sm text-muted">Loading...</p> : list.length === 0 ? (
        <Card className="mt-8 flex flex-col items-center px-6 py-12 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-tag text-tag-fg"><Store size={26} /></span>
          <h2 className="mt-4 text-lg font-semibold">Open your first venue</h2>
          <p className="mt-1 max-w-sm text-sm text-muted">Your venue gets its own booking page in minutes. Customers pick a free slot and you confirm when you receive payment.</p>
          <Button asChild className="mt-6"><Link to="/owner/venues/new">Open a venue</Link></Button>
        </Card>
      ) : (
        <>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2">
            {list.map((v) => (
              <li key={v.id}>
                <Link to={`/owner/${v.slug}`} className="flex h-full items-center gap-4 rounded-2xl border border-line bg-card p-4 hover:border-muted/50">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-tag text-tag-fg"><Store size={22} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-semibold">{v.name}</span>
                    <span className="mt-0.5 block text-sm text-muted">{v.role} · {v.upcoming} upcoming</span>
                    {v.awaiting > 0 && <span className="mt-1.5 inline-block rounded-full bg-[var(--cta)] px-2.5 py-0.5 text-xs font-semibold text-[var(--cta-fg)]">{v.awaiting} awaiting payment</span>}
                  </span>
                  <ChevronRight size={18} className="shrink-0 text-muted" />
                </Link>
              </li>
            ))}
          </ul>
          <Button asChild className="mt-6 w-full sm:hidden"><Link to="/owner/venues/new"><Plus size={16} className="mr-1.5" />Add a venue</Link></Button>
        </>
      )}
    </PageFrame>
  );
}
