import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Building2, CalendarCheck, Clock, Heart, MapPin, Phone, ShieldCheck, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ThemeToggle";
import { TopBar } from "@/components/TopBar";
import { Gallery } from "@/components/venue/Gallery";
import { getVenue, hoursText, pkr, time12, type Venue } from "@/lib/api";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function Fact({ Icon, children }: { Icon: typeof Clock; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-3 text-[15px] leading-snug">
      <span className="mt-px flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-tag text-tag-fg"><Icon size={18} /></span>
      <span className="pt-1.5">{children}</span>
    </li>
  );
}

function BookingCard({ venue, className = "" }: { venue: Venue; className?: string }) {
  const unit = venue.type === "indoor" ? "hall" : "pitch";
  return (
    <div className={`rounded-3xl border border-line bg-card p-6 ${className}`}>
      <div className="flex items-baseline gap-1.5">
        <span className="text-3xl font-semibold tracking-tight">{pkr(venue.pricePerSlot)}</span>
        <span className="text-sm text-muted">/ {venue.slotMinutes === 60 ? "hour" : `${venue.slotMinutes} min`}</span>
      </div>
      <p className="mt-1 text-sm text-muted">{hoursText(venue.hours)}</p>
      <Button asChild className="mt-5 w-full"><Link to={`/v/${venue.slug}/date`}>Book a slot</Link></Button>
      <ul className="mt-5 space-y-3 border-t border-line pt-5 text-sm text-muted">
        <li className="flex items-center gap-2.5"><CalendarCheck size={18} className="shrink-0" />Pick any date, even months ahead</li>
        <li className="flex items-center gap-2.5"><Building2 size={18} className="shrink-0" />{venue.units.length} {unit}{venue.units.length === 1 ? "" : unit === "hall" ? "s" : "es"} to choose from</li>
        <li className="flex items-center gap-2.5"><ShieldCheck size={18} className="shrink-0" />Confirmed once the venue receives your payment</li>
      </ul>
    </div>
  );
}

export function VenuePage() {
  const { slug = "" } = useParams();
  const navigate = useNavigate();
  const [venue, setVenue] = useState<Venue | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getVenue(slug).then(setVenue).catch((e) => setError(e.message));
  }, [slug]);

  if (error) return <div className="themed grid min-h-dvh place-items-center bg-bg p-8 text-center text-muted">{error}</div>;
  if (!venue) return <div className="themed grid min-h-dvh place-items-center bg-bg text-muted">Loading...</div>;

  const tags = [venue.type === "indoor" ? "Indoor" : "Ground", venue.sport, venue.area?.name].filter(Boolean) as string[];
  const hoursVary = venue.hours.length > 0 && hoursText(venue.hours) === "Hours vary by day";

  return (
    <div className="themed min-h-dvh bg-bg pb-24 text-fg lg:pb-16">
      <div className="mx-auto w-full max-w-6xl lg:px-8">
        <TopBar className="hidden lg:flex" />

        <div className="relative">
          <Gallery photos={venue.photos} name={venue.name} />
          <div className="absolute inset-x-3.5 top-3.5 flex items-center justify-between lg:hidden">
            <Button variant="outline" size="icon" aria-label="Back" onClick={() => (history.length > 1 ? navigate(-1) : navigate("/"))}><ArrowLeft size={18} /></Button>
            <div className="flex gap-2"><ThemeToggle /><Button variant="outline" size="icon" aria-label="Save"><Heart size={18} /></Button></div>
          </div>
        </div>

        <div className="lg:mt-8 lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-14">
          <div>
            <div className="relative z-10 -mt-9 mx-3.5 rounded-2xl border border-line bg-card px-4 py-3.5 sm:mx-6 lg:mx-0 lg:mt-0 lg:border-0 lg:bg-transparent lg:p-0">
              <h1 className="text-[22px] font-semibold tracking-tight lg:text-4xl">{venue.name}</h1>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {tags.map((t) => <span key={t} className="rounded-full bg-tag px-3 py-1 text-xs font-medium text-tag-fg">{t}</span>)}
              </div>
              {venue.area && <p className="mt-3 hidden items-center gap-1.5 text-sm text-muted lg:flex"><MapPin size={16} />{venue.area.name}, {venue.area.city}</p>}
            </div>

            <div className="px-4 sm:px-6 lg:px-0">
              <div className="mt-5 flex items-baseline justify-between lg:hidden">
                <div><span className="text-2xl font-semibold">{pkr(venue.pricePerSlot)}</span><span className="text-sm text-muted"> / {venue.slotMinutes === 60 ? "hour" : `${venue.slotMinutes} min`}</span></div>
                <span className="text-sm text-muted">{hoursText(venue.hours)}</span>
              </div>

              {venue.description && (
                <section className="mt-6 lg:mt-8">
                  <h2 className="text-lg font-semibold">About this venue</h2>
                  <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-muted">{venue.description}</p>
                </section>
              )}

              <section className="mt-8 border-t border-line pt-8">
                <h2 className="text-lg font-semibold">Details</h2>
                <ul className="mt-4 grid gap-4 sm:grid-cols-2">
                  <Fact Icon={Clock}>{hoursText(venue.hours)}</Fact>
                  {venue.address && <Fact Icon={MapPin}>{venue.address}</Fact>}
                  {venue.phone && <Fact Icon={Phone}><a href={`tel:${venue.phone}`} className="underline-offset-2 hover:underline">{venue.phone}</a></Fact>}
                  <Fact Icon={Building2}>{venue.units.map((u) => u.name).join(", ")}</Fact>
                </ul>
                {hoursVary && (
                  <table className="mt-5 w-full max-w-sm text-sm">
                    <tbody>
                      {[...venue.hours].sort((a, b) => a.weekday - b.weekday).map((h) => (
                        <tr key={h.weekday} className="border-b border-line"><td className="py-2 text-muted">{DAYS[h.weekday]}</td><td className="py-2 text-right">{time12(h.opens)} to {time12(h.closes)}</td></tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </section>

              <section className="mt-8 border-t border-line pt-8">
                <h2 className="text-lg font-semibold">How booking works</h2>
                <ol className="mt-4 grid gap-4 sm:grid-cols-3">
                  {[["Pick a date and hours", "Choose any free slot, even months ahead."], ["Pay the venue directly", "Easypaisa, JazzCash or bank. No online fees."], ["Get confirmed", "Your slot is confirmed once the venue marks your payment received."]].map(([t, d], n) => (
                    <li key={t} className="rounded-2xl border border-line bg-card p-4">
                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-tag text-sm font-semibold text-tag-fg">{n + 1}</span>
                      <p className="mt-3 text-[15px] font-semibold">{t}</p>
                      <p className="mt-1 text-sm leading-snug text-muted">{d}</p>
                    </li>
                  ))}
                </ol>
                {venue.paymentInstructions && (
                  <div className="mt-4 flex items-start gap-3 rounded-2xl border border-line bg-card p-4 text-sm">
                    <Wallet size={20} className="mt-0.5 shrink-0 text-muted" />
                    <div><p className="font-semibold">Payment details</p><p className="mt-1 whitespace-pre-line text-muted">{venue.paymentInstructions}</p></div>
                  </div>
                )}
              </section>
            </div>
          </div>

          <aside className="hidden lg:block"><BookingCard venue={venue} className="sticky top-6" /></aside>
        </div>
      </div>

      {/* Mobile and tablet: sticky booking bar */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-card lg:hidden">
        <div className="flex items-center justify-between px-4 py-3 sm:px-6">
          <div><div className="text-xs text-muted">From</div><div className="text-base font-semibold">{pkr(venue.pricePerSlot)} / {venue.slotMinutes === 60 ? "hour" : `${venue.slotMinutes} min`}</div></div>
          <Button asChild><Link to={`/v/${venue.slug}/date`}>Book a slot</Link></Button>
        </div>
      </div>
    </div>
  );
}
