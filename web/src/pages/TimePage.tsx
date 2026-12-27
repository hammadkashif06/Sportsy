import { useEffect, useMemo, useState } from "react";
import { Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { CheckCircle2, MapPin, Phone, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BookingShell, PageMessage } from "@/components/booking/BookingShell";
import { GuestSheet } from "@/components/booking/GuestSheet";
import { changeBooking, payWithin, waLink } from "@/lib/api";
import { rememberBooking, saveGuest, savedGuest } from "@/lib/guest";
import { createBooking, dayLabel, getDay, getVenue, hour12, pkr, rangeText, type BookingResult, type DaySlot, type DayView, type Venue } from "@/lib/api";

const PARTS = [{ name: "Night", from: 0 }, { name: "Morning", from: 360 }, { name: "Afternoon", from: 720 }, { name: "Evening", from: 1080 }];
const MAX_SLOTS = 12;

function TimeRing({ slot, whole, selected, onTap }: { slot: DaySlot; whole: boolean; selected: boolean; onTap: () => void }) {
  const { h, ap, m } = hour12(slot.start);
  const state = selected ? "selected" : slot.state;
  const label = whole ? `${h} ${ap}` : `${h}:${String(m).padStart(2, "0")} ${ap}`;
  const paint = {
    selected: { fill: "var(--pick-fill)", stroke: "var(--pick-stroke)", sw: 2.5, dash: undefined, tc: "var(--pick-fg)", ac: "var(--pick-fg)", w: 600 },
    free: { fill: "var(--slot-free-fill)", stroke: "var(--slot-free-stroke)", sw: 1.5, dash: undefined, tc: "var(--slot-free-fg)", ac: "var(--slot-free-ap)", w: 500 },
    booked: { fill: "var(--booked-bg)", stroke: "var(--slot-booked-stroke)", sw: 1.5, dash: undefined, tc: "var(--booked-fg)", ac: "var(--booked-fg)", w: 400 },
    closed: { fill: "none", stroke: "var(--closed)", sw: 1.5, dash: "3 3", tc: "var(--slot-closed-fg)", ac: "var(--slot-closed-fg)", w: 400 },
  }[state];
  return (
    <button
      type="button" disabled={slot.state !== "free"} onClick={onTap} aria-pressed={selected}
      aria-label={`${label}, ${state === "booked" ? "already booked" : state === "closed" ? "not available" : state}`}
      className="aspect-square w-full rounded-full focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand enabled:cursor-pointer enabled:hover:opacity-80 disabled:cursor-default"
    >
      <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden="true">
        <circle cx="20" cy="20" r="15" style={{ fill: paint.fill, stroke: paint.stroke }} strokeWidth={paint.sw} strokeDasharray={paint.dash} />
        <text x="20" y={whole ? 20.5 : 19.5} textAnchor="middle" fontSize={whole ? 13 : 10.5} fontWeight={paint.w} style={{ fill: paint.tc }}>{whole ? h : `${h}:${String(m).padStart(2, "0")}`}</text>
        <text x="20" y="28.5" textAnchor="middle" fontSize="8.5" style={{ fill: paint.ac }}>{ap}</text>
        {state === "booked" && <line x1="11" y1="29" x2="29" y2="11" strokeWidth="1.2" style={{ stroke: "var(--booked-fg)" }} />}
      </svg>
    </button>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return <div className="flex items-baseline justify-between gap-4 py-2.5 text-[15px]"><dt className="text-muted">{k}</dt><dd className="text-right font-medium">{v}</dd></div>;
}

export function TimePage() {
  const { slug = "" } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const date = params.get("date") ?? "";
  const unitParam = params.get("unit") ?? undefined;
  const changeId = params.get("change");

  const [venue, setVenue] = useState<Venue | null>(null);
  const [day, setDay] = useState<DayView | null>(null);
  const [sel, setSel] = useState<{ i: number; n: number } | null>(null); // first slot index and how many
  const [error, setError] = useState("");
  const [bookError, setBookError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<BookingResult | null>(null);
  const [tries, setTries] = useState(0);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [askGuest, setAskGuest] = useState(false);
  const [guestError, setGuestError] = useState("");

  useEffect(() => { fetch("/api/me").then((r) => setSignedIn(r.ok)).catch(() => setSignedIn(false)); }, []);
  useEffect(() => { getVenue(slug).then(setVenue).catch((e) => setError(e.message)); }, [slug]);
  useEffect(() => {
    if (!date) return;
    setDay(null);
    setError("");
    getDay(slug, date, unitParam, changeId ?? undefined).then((d) => {
      setDay(d);
      // Coming back after sign-in: restore the hours that were chosen.
      const start = Number(params.get("start")), n = Number(params.get("n"));
      const i = d.slots.findIndex((s) => s.start === start);
      if (i >= 0 && n >= 1 && n <= MAX_SLOTS && d.slots.slice(i, i + n).length === n && d.slots.slice(i, i + n).every((s) => s.state === "free")) setSel({ i, n });
      else setSel(null);
    }).catch((e) => setError(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, date, unitParam, tries]);

  const picked = useMemo(() => (day && sel ? day.slots.slice(sel.i, sel.i + sel.n) : []), [day, sel]);
  const total = picked.reduce((a, s) => a + s.price, 0);

  if (!date) return <Navigate to={`/v/${slug}/date`} replace />;
  if (!venue && error) return <PageMessage>{error}</PageMessage>;
  if (!venue) return <PageMessage>Loading...</PageMessage>;

  const unit = venue.units.find((u) => u.id === (day?.unitId ?? unitParam)) ?? venue.units[0];
  const whole = (venue.slotMinutes % 60) === 0;
  const unitWord = venue.type === "indoor" ? "hall" : "pitch";
  const goDate = () => navigate(`/v/${slug}/date?date=${date}${unitParam ? `&unit=${unitParam}` : ""}${changeId ? `&change=${changeId}` : ""}`);

  function tap(i: number) {
    if (!day) return;
    setBookError("");
    const free = (k: number) => day.slots[k]?.state === "free";
    if (!sel) return setSel({ i, n: 1 });
    const end = sel.i + sel.n;
    if (i === sel.i && sel.n === 1) return setSel(null);
    if (i === end - 1) return setSel({ i: sel.i, n: sel.n - 1 }); // drop the last hour
    if (i === sel.i) return setSel({ i: sel.i + 1, n: sel.n - 1 }); // drop the first hour
    if (i === end && free(i) && sel.n < MAX_SLOTS) return setSel({ i: sel.i, n: sel.n + 1 });
    if (i === sel.i - 1 && free(i) && sel.n < MAX_SLOTS) return setSel({ i, n: sel.n + 1 });
    setSel({ i, n: 1 }); // anywhere else starts a new choice
  }

  async function book(guest?: { name: string; phone: string }) {
    if (!day || !sel || !unit) return;
    if (signedIn === null) return;
    const start = day.slots[sel.i].start;
    if (changeId) {
      setBusy(true); setBookError("");
      const r = await changeBooking(changeId, { unitId: unit.id, date, start, slots: sel.n });
      setBusy(false);
      if (r.ok) return navigate("/bookings");
      if (r.status === 409) setTries((t) => t + 1);
      return setBookError(r.error);
    }
    if (!signedIn && !guest) return setAskGuest(true);
    setBusy(true);
    setBookError("");
    setGuestError("");
    const r = await createBooking({ slug, unitId: unit.id, date, start, slots: sel.n, guestName: guest?.name, guestPhone: guest?.phone });
    setBusy(false);
    if (r.ok) {
      if (guest) { rememberBooking(r.booking.id); saveGuest(guest); }
      setAskGuest(false);
      return setDone(r.booking);
    }
    if (r.status === 409) { setAskGuest(false); setTries((t) => t + 1); } // someone took it: reload the rings
    if (askGuest && r.status !== 409) return setGuestError(r.error);
    setBookError(r.error);
  }

  /* ----- Request sent ----- */
  if (done) {
    const start = day!.slots[sel!.i].start, end = start + sel!.n * day!.slotMinutes;
    return (
      <BookingShell title="Request sent" subtitle={venue.name} venueName={venue.name} onBack={() => navigate(`/v/${slug}`)}
        summary={{ label: "Amount to pay the venue", value: pkr(done.price), action: "Done", onAction: () => navigate(`/v/${slug}`) }}>
        <div className="mx-auto max-w-lg pt-4 lg:mx-0">
          <div className="flex flex-col items-center text-center lg:items-start lg:text-left">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-tag text-tag-fg"><CheckCircle2 size={30} /></span>
            <h2 className="mt-4 text-xl font-semibold">Your slot is held</h2>
            <p className="mt-1 text-sm text-muted">It is confirmed once {venue.name} receives your payment. {done.expiresAt ? `${payWithin(done.expiresAt)}, or the slot is released.` : ""}</p>
          </div>
          <dl className="mt-6 divide-y divide-line rounded-2xl border border-line bg-card px-4">
            <Row k="Venue" v={venue.name} /><Row k={unitWord === "hall" ? "Hall" : "Pitch"} v={unit?.name ?? ""} />
            <Row k="Date" v={dayLabel(date, true)} /><Row k="Time" v={rangeText(start, end)} />
            <Row k="Total" v={pkr(done.price)} /><Row k="Status" v="Awaiting payment" />
          </dl>
          <div className="mt-4 flex items-start gap-3 rounded-2xl border border-line bg-card p-4 text-sm">
            <Wallet size={20} className="mt-0.5 shrink-0 text-muted" />
            <div><p className="font-semibold">How to pay</p><p className="mt-1 whitespace-pre-line text-muted">{venue.paymentInstructions || "Contact the venue to arrange payment."}</p></div>
          </div>
          {(venue.phone || venue.address) && (
            <ul className="mt-4 space-y-2 text-sm text-muted">
              {venue.phone && <li className="flex items-center gap-2.5"><Phone size={16} /><a href={`tel:${venue.phone}`} className="hover:underline">{venue.phone}</a><span aria-hidden="true">·</span><a href={waLink(venue.phone)} target="_blank" rel="noreferrer" className="font-medium text-fg hover:underline">WhatsApp</a></li>}
              {venue.address && <li className="flex items-center gap-2.5"><MapPin size={16} />{venue.address}</li>}
            </ul>
          )}
        </div>
      </BookingShell>
    );
  }

  const first = picked[0], endMin = first ? first.start + picked.length * (day?.slotMinutes ?? 60) : 0;
  const count = picked.length;
  const unitsWord = whole ? (count === 1 ? "hour" : "hours") : (count === 1 ? "slot" : "slots");
  const hint = whole ? "Tap the first hour, then add hours next to it." : "Tap the first slot, then add slots next to it.";

  return (
    <BookingShell
      title={dayLabel(date)} subtitle={`${venue.name}${unit ? `, ${unit.name}` : ""}`} venueName={venue.name} onBack={goDate}
      summary={{
        label: count ? `${count} ${unitsWord}` : "Time", value: count ? `${rangeText(first.start, endMin)}, ${pkr(total)}` : "Select a start time",
        action: changeId ? "Move booking" : "Book", disabled: !count || !day || signedIn === null, busy: busy && !askGuest, onAction: () => book(),
      }}
    >
      <div className="mx-auto max-w-[460px] lg:mx-0 lg:max-w-[500px]">
        {venue.units.length > 1 && (
          <div className="flex flex-wrap gap-2 px-1 pb-1 pt-2" role="radiogroup" aria-label={unitWord === "hall" ? "Choose a hall" : "Choose a pitch"}>
            {venue.units.map((u) => {
              const on = u.id === unit?.id;
              return (
                <button key={u.id} type="button" role="radio" aria-checked={on}
                  onClick={() => setParams((p) => { p.set("unit", u.id); p.delete("start"); p.delete("n"); return p; }, { replace: true })}
                  className={`h-10 rounded-full border px-4 text-sm font-medium ${on ? "border-[var(--pick-stroke)] bg-[var(--pick-fill)] text-[var(--pick-fg)]" : "border-line bg-card text-fg"}`}>{u.name}</button>
              );
            })}
          </div>
        )}
        <p className="px-1 pb-1 pt-2 text-sm text-muted">{hint}</p>

        {error ? (
          <p role="alert" className="mt-4 text-sm" style={{ color: "var(--danger)" }}>{error} <button className="underline" onClick={() => setTries((t) => t + 1)}>Try again</button></p>
        ) : !day ? (
          <p className="mt-6 text-sm text-muted">Loading hours...</p>
        ) : !day.open ? (
          <div className="mt-6 rounded-2xl border border-line bg-card p-5 text-sm text-muted">
            {venue.name} is closed on this day. <button className="font-medium text-fg underline" onClick={goDate}>Pick another date</button>
          </div>
        ) : (
          <>
            {PARTS.map((p) => {
              const cells = day.slots.map((s, i) => ({ s, i })).filter(({ s }) => s.start >= p.from && s.start < p.from + 360);
              if (!cells.some(({ s }) => s.start + day.slotMinutes > day.open!.from && s.start < day.open!.to)) return null; // venue closed all this part of the day
              return (
                <section key={p.name} aria-label={p.name}>
                  <div className="flex justify-between px-2 pb-1 pt-4 text-xs text-muted"><span className="font-semibold">{p.name}</span><span>{rangeText(p.from, p.from + 360)}</span></div>
                  <div className="grid grid-cols-6 gap-0.5">
                    {cells.map(({ s, i }) => <TimeRing key={s.start} slot={s} whole={whole} selected={!!sel && i >= sel.i && i < sel.i + sel.n} onTap={() => tap(i)} />)}
                  </div>
                </section>
              );
            })}
            <div className="flex flex-wrap gap-x-3.5 gap-y-1.5 px-1 pt-5 text-xs text-muted">
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full border-2 border-[var(--slot-free-stroke)]" />Free</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[var(--pick-fill)] ring-1 ring-[var(--pick-stroke)]" />Selected</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[var(--booked-bg)] ring-1 ring-[var(--slot-booked-stroke)]" />Booked</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full border-[1.5px] border-dashed border-[var(--closed)]" />Closed</span>
            </div>
          </>
        )}
        {bookError && <p role="alert" className="mt-4 rounded-xl border border-line bg-card px-4 py-3 text-sm" style={{ color: "var(--danger)" }}>{bookError}</p>}
        {!day && !error && <span className="sr-only" aria-live="polite">Loading</span>}
      </div>
      {askGuest && <GuestSheet initial={savedGuest()} busy={busy} error={guestError} onClose={() => setAskGuest(false)} onSubmit={(d) => book(d)}
        signInHref={`/signin?next=${encodeURIComponent(`/v/${slug}/time?date=${date}&unit=${unit?.id ?? ""}&start=${day?.slots[sel?.i ?? 0]?.start ?? 0}&n=${sel?.n ?? 1}`)}`} />}
    </BookingShell>
  );
}
