import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CalendarCheck, Search, Store, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Chip, fieldClass } from "@/components/PageFrame";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { TopBar } from "@/components/TopBar";
import { VenueCard } from "@/components/VenueCard";
import { getAreas, searchVenues, type Area, type VenueHit } from "@/lib/api";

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
  const [venues, setVenues] = useState<VenueHit[] | null>(null);

  useEffect(() => { getAreas().then(setAreas); searchVenues({}).then((v) => setVenues(v.slice(0, 6))).catch(() => setVenues([])); }, []);

  const go = (e: React.FormEvent) => {
    e.preventDefault();
    const p = new URLSearchParams(); if (area) p.set("area", area); if (type) p.set("type", type);
    navigate(`/search?${p}`);
  };

  return (
    <div className="themed min-h-dvh bg-bg text-fg">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="hidden lg:block"><TopBar className="flex" /></div>
        <header className="flex items-center justify-between py-4 lg:hidden"><Logo /><div className="flex items-center gap-2"><ThemeToggle /><Button asChild variant="outline" className="h-9 px-4 text-sm"><Link to="/settings">Account</Link></Button></div></header>

        <section className="py-8 sm:py-12 lg:py-16">
          <h1 className="max-w-2xl text-[32px] font-semibold leading-[1.1] tracking-tight sm:text-5xl">Book a cricket venue in Karachi in minutes.</h1>
          <p className="mt-4 max-w-xl text-[16px] leading-relaxed text-muted sm:text-lg">Indoor halls and outdoor grounds. See free slots, book your hours, and pay the venue directly. No account needed.</p>
          <form onSubmit={go} className="mt-7 max-w-2xl rounded-3xl border border-line bg-card p-4 sm:p-5">
            <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
              <select className={`${fieldClass} !mt-0`} value={area} onChange={(e) => setArea(e.target.value)} aria-label="Area"><option value="">All areas</option>{areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
              <Button type="submit" className="sm:px-8"><Search size={17} className="mr-2" />Search</Button>
            </div>
            <div className="mt-3 flex gap-2 overflow-x-auto">
              <Chip on={!type} onClick={() => setType("")}>All</Chip><Chip on={type === "indoor"} onClick={() => setType("indoor")}>Indoor halls</Chip><Chip on={type === "ground"} onClick={() => setType("ground")}>Outdoor grounds</Chip>
            </div>
          </form>
        </section>

        <section>
          <div className="flex items-end justify-between"><h2 className="text-xl font-semibold sm:text-2xl">Popular venues</h2><Link to="/search" className="text-sm font-medium text-muted underline-offset-2 hover:text-fg hover:underline">See all</Link></div>
          <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {venues === null ? [0, 1, 2].map((i) => <li key={i} className="h-72 animate-pulse rounded-2xl border border-line bg-card" />) : venues.map((v, i) => <li key={v.slug}><VenueCard v={v} n={i} /></li>)}
          </ul>
          {venues?.length === 0 && <p className="mt-4 text-sm text-muted">No venues yet.</p>}
        </section>

        <section className="mt-14 sm:mt-20">
          <h2 className="text-xl font-semibold sm:text-2xl">How it works</h2>
          <ol className="mt-5 grid gap-4 sm:grid-cols-3">
            {STEPS.map(({ Icon, t, d }, n) => (
              <li key={t} className="rounded-2xl border border-line bg-card p-5">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-tag text-tag-fg"><Icon size={22} /></span>
                <p className="mt-4 text-[15px] font-semibold">{n + 1}. {t}</p>
                <p className="mt-1 text-sm leading-snug text-muted">{d}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="mb-16 mt-14 flex flex-col items-start justify-between gap-5 rounded-3xl border border-line bg-card p-6 sm:mt-20 sm:flex-row sm:items-center sm:p-8">
          <div className="flex items-start gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-tag text-tag-fg"><Store size={24} /></span>
            <div><h2 className="text-lg font-semibold">Own a venue?</h2><p className="mt-1 max-w-md text-sm text-muted">List your hall or ground, get a booking page, see every booking in one place, and invite your team.</p></div>
          </div>
          <Button asChild className="shrink-0"><Link to="/owner/venues/new">List your venue</Link></Button>
        </section>
      </div>
    </div>
  );
}
