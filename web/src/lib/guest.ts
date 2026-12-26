// What this browser remembers for people who book without an account.
const IDS = "sportsy_bookings";
const DETAILS = "sportsy_guest";

const read = <T,>(key: string, fallback: T): T => {
  try { return JSON.parse(localStorage.getItem(key) ?? "") as T; } catch { return fallback; }
};
const write = (key: string, v: unknown) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* private mode */ } };

export const guestBookingIds = () => read<string[]>(IDS, []);
export const rememberBooking = (id: string) => write(IDS, [id, ...guestBookingIds().filter((x) => x !== id)].slice(0, 50));
export const savedGuest = () => read<{ name: string; phone: string }>(DETAILS, { name: "", phone: "" });
export const saveGuest = (d: { name: string; phone: string }) => write(DETAILS, d);
