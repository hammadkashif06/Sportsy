// Pure slot and date logic for booking. All times are Pakistan time (UTC+5, no daylight saving).
export const PKT = "+05:00";
export const DAY_MS = 86_400_000;
export const MIN_MS = 60_000;

const localDate = (ms: number) => new Date(ms + 5 * 3_600_000).toISOString().slice(0, 10);
export const dayStartMs = (d: string) => Date.parse(`${d}T00:00:00${PKT}`);
export const todayStr = (now = Date.now()) => localDate(now);
export const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && localDate(dayStartMs(s)) === s;
export const weekdayOf = (d: string) => new Date(dayStartMs(d) + 12 * 3_600_000).getUTCDay(); // 0 = Sunday
export const addDays = (d: string, n: number) => localDate(dayStartMs(d) + 12 * 3_600_000 + n * DAY_MS);

export const toMin = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};
// A closing time of 00:00 or 23:59 means midnight.
export const closeMin = (t: string) => {
  const m = toMin(t);
  return m === 0 || m >= 1439 ? 1440 : m;
};

export interface Hours { opens: number; closes: number } // minutes from midnight
export interface PriceRule { weekday: number | null; from: number; to: number; price: number }
export interface Span { unitId: string; start: number; end: number } // epoch ms

export function priceAt(rules: PriceRule[], weekday: number, min: number): number {
  const hits = rules.filter((r) => (r.weekday === null || r.weekday === weekday) && min >= r.from && min < r.to);
  const hit = hits.find((r) => r.weekday !== null) ?? hits[0];
  if (hit) return hit.price;
  return rules.length ? Math.min(...rules.map((r) => r.price)) : 0;
}

const busy = (spans: Span[], a: number, b: number) => spans.some((s) => s.start < b && s.end > a);

export type DayStatus = "past" | "closed" | "open" | "full";

// Status of one calendar day across all units: fill = booked share of the slots still bookable.
export function dayStatus(
  date: string, hours: Hours | undefined, slot: number, unitIds: string[], spans: Span[], now: number,
): { status: DayStatus; fill: number } {
  if (date < todayStr(now)) return { status: "past", fill: 0 };
  if (!hours) return { status: "closed", fill: 0 };
  const ds = dayStartMs(date);
  const daySpans = spans.filter((s) => s.start < ds + DAY_MS && s.end > ds);
  let total = 0, booked = 0;
  for (const u of unitIds) {
    const mine = daySpans.filter((s) => s.unitId === u);
    for (let m = hours.opens; m + slot <= hours.closes; m += slot) {
      const s = ds + m * MIN_MS;
      if (s < now) continue;
      total++;
      if (busy(mine, s, s + slot * MIN_MS)) booked++;
    }
  }
  if (total === 0 || booked === total) return { status: "full", fill: 1 };
  return { status: "open", fill: booked / total };
}

export type SlotState = "free" | "booked" | "closed";
export interface DaySlot { start: number; state: SlotState; price: number }

// Every slot of the day for one unit (the whole 24 hours, so the client can group Night to Evening).
export function daySlots(
  date: string, hours: Hours | undefined, slot: number, spans: Span[], rules: PriceRule[], now: number,
): DaySlot[] {
  const ds = dayStartMs(date), wd = weekdayOf(date), out: DaySlot[] = [];
  for (let m = 0; m + slot <= 1440; m += slot) {
    const s = ds + m * MIN_MS;
    const open = hours && m >= hours.opens && m + slot <= hours.closes && s >= now;
    const state: SlotState = !open ? "closed" : busy(spans, s, s + slot * MIN_MS) ? "booked" : "free";
    out.push({ start: m, state, price: priceAt(rules, wd, m) });
  }
  return out;
}

export type BookingCheck = { ok: true; startsAt: Date; endsAt: Date; price: number } | { ok: false; error: string };

// Checks a requested booking against opening hours, slot grid and the booking window. Overlaps are
// enforced by the database exclusion constraint, not here.
export function checkBooking(
  date: string, startMin: number, slots: number, hours: Hours | undefined, slot: number, rules: PriceRule[], now: number,
): BookingCheck {
  if (!isDate(date)) return { ok: false, error: "Invalid date" };
  if (date > addDays(todayStr(now), 365)) return { ok: false, error: "You can book up to a year ahead" };
  if (!Number.isInteger(slots) || slots < 1 || slots > 12) return { ok: false, error: "Choose between 1 and 12 slots" };
  if (!hours) return { ok: false, error: "The venue is closed that day" };
  const end = startMin + slots * slot;
  if (!Number.isInteger(startMin) || startMin < hours.opens || end > hours.closes || (startMin - hours.opens) % slot !== 0)
    return { ok: false, error: "That time is outside the venue's opening hours" };
  const startMs = dayStartMs(date) + startMin * MIN_MS;
  if (startMs < now) return { ok: false, error: "That time has already passed" };
  let price = 0;
  for (let i = 0; i < slots; i++) price += priceAt(rules, weekdayOf(date), startMin + i * slot);
  return { ok: true, startsAt: new Date(startMs), endsAt: new Date(startMs + slots * slot * MIN_MS), price };
}
