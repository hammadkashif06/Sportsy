import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Heart, MapPin, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ThemeToggle";
import { getVenue, hoursText, pkr, type Venue } from "@/lib/api";

function Placeholder() {
  return (
    <svg viewBox="0 0 370 220" className="h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="370" height="220" fill="var(--hero1)" /><rect y="140" width="370" height="80" fill="var(--hero2)" />
      <rect x="155" y="62" width="60" height="158" fill="var(--hero3)" />
      <rect x="170" y="78" width="30" height="3" fill="#F4EFE4" /><rect x="170" y="192" width="30" height="3" fill="#F4EFE4" />
      <rect width="370" height="38" fill="var(--hero4)" />
      {[62, 134, 236, 308].map((x) => <circle key={x} cx={x} cy="20" r="6" fill="#F0D9A0" />)}
    </svg>
  );
}

export function VenuePage() {
  const { slug = "" } = useParams();
  const [venue, setVenue] = useState<Venue | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getVenue(slug).then(setVenue).catch((e) => setError(e.message));
  }, [slug]);

  if (error) return <div className="themed min-h-screen bg-bg p-8 text-center text-muted">{error}</div>;
  if (!venue) return <div className="themed min-h-screen bg-bg p-8 text-center text-muted">Loading...</div>;

  return (
    <div className="themed mx-auto flex min-h-screen max-w-xl flex-col bg-bg text-fg">
      <div className="relative h-[220px] shrink-0 overflow-hidden sm:rounded-b-3xl">
        {venue.photos.length ? (
          <div className="flex h-full snap-x snap-mandatory gap-2 overflow-x-auto">
            {venue.photos.map((id) => (
              <img key={id} src={`/photos/${id}`} alt={venue.name} className="h-full w-full shrink-0 snap-start object-cover" />
            ))}
          </div>
        ) : <Placeholder />}
        <div className="absolute inset-x-3.5 top-3.5 flex items-center justify-between">
          <Button asChild variant="outline" size="icon"><Link to="/" aria-label="Back"><ArrowLeft size={18} /></Link></Button>
          <div className="flex gap-2">
            <ThemeToggle />
            <Button variant="outline" size="icon" aria-label="Save"><Heart size={18} /></Button>
          </div>
        </div>
      </div>

      <div className="relative z-10 -mt-[34px] mx-3.5 rounded-2xl border border-line bg-card px-3.5 py-3">
        <h1 className="text-xl font-semibold">{venue.name}</h1>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {[venue.type === "indoor" ? "Indoor" : "Ground", venue.sport, venue.area?.name].filter(Boolean).map((t) => (
            <span key={t} className="rounded-full bg-tag px-2.5 py-0.5 text-xs text-tag-fg">{t}</span>
          ))}
        </div>
      </div>

      <div className="flex items-baseline justify-between px-4 pt-[18px]">
        <div><span className="text-[22px] font-semibold">{pkr(venue.pricePerSlot)}</span>
          <span className="text-[13px] text-muted"> / {venue.slotMinutes === 60 ? "hour" : `${venue.slotMinutes} min`}</span></div>
        <div className="text-[13px] text-muted">{hoursText(venue.hours)}</div>
      </div>

      {venue.description && <p className="px-4 pt-4 text-sm leading-relaxed text-muted">{venue.description}</p>}
      {venue.address && (
        <p className="flex items-center gap-2.5 px-4 pt-4 text-sm"><MapPin size={20} className="shrink-0 text-muted" />{venue.address}</p>
      )}
      <div className="flex items-start gap-2.5 px-4 pt-3 text-sm leading-snug">
        <Wallet size={20} className="mt-0.5 shrink-0 text-muted" />
        <div>
          <div>Pay the venue directly. Your booking is confirmed once the venue receives payment.</div>
          {venue.paymentInstructions && <div className="mt-1 whitespace-pre-line text-muted">{venue.paymentInstructions}</div>}
        </div>
      </div>

      <div className="sticky bottom-0 mt-auto flex items-center justify-between border-t border-line bg-card px-4 py-3.5">
        <div><div className="text-xs text-muted">From</div><div className="text-base font-semibold">{pkr(venue.pricePerSlot)} / hour</div></div>
        <Button asChild><Link to={`/v/${venue.slug}/date`}>Book a slot</Link></Button>
      </div>
    </div>
  );
}
