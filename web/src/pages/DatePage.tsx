import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BookingShell, PageMessage } from "@/components/booking/BookingShell";
import { addMonths, dayLabel, daysInMonth, firstWeekday, getAvailability, getVenue, monthOf, monthTitle, type Availability, type Venue } from "@/lib/api";

const C = 2 * Math.PI * 15;
const clientToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

function DayRing({ n, status, fill, selected, label, onPick }: {
  n: number; status: string; fill: number; selected: boolean; label: string; onPick: () => void;
}) {
  const full = status === "full", live = status === "open";
  const dim = !live && !selected;
  const stroke = selected ? "var(--pick-stroke)" : full ? "var(--day-full-track)" : "var(--ring-track)";
  return (
    <button
      type="button" disabled={!live} onClick={onPick} aria-pressed={selected} aria-label={label}
      className="aspect-square w-full rounded-full focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand enabled:cursor-pointer enabled:hover:opacity-80 disabled:cursor-default"
    >
      <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden="true">
        <circle cx="20" cy="20" r="15" style={{ fill: selected ? "var(--pick-fill)" : "none", stroke }} strokeWidth={selected ? 2.5 : 2} />
        {live && !selected && fill > 0 && (
          <circle cx="20" cy="20" r="15" fill="none" style={{ stroke: "var(--ring-arc)" }} strokeWidth="2" strokeLinecap="round"
            strokeDasharray={`${(C * fill).toFixed(1)} ${C.toFixed(1)}`} transform="rotate(-90 20 20)" />
        )}
        <text x="20" y="24.5" textAnchor="middle" fontSize="12.5" fontWeight={selected ? 600 : 400}
          style={{ fill: selected ? "var(--pick-fg)" : full ? "var(--day-full-fg)" : dim ? "var(--day-full-fg)" : "var(--fg)" }}>{n}</text>
      </svg>
    </button>
  );
}

export function DatePage() {
  const { slug = "" } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const selected = params.get("date") ?? "";
  const [venue, setVenue] = useState<Venue | null>(null);
  const [month, setMonth] = useState(() => monthOf(selected || clientToday()));
  const [data, setData] = useState<Availability | null>(null);
  const [error, setError] = useState("");
  const [tries, setTries] = useState(0);

  useEffect(() => { getVenue(slug).then(setVenue).catch((e) => setError(e.message)); }, [slug]);
  useEffect(() => {
    setData(null);
    setError("");
    getAvailability(slug, month, params.get("change") ?? undefined).then(setData).catch((e) => setError(e.message));
  }, [slug, month, tries, params.get("change")]);

  const today = data?.today ?? clientToday();
  const byDate = useMemo(() => new Map((data?.days ?? []).map((d) => [d.date, d])), [data]);
  const canPrev = month > monthOf(today);
  const canNext = month < addMonths(monthOf(today), Math.min(12, Math.ceil((venue?.maxAdvanceDays ?? 365) / 30)));
  const unit = params.get("unit");
  const change = params.get("change");

  if (!venue && error) return <PageMessage>{error}</PageMessage>;
  if (!venue) return <PageMessage>Loading...</PageMessage>;

  const cells: (number | null)[] = [...Array(firstWeekday(month)).fill(null), ...Array.from({ length: daysInMonth(month) }, (_, i) => i + 1)];
  const dateOf = (n: number) => `${month}-${String(n).padStart(2, "0")}`;
  const pick = (d: string) => setParams((p) => { p.set("date", d); return p; }, { replace: true });

  return (
    <BookingShell
      title="Pick a date" subtitle={venue.name} venueName={venue.name}
      onBack={() => navigate(change ? "/bookings" : `/v/${slug}`)}
      summary={{
        label: "Selected", value: selected ? dayLabel(selected) : "No date yet",
        action: "Choose time", disabled: !selected,
        onAction: () => navigate(`/v/${slug}/time?date=${selected}${unit ? `&unit=${unit}` : ""}${change ? `&change=${change}` : ""}`),
      }}
    >
      <div className="mx-auto max-w-[440px] lg:mx-0 lg:max-w-[520px]">
        <div className="flex items-center justify-between px-1 pb-2 pt-3">
          <Button variant="outline" size="icon" aria-label="Previous month" disabled={!canPrev} onClick={() => setMonth(addMonths(month, -1))}><ChevronLeft size={18} /></Button>
          <h2 className="text-[17px] font-semibold" aria-live="polite">{monthTitle(month)}</h2>
          <Button variant="outline" size="icon" aria-label="Next month" disabled={!canNext} onClick={() => setMonth(addMonths(month, 1))}><ChevronRight size={18} /></Button>
        </div>

        <div className="grid grid-cols-7 pb-1 text-center text-xs text-muted" aria-hidden="true">
          {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => <span key={i}>{d}</span>)}
        </div>
        <div className="grid grid-cols-7 gap-0.5">
          {cells.map((n, i) => {
            if (n === null) return <div key={`b${i}`} />;
            const date = dateOf(n), info = byDate.get(date);
            const status = info?.status ?? "closed";
            const fill = info?.fill ?? 0;
            const word = status === "full" ? "fully booked" : status === "open" ? `${Math.round(fill * 100)}% booked` : status === "past" ? "passed" : "closed";
            return <DayRing key={date} n={n} status={data ? status : "closed"} fill={fill} selected={selected === date} label={`${dayLabel(date, true)}, ${word}`} onPick={() => pick(date)} />;
          })}
        </div>

        {error ? (
          <p role="alert" className="mt-4 text-sm" style={{ color: "var(--danger)" }}>{error} <button className="underline" onClick={() => setTries((t) => t + 1)}>Try again</button></p>
        ) : (
          <div className="flex flex-wrap gap-x-4 gap-y-1.5 px-1 pt-4 text-xs text-muted">
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full border-2 border-[var(--ring-arc)]" />Ring = how full</span>
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[var(--pick-fill)] ring-1 ring-[var(--pick-stroke)]" />Selected</span>
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[var(--ring-track)]" />Full or closed</span>
          </div>
        )}
      </div>
    </BookingShell>
  );
}
