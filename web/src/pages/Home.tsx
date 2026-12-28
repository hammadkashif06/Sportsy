import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CalendarCheck, SearchX, Store, Wallet, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Chip, fieldClass } from "@/components/PageFrame";
import { Logo } from "@/components/Logo";
import { SearchBox } from "@/components/SearchBox";
import { ThemeToggle } from "@/components/ThemeToggle";
import { TopBar } from "@/components/TopBar";
import { VenueCard } from "@/components/VenueCard";
import { getAreas, type Area } from "@/lib/api";
import { useVenueSearch } from "@/lib/useSearch";

const STEPS = [
  { Icon: Search, t: "Find a venue", d: "Search by area and pick an indoor hall or an outdoor ground." },
  { Icon: CalendarCheck, t: "Pick date and hours", d: "See what is free, even months ahead, and choose your slot." },
  { Icon: Wallet, t: "Pay the venue", d: "Pay the venue directly. They confirm once payment arrives." },
];

export function Home() {
  const navigate = useNavigate();
  const [areas, setAreas] = useState<Area[]>([]);
  const [area, setArea] = useState("");
  const [type, setType] = useState("");
  const [q, setQ] = useState("");
  const { hits, loading } = useVenueSearch({ type, area, q: q.trim() });
  const filtered = !!(area || type || q.trim());

  useEffect(() => { getAreas().then(setAreas); }, []);
  const seeAll = () => { const p = new URLSearchParams(); if (area) p.set("area", area); if (type) p.set("type", type); if (q.trim()) p.set("q", q.trim()); return `/search?${p}`; };
  const shown = hits ? (filtered ? hits : hits.slice(0, 6)) : null;

  return (
    <div className="themed min-h-dvh bg-bg text-fg">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
        <TopBar className="hidden lg:flex" />
        <header className="flex items-center justify-between py-3 lg:hidden"><Logo /><ThemeToggle /></header>

        <section className="pb-6 pt-4 sm:pt-8 lg:pt-12">
          <h1 className="max-w-2xl text-[27px] font-semibold leading-[1.12] tracking-tight sm:text-4xl lg:text-5xl">Book a cricket venue in Karachi in minutes.</h1>
          <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-muted sm:text-lg">Indoor halls and outdoor grounds. See free slots, book your hours and pay the venue directly. No account needed.</p>
          <div className="relative z-20 mt-5 max-w-2xl rounded-2xl border border-line bg-card p-3 sm:p-4">
            <div className="grid gap-2.5 sm:grid-cols-[1fr_200px]">
              <SearchBox value={q} onChange={setQ} areas={areas} onPickArea={setArea} />
              <select className={`${fieldClass} !mt-0`} value={area} onChange={(e) => setArea(e.target.value)} aria-label="Area"><option value="">All areas</option>{areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
            </div>
            <div className="mt-2.5 flex gap-2 overflow-x-auto">
              <Chip on={!type} onClick={() => setType("")}>All</Chip><Chip on={type === "indoor"} onClick={() => setType("indoor")}>Indoor halls</Chip><Chip on={type === "ground"} onClick={() => setType("ground")}>Outdoor grounds</Chip>
            </div>
          </div>
        </section>

        <section>
          <div className="flex items-end justify-between"><h2 className="text-lg font-semibold sm:text-2xl">{filtered ? `${hits?.length ?? 0} venue${hits?.length === 1 ? "" : "s"} found` : "Popular venues"}</h2><button type="button" onClick={() => navigate(seeAll())} className="text-sm font-medium text-muted underline-offset-2 hover:text-fg hover:underline">See all</button></div>
          {shown === null ? (
            <ul className="mt-4 grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">{[0, 1, 2].map((i) => <li key={i} className="h-28 animate-pulse sm:h-64 rounded-2xl border border-line bg-card" />)}</ul>
          ) : shown.length === 0 ? (
            <div className="mt-4 flex flex-col items-center rounded-2xl border border-line bg-card px-6 py-9 text-center"><SearchX size={24} className="text-muted" /><p className="mt-2 font-medium">No venues found</p><p className="mt-1 text-sm text-muted">Try another area or clear the filters.</p></div>
          ) : (
            <ul className={`mt-4 grid gap-3 transition-opacity sm:gap-4 sm:grid-cols-2 lg:grid-cols-3 ${loading ? "opacity-60" : ""}`}>{shown.map((v, i) => <li key={v.slug}><VenueCard v={v} n={i} /></li>)}</ul>
          )}
        </section>

        <section className="mt-10 sm:mt-16">
          <h2 className="text-lg font-semibold sm:text-2xl">How it works</h2>
          <ol className="mt-4 grid gap-3 sm:grid-cols-3 sm:gap-4">
            {STEPS.map(({ Icon, t, d }, n) => (
              <li key={t} className="flex items-start gap-3.5 rounded-2xl border border-line bg-card p-4 sm:block sm:p-5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-tag text-tag-fg"><Icon size={20} /></span>
                <div className="sm:mt-4"><p className="text-[15px] font-semibold">{n + 1}. {t}</p><p className="mt-0.5 text-sm leading-snug text-muted">{d}</p></div>
              </li>
            ))}
          </ol>
        </section>

        <section className="mb-8 mt-10 flex flex-col items-start justify-between gap-4 rounded-2xl border border-line bg-card p-5 sm:mt-16 sm:flex-row sm:items-center sm:p-7">
          <div className="flex items-start gap-3.5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-tag text-tag-fg"><Store size={22} /></span>
            <div><h2 className="text-base font-semibold sm:text-lg">Own a venue?</h2><p className="mt-1 max-w-md text-sm text-muted">List your hall or ground, get a booking page, see every booking in one place and invite your team.</p></div>
          </div>
          <Button asChild className="w-full shrink-0 sm:w-auto"><Link to="/owner/venues/new">List your venue</Link></Button>
        </section>
      </div>
    </div>
  );
}
