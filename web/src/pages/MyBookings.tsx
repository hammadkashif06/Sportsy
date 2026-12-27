import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, CalendarX, Phone, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ThemeToggle";
import { TopBar } from "@/components/TopBar";
import { cancelBooking, getMyBookings, payWithin, pkr, waLink, type MyBooking } from "@/lib/api";
import { guestBookingIds } from "@/lib/guest";

const fmt = (iso: string, o: Intl.DateTimeFormatOptions) => new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Karachi", ...o });
const STATUS: Record<string, string> = { awaiting_payment: "Awaiting payment", confirmed: "Confirmed", cancelled: "Cancelled or expired" };

function Card({ b, onCancel }: { b: MyBooking; onCancel: (id: string) => void }) {
  const navigate = useNavigate();
  const day = fmt(b.startsAt, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  const time = `${fmt(b.startsAt, { hour: "numeric", minute: "2-digit", hour12: true })} to ${fmt(b.endsAt, { hour: "numeric", minute: "2-digit", hour12: true })}`;
  const live = b.status === "awaiting_payment" && (!b.expiresAt || new Date(b.expiresAt).getTime() > Date.now());
  return (
    <li className="rounded-2xl border border-line bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link to={`/v/${b.venueSlug}`} className="block truncate text-[15px] font-semibold hover:underline">{b.venueName}</Link>
          <p className="mt-0.5 text-sm text-muted">{b.unitName}</p>
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${b.status === "confirmed" ? "bg-tag text-tag-fg" : live ? "bg-[var(--cta)] text-[var(--cta-fg)]" : "border border-line text-muted"}`}>{STATUS[b.status] ?? b.status}</span>
      </div>
      <p className="mt-3 text-sm">{day}</p>
      <div className="mt-0.5 flex justify-between text-sm text-muted"><span>{time}</span><span className="font-medium text-fg">{pkr(b.price)}</span></div>

      {live && (
        <div className="mt-3 border-t border-line pt-3 text-sm">
          <p className="font-medium">{payWithin(b.expiresAt)}</p>
          {b.payment && <p className="mt-2 flex items-start gap-2 text-muted"><Wallet size={16} className="mt-0.5 shrink-0" /><span className="whitespace-pre-line">{b.payment}</span></p>}
        </div>
      )}
      {(live || b.status === "confirmed") && b.venuePhone && (
        <p className="mt-2 flex flex-wrap items-center gap-x-3 text-sm text-muted">
          <a href={`tel:${b.venuePhone}`} className="flex items-center gap-1.5 hover:underline"><Phone size={14} />{b.venuePhone}</a>
          <a href={waLink(b.venuePhone)} target="_blank" rel="noreferrer" className="font-medium text-fg hover:underline">WhatsApp</a>
        </p>
      )}
      {live && (
        <div className="mt-3 flex gap-2 border-t border-line pt-3">
          <Button variant="outline" className="h-10 flex-1 px-3 text-sm" onClick={() => navigate(`/v/${b.venueSlug}/date?unit=${b.unitId}&change=${b.id}`)}>Change slot</Button>
          <Button variant="outline" className="h-10 flex-1 px-3 text-sm" onClick={() => confirm("Cancel this booking?") && onCancel(b.id)}>Cancel booking</Button>
        </div>
      )}
      {b.status === "confirmed" && new Date(b.endsAt).getTime() > Date.now() && <p className="mt-3 border-t border-line pt-3 text-xs text-muted">Confirmed by the venue. To change it, contact the venue.</p>}
    </li>
  );
}

export function MyBookings() {
  const navigate = useNavigate();
  const [items, setItems] = useState<MyBooking[] | null>(null);
  const [signedIn, setSignedIn] = useState(false);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<"upcoming" | "past">("upcoming");

  useEffect(() => {
    fetch("/api/me").then((r) => setSignedIn(r.ok)).catch(() => {});
    getMyBookings(guestBookingIds()).then(setItems).catch((e) => setError(e.message));
  }, []);

  const load = () => getMyBookings(guestBookingIds()).then(setItems).catch((e) => setError(e.message));
  async function onCancel(id: string) { await cancelBooking(id); load(); }

  const now = Date.now();
  const isLive = (b: MyBooking) => new Date(b.endsAt).getTime() > now && b.status !== "cancelled" && !(b.status === "awaiting_payment" && b.expiresAt && new Date(b.expiresAt).getTime() <= now);
  const upcoming = (items ?? []).filter(isLive).reverse();
  const past = (items ?? []).filter((b) => !isLive(b));
  const list = tab === "upcoming" ? upcoming : past;

  return (
    <div className="themed min-h-dvh bg-bg pb-16 text-fg">
      <div className="mx-auto w-full max-w-2xl px-4 sm:px-6 lg:px-0">
        <TopBar className="hidden lg:flex" />
        <header className="flex items-center gap-3 pt-[18px] lg:pt-2">
          <Button variant="outline" size="icon" aria-label="Back" onClick={() => (history.length > 1 ? navigate(-1) : navigate("/"))}><ArrowLeft size={18} /></Button>
          <h1 className="flex-1 text-base font-semibold lg:text-2xl">My bookings</h1>
          <span className="lg:hidden"><ThemeToggle /></span>
        </header>

        <div className="mt-5 flex gap-2" role="tablist">
          {(["upcoming", "past"] as const).map((t) => (
            <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
              className={`h-10 rounded-full border px-4 text-sm font-medium ${tab === t ? "border-[var(--pick-stroke)] bg-[var(--pick-fill)] text-[var(--pick-fg)]" : "border-line bg-card"}`}>
              {t === "upcoming" ? "Upcoming" : "History"}
            </button>
          ))}
        </div>

        {error ? <p className="mt-6 text-sm text-muted">{error}</p> : !items ? <p className="mt-6 text-sm text-muted">Loading...</p> : list.length === 0 ? (
          <div className="mt-8 flex flex-col items-center rounded-2xl border border-line bg-card px-6 py-10 text-center">
            <CalendarX size={28} className="text-muted" />
            <p className="mt-3 font-medium">{tab === "upcoming" ? "No upcoming bookings" : "No past bookings"}</p>
            <p className="mt-1 text-sm text-muted">{signedIn ? "Your bookings will show up here." : "Bookings you make on this device show here until the time has passed."}</p>
          </div>
        ) : <ul className="mt-5 space-y-3">{list.map((b) => <Card key={b.id} b={b} onCancel={onCancel} />)}</ul>}

        {!signedIn && (
          <div className="mt-6 rounded-2xl border border-line bg-card p-4 text-sm">
            <p className="font-medium">Keep your full booking history</p>
            <p className="mt-1 text-muted">Without an account, a booking disappears from this list once its time has passed. Sign up to keep every booking.</p>
            <Button asChild variant="outline" className="mt-3 h-10 px-4 text-sm"><a href="/signin">Sign up or sign in</a></Button>
          </div>
        )}
      </div>
    </div>
  );
}
