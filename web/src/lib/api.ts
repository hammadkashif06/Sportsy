export interface Venue {
  name: string; slug: string; type: "indoor" | "ground"; sport: string;
  area: { name: string; city: string } | null;
  description: string | null; address: string | null; phone: string | null;
  paymentInstructions: string | null; slotMinutes: number; pricePerSlot: number;
  hours: { weekday: number; opens: string; closes: string }[];
  photos: string[];
  units: { id: string; name: string; description: string | null; facilities: string[]; photos: string[]; price: number }[];
  site: {
    tagline: string; logo: string | null; banner: { on: boolean; text: string } | null;
    links: { instagram?: string; facebook?: string; website?: string };
    sections: { about: boolean; halls: boolean; gallery: boolean; prices: boolean; contact: boolean; hours: boolean };
  };
  paymentWindowMinutes: number; minSlots: number; maxSlots: number; maxAdvanceDays: number;
}

export async function getVenue(slug: string): Promise<Venue> {
  const r = await fetch(`/api/venues/${encodeURIComponent(slug)}`);
  if (!r.ok) throw new Error(r.status === 404 ? "Venue not found" : "Could not load the venue");
  return r.json();
}

export const pkr = (n: number) => "Rs " + n.toLocaleString("en-PK");

export function time12(hm: string) {
  const [h, m] = hm.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h >= 12 && h < 24 ? "pm" : "am"}`;
}

export function hoursText(hours: Venue["hours"]) {
  if (!hours.length) return "Hours not set";
  const same = hours.length === 7 && hours.every((h) => h.opens === hours[0].opens && h.closes === hours[0].closes);
  if (!same) return "Hours vary by day";
  const { opens, closes } = hours[0];
  if (opens === "00:00" && closes >= "23:59") return "Open 24 hours";
  return `Every day ${time12(opens)} to ${time12(closes)}`;
}

/* ---------- Booking (screens 2 and 3) ---------- */

export interface DayInfo { date: string; status: "past" | "closed" | "open" | "full"; fill: number }
export interface Availability { month: string; today: string; days: DayInfo[] }
export interface DaySlot { start: number; state: "free" | "booked" | "closed"; price: number }
export interface DayView { date: string; unitId: string; slotMinutes: number; open: { from: number; to: number } | null; slots: DaySlot[] }
export interface BookingResult { id: string; status: string; price: number; startsAt?: string; endsAt?: string; expiresAt?: string | null }

async function getJson<T>(url: string, fail: string): Promise<T> {
  const r = await fetch(url, { cache: "no-store" });
  if (!r.ok) throw new Error(fail);
  return r.json();
}

export const getAvailability = (slug: string, month: string, exclude?: string) =>
  getJson<Availability>(`/api/venues/${encodeURIComponent(slug)}/availability?month=${month}${exclude ? `&exclude=${exclude}` : ""}`, "Could not load the calendar");

export const getDay = (slug: string, date: string, unit?: string, exclude?: string) =>
  getJson<DayView>(`/api/venues/${encodeURIComponent(slug)}/day?date=${date}${unit ? `&unit=${unit}` : ""}${exclude ? `&exclude=${exclude}` : ""}`, "Could not load the hours");

export type BookResponse = { ok: true; booking: BookingResult } | { ok: false; status: number; error: string };

export async function createBooking(input: { slug: string; unitId: string; date: string; start: number; slots: number; guestName?: string; guestPhone?: string }): Promise<BookResponse> {
  try {
    const r = await fetch("/api/bookings", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(input) });
    const d = await r.json().catch(() => ({}));
    return r.ok ? { ok: true, booking: d } : { ok: false, status: r.status, error: d.error ?? "Could not book. Please try again." };
  } catch {
    return { ok: false, status: 0, error: "No connection. Please try again." };
  }
}

/* ---------- Dates and times ---------- */

const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export const monthTitle = (month: string) => `${MONTHS[Number(month.slice(5)) - 1]} ${month.slice(0, 4)}`;
export const monthOf = (date: string) => date.slice(0, 7);
export function addMonths(month: string, n: number) {
  const t = Number(month.slice(0, 4)) * 12 + Number(month.slice(5)) - 1 + n;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`;
}
export const daysInMonth = (month: string) => new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0)).getUTCDate();
export const firstWeekday = (month: string) => new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)) - 1, 1)).getUTCDay();
export function dayLabel(date: string, long = false) {
  const d = new Date(`${date}T12:00:00Z`);
  const base = `${WD[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()].slice(0, 3)}`;
  return long ? `${base} ${d.getUTCFullYear()}` : base;
}

/** 0 to 1440 minutes to {h: 1-12, ap}. 1440 reads as 12 am. */
export const hour12 = (min: number) => {
  const h = Math.floor(min / 60) % 24;
  return { h: h % 12 || 12, ap: h >= 12 ? "pm" : "am", m: min % 60 };
};
export function rangeText(from: number, to: number) {
  const a = hour12(from), b = hour12(to);
  const t = (x: ReturnType<typeof hour12>) => (x.m ? `${x.h}:${String(x.m).padStart(2, "0")}` : `${x.h}`);
  return a.ap === b.ap ? `${t(a)} to ${t(b)} ${b.ap}` : `${t(a)} ${a.ap} to ${t(b)} ${b.ap}`;
}

export interface MyBooking { id: string; venueName: string; venueSlug: string; unitName: string; unitId: string; startsAt: string; endsAt: string; status: string; price: number; expiresAt: string | null; venuePhone: string | null; payment: string | null }

export async function getMyBookings(ids: string[]): Promise<MyBooking[]> {
  const r = await fetch("/api/bookings/mine", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ids }) });
  if (!r.ok) throw new Error("Could not load your bookings");
  return (await r.json()).bookings;
}

export interface VenueHit { name: string; slug: string; type: "indoor" | "ground"; slotMinutes: number; area: string; price: number; cover: string | null; units: number }
export interface Area { id: string; name: string; city: string }

export async function searchVenues(p: { type?: string; area?: string; q?: string }): Promise<VenueHit[]> {
  const qs = new URLSearchParams(Object.entries(p).filter(([, v]) => v) as [string, string][]);
  const r = await fetch(`/api/search?${qs}`);
  if (!r.ok) throw new Error("Could not load venues");
  return (await r.json()).venues;
}

export async function getAreas(): Promise<Area[]> {
  const r = await fetch("/api/areas");
  return r.ok ? (await r.json()).areas : [];
}

async function post(url: string, body?: unknown): Promise<BookResponse> {
  try {
    const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body ?? {}) });
    const d = await r.json().catch(() => ({}));
    return r.ok ? { ok: true, booking: d } : { ok: false, status: r.status, error: d.error ?? "Something went wrong. Please try again." };
  } catch {
    return { ok: false, status: 0, error: "No connection. Please try again." };
  }
}

export const cancelBooking = (id: string) => post(`/api/bookings/${id}/cancel`);
export const changeBooking = (id: string, input: { unitId: string; date: string; start: number; slots: number }) => post(`/api/bookings/${id}/change`, input);

// "Pay within 3 h" style text for an unpaid booking's deadline.
export function payWithin(iso: string | null | undefined, now = Date.now()) {
  if (!iso) return "No payment deadline";
  const ms = new Date(iso).getTime() - now;
  if (ms <= 0) return "Payment window ended";
  const m = Math.round(ms / 60000);
  if (m < 60) return `Pay within ${m} min`;
  const h = Math.round(m / 60);
  return h < 48 ? `Pay within ${h} hour${h === 1 ? "" : "s"}` : `Pay within ${Math.round(h / 24)} days`;
}

export const waLink = (phone: string) => {
  const d = phone.replace(/\D/g, "");
  return `https://wa.me/${d.startsWith("0") ? "92" + d.slice(1) : d}`;
};
