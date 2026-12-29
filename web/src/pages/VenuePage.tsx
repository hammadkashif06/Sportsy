import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Check, Clock, Globe, Home, Link2, MapPin, MessageCircle, Phone, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SlideTabs } from "@/components/SlideTabs";
import { ThemeToggle } from "@/components/ThemeToggle";
import { TopBar } from "@/components/TopBar";
import { Gallery } from "@/components/venue/Gallery";
import { getVenue, hoursText, pkr, time12, waLink, type Venue } from "@/lib/api";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const per = (v: Venue) => (v.slotMinutes === 60 ? "hour" : `${v.slotMinutes} min`);

function Row({ Icon, children }: { Icon: typeof Clock; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-3 text-[15px] leading-snug">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-tag text-tag-fg"><Icon size={16} /></span>
      <span className="pt-1">{children}</span>
    </li>
  );
}

function BookingCard({ venue, className = "" }: { venue: Venue; className?: string }) {
  return (
    <div className={`rounded-2xl border border-line bg-card p-5 ${className}`}>
      <div className="flex items-baseline gap-1.5"><span className="text-3xl font-semibold tracking-tight">{pkr(venue.pricePerSlot)}</span><span className="text-sm text-muted">/ {per(venue)}</span></div>
      <p className="mt-1 text-sm text-muted">{hoursText(venue.hours)}</p>
      <Button asChild className="mt-4 w-full"><Link to={`/v/${venue.slug}/date`}>Book a slot</Link></Button>
      <p className="mt-3 text-center text-xs text-muted">Confirmed once the venue receives your payment</p>
    </div>
  );
}

type Tab = "overview" | "halls" | "gallery" | "contact";

export function VenuePage() {
  const { slug = "" } = useParams();
  const navigate = useNavigate();
  const [venue, setVenue] = useState<Venue | null>(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<Tab>("overview");
  const [hall, setHall] = useState(0);

  useEffect(() => { getVenue(slug).then(setVenue).catch((e) => setError(e.message)); }, [slug]);

  const sec = venue?.site.sections;
  const word = venue?.type === "indoor" ? "Hall" : "Pitch";
  const tabs = useMemo(() => {
    if (!venue || !sec) return [];
    const t: { id: Tab; label: string }[] = [{ id: "overview", label: "Overview" }];
    if (sec.halls && (venue.units.length > 1 || venue.units.some((u) => u.description || u.facilities.length || u.photos.length))) t.push({ id: "halls", label: venue.units.length > 1 ? `${word}s` : word });
    if (sec.gallery && venue.photos.length > 1) t.push({ id: "gallery", label: "Photos" });
    if (sec.contact) t.push({ id: "contact", label: "Contact" });
    return t;
  }, [venue, sec, word]);

  if (error) return <div className="themed grid min-h-dvh place-items-center bg-bg p-8 text-center text-muted">{error}</div>;
  if (!venue || !sec) return <div className="themed grid min-h-dvh place-items-center bg-bg text-muted">Loading...</div>;

  const tags = [venue.type === "indoor" ? "Indoor" : "Ground", venue.sport, venue.area?.name].filter(Boolean) as string[];
  const hoursVary = venue.hours.length > 0 && hoursText(venue.hours) === "Hours vary by day";
  const u = venue.units[Math.min(hall, venue.units.length - 1)];
  const { site } = venue;
  const links = [
    site.links.instagram && { Icon: Link2, href: site.links.instagram, label: "Instagram" },
    site.links.facebook && { Icon: Link2, href: site.links.facebook, label: "Facebook" },
    site.links.website && { Icon: Globe, href: site.links.website, label: "Website" },
  ].filter(Boolean) as { Icon: typeof Globe; href: string; label: string }[];

  return (
    <div className="themed site-accent min-h-dvh bg-bg pb-24 text-fg lg:pb-16" style={site.accent ? ({ "--site-accent": site.accent } as React.CSSProperties) : undefined}>
      {site.banner?.on && site.banner.text && <div className="bg-tag px-4 py-2 text-center text-sm font-medium text-tag-fg">{site.banner.text}</div>}
      <div className="mx-auto w-full max-w-6xl lg:px-8">
        <TopBar className="hidden lg:flex" />

        <div className="relative">
          <Gallery photos={venue.photos} name={venue.name} />
          <div className="absolute inset-x-3.5 top-3.5 flex items-center justify-between lg:hidden">
            <div className="flex gap-2">
              <Button variant="outline" size="icon" aria-label="Back" onClick={() => (history.length > 1 ? navigate(-1) : navigate("/"))}><ArrowLeft size={18} /></Button>
              <Button asChild variant="outline" size="icon" aria-label="Home"><Link to="/"><Home size={18} /></Link></Button>
            </div>
            <ThemeToggle />
          </div>
        </div>

        <div className="lg:mt-6 lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-12">
          <div>
            <div className="relative z-10 -mt-8 mx-3.5 flex items-start gap-3 rounded-2xl border border-line bg-card px-4 py-3.5 sm:mx-6 lg:mx-0 lg:mt-0 lg:border-0 lg:bg-transparent lg:p-0">
              {site.logo && <img src={`/photos/${site.logo}`} alt="" className="h-12 w-12 shrink-0 rounded-xl border border-line object-cover lg:h-16 lg:w-16" />}
              <div className="min-w-0">
                <h1 className="text-xl font-semibold tracking-tight lg:text-3xl">{venue.name}</h1>
                {site.tagline && <p className="mt-0.5 text-sm text-muted lg:text-base">{site.tagline}</p>}
                <div className="mt-2 flex flex-wrap gap-1.5">{tags.map((t) => <span key={t} className="rounded-full bg-tag px-2.5 py-0.5 text-xs font-medium text-tag-fg">{t}</span>)}</div>
              </div>
            </div>

            <div className="px-4 sm:px-6 lg:px-0">
              <div className="mt-4 flex items-baseline justify-between lg:hidden">
                {sec.prices ? <div><span className="text-xl font-semibold">{pkr(venue.pricePerSlot)}</span><span className="text-sm text-muted"> / {per(venue)}</span></div> : <span />}
                <span className="text-sm text-muted">{hoursText(venue.hours)}</span>
              </div>

              {tabs.length > 1 && <div className="mt-4 lg:mt-6"><SlideTabs id="venue-tabs" tabs={tabs} value={tab} onChange={setTab} /></div>}

              <div key={tab} className="page-enter mt-5">
                {tab === "overview" && (
                  <div className="space-y-6">
                    {sec.about && venue.description && <section><h2 className="text-base font-semibold">About</h2><p className="mt-1.5 max-w-2xl text-[15px] leading-relaxed text-muted">{venue.description}</p></section>}
                    <section>
                      <h2 className="text-base font-semibold">Details</h2>
                      <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                        {sec.hours && <Row Icon={Clock}>{hoursText(venue.hours)}</Row>}
                        {venue.address && <Row Icon={MapPin}>{venue.address}</Row>}
                        {venue.units.length > 1 && <Row Icon={Check}>{venue.units.length} {word.toLowerCase()}s: {venue.units.map((x) => x.name).join(", ")}</Row>}
                      </ul>
                      {sec.hours && hoursVary && (
                        <table className="mt-4 w-full max-w-sm text-sm"><tbody>
                          {[...venue.hours].sort((a, b) => ((a.weekday + 6) % 7) - ((b.weekday + 6) % 7)).map((h) => (
                            <tr key={h.weekday} className="border-b border-line"><td className="py-1.5 text-muted">{DAYS[h.weekday]}</td><td className="py-1.5 text-right">{time12(h.opens)} to {time12(h.closes)}</td></tr>
                          ))}
                        </tbody></table>
                      )}
                    </section>
                    <section>
                      <h2 className="text-base font-semibold">How booking works</h2>
                      <ol className="mt-3 grid gap-2.5 sm:grid-cols-3">
                        {[["Pick date and hours", "Choose any free slot, even months ahead."], ["Pay the venue", "Easypaisa, JazzCash or bank. No online fees."], ["Get confirmed", "Confirmed once the venue marks your payment received."]].map(([t, d], n) => (
                          <li key={t} className="flex items-start gap-3 rounded-xl border border-line bg-card p-3.5 sm:block">
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-tag text-xs font-semibold text-tag-fg">{n + 1}</span>
                            <div className="sm:mt-2"><p className="text-sm font-semibold">{t}</p><p className="mt-0.5 text-sm leading-snug text-muted">{d}</p></div>
                          </li>
                        ))}
                      </ol>
                    </section>
                  </div>
                )}

                {tab === "halls" && u && (
                  <div>
                    {venue.units.length > 1 && <SlideTabs id="hall-tabs" tabs={venue.units.map((x, i) => ({ id: String(i), label: x.name }))} value={String(hall)} onChange={(v) => setHall(Number(v))} />}
                    <div key={u.id} className="page-enter mt-4 overflow-hidden rounded-2xl border border-line bg-card">
                      {u.photos.length > 0 && <div className="h-44 sm:h-56"><Gallery photos={u.photos} name={u.name} compact /></div>}
                      <div className="p-4">
                        <div className="flex items-start justify-between gap-3">
                          <h2 className="text-lg font-semibold">{u.name}</h2>
                          {sec.prices && <p className="shrink-0 text-right"><span className="text-lg font-semibold">{pkr(u.price)}</span><span className="block text-xs text-muted">from, per {per(venue)}</span></p>}
                        </div>
                        {u.description && <p className="mt-2 text-[15px] leading-relaxed text-muted">{u.description}</p>}
                        {u.facilities.length > 0 && <div className="mt-3 flex flex-wrap gap-1.5">{u.facilities.map((f) => <span key={f} className="flex items-center gap-1 rounded-full bg-tag px-2.5 py-1 text-xs font-medium text-tag-fg"><Check size={12} />{f}</span>)}</div>}
                        <Button asChild className="mt-4 w-full sm:w-auto"><Link to={`/v/${venue.slug}/date?unit=${u.id}`}>Book {u.name}</Link></Button>
                      </div>
                    </div>
                  </div>
                )}

                {tab === "gallery" && (
                  <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">{venue.photos.map((id) => <li key={id} className="aspect-[4/3] overflow-hidden rounded-xl border border-line"><img src={`/photos/${id}`} alt="" loading="lazy" className="h-full w-full object-cover" /></li>)}</ul>
                )}

                {tab === "contact" && (
                  <div className="space-y-5">
                    <ul className="space-y-3">
                      {venue.phone && <Row Icon={Phone}><a href={`tel:${venue.phone}`} className="hover:underline">{venue.phone}</a></Row>}
                      {venue.phone && <Row Icon={MessageCircle}><a href={waLink(venue.phone)} target="_blank" rel="noreferrer" className="hover:underline">Message on WhatsApp</a></Row>}
                      {venue.address && <Row Icon={MapPin}>{venue.address}{venue.area ? `, ${venue.area.name}` : ""}</Row>}
                      {links.map(({ Icon, href, label }) => <Row key={label} Icon={Icon}><a href={href} target="_blank" rel="noreferrer" className="hover:underline">{label}</a></Row>)}
                    </ul>
                    {venue.paymentInstructions && (
                      <div className="flex items-start gap-3 rounded-xl border border-line bg-card p-4 text-sm">
                        <Wallet size={18} className="mt-0.5 shrink-0 text-muted" />
                        <div><p className="font-semibold">How to pay</p><p className="mt-1 whitespace-pre-line text-muted">{venue.paymentInstructions}</p></div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          <aside className="hidden lg:block"><BookingCard venue={venue} className="sticky top-6" /></aside>
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        <div className="flex items-center justify-between px-4 py-2.5 sm:px-6">
          <div><div className="text-xs text-muted">From</div><div className="text-base font-semibold">{pkr(venue.pricePerSlot)} / {per(venue)}</div></div>
          <Button asChild><Link to={`/v/${venue.slug}/date`}>Book a slot</Link></Button>
        </div>
      </div>
    </div>
  );
}
