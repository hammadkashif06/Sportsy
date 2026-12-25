export interface Venue {
  name: string; slug: string; type: "indoor" | "ground"; sport: string;
  area: { name: string; city: string } | null;
  description: string | null; address: string | null; phone: string | null;
  paymentInstructions: string | null; slotMinutes: number; pricePerSlot: number;
  hours: { weekday: number; opens: string; closes: string }[];
  photos: string[]; units: { id: string; name: string }[];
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
