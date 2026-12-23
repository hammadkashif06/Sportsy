import { Hono } from "hono";
import { and, eq } from "drizzle-orm";
import { createAuth } from "../auth";
import { createDb } from "../db/client";
import {
  areas, businessMembers, businesses, categories, openingHours, priceRules,
  venuePhotos, venues, venueUnits,
} from "../db/schema";
import { esc, layout, slugify } from "../ui";
import type { Env } from "../index";

const RESERVED = new Set(["www", "admin", "dashboard", "api"]);
export const owner = new Hono<{ Bindings: Env }>();

async function currentUser(env: Env, req: Request) {
  const s = await createAuth(env).api.getSession({ headers: req.headers });
  return s ? (s.user as { id: string; name: string; role?: string }) : null;
}

owner.get("/owner", async (c) => {
  const u = await currentUser(c.env, c.req.raw);
  if (!u) return c.redirect("/signin");
  if (u.role !== "owner") return c.html(layout("Sportsy", `<div class="card">This page is for venue owners. <a href="/signin">Sign in as an owner</a>.</div>`, u), 403);
  const db = createDb(c.env.DATABASE_URL);
  const mine = await db
    .select({ name: venues.name, slug: venues.slug })
    .from(businessMembers)
    .innerJoin(venues, eq(venues.businessId, businessMembers.businessId))
    .where(eq(businessMembers.userId, u.id));
  const list = mine.length
    ? mine.map((v) => `<div class="card"><b>${esc(v.name)}</b><br><a href="/v/${esc(v.slug)}">View public page</a></div>`).join("")
    : `<p class="muted">You have no venues yet.</p>`;
  return c.html(layout("Your venues", `<h1>Your venues</h1>${list}<a class="btn" href="/owner/venues/new">+ Add a venue</a>`, u));
});

owner.get("/owner/venues/new", async (c) => {
  const u = await currentUser(c.env, c.req.raw);
  if (!u) return c.redirect("/signin");
  if (u.role !== "owner") return c.redirect("/owner");
  const db = createDb(c.env.DATABASE_URL);
  const areaList = await db.select().from(areas).orderBy(areas.name);
  const opts = areaList.map((a) => `<option value="${a.id}">${esc(a.name)}, ${esc(a.city)}</option>`).join("");
  return c.html(
    layout("Add a venue", `<h1>Set up your venue</h1>
<form id="f" class="card">
<label>Venue name</label><input name="name" required maxlength="80" placeholder="e.g. Gully Arena DHA">
<div class="row"><div><label>Type</label><select name="type"><option value="indoor">Indoor hall</option><option value="ground">Outdoor ground</option></select></div>
<div><label>Sport</label><select name="sport" disabled><option>Cricket</option></select></div></div>
<label>Area</label><select name="areaId" required>${opts}</select>
<label>Address</label><input name="address" maxlength="200" placeholder="Street, landmark">
<label>Phone / WhatsApp</label><input name="phone" inputmode="tel" maxlength="30" placeholder="03xx xxxxxxx">
<label>About the venue</label><textarea name="description" rows="3" maxlength="600" placeholder="Turf type, lights, parking, facilities"></textarea>
<div class="row"><div><label>Opens</label><input type="time" name="opens" value="09:00" required></div><div><label>Closes</label><input type="time" name="closes" value="23:00" required></div></div>
<div class="row"><div><label>Slot length</label><select name="slotMinutes"><option value="60">60 min</option><option value="90">90 min</option><option value="120">120 min</option></select></div>
<div><label>Price per slot (PKR)</label><input type="number" name="price" min="0" max="1000000" value="5000" required></div></div>
<label>Number of pitches / halls</label><input type="number" name="units" min="1" max="6" value="1" required>
<label>How customers pay you</label><textarea name="pay" rows="3" maxlength="400" placeholder="Easypaisa/JazzCash number, bank account title and number"></textarea>
<label>Photos (up to 6)</label><input type="file" id="photos" accept="image/*" multiple>
<div class="thumbs" id="thumbs"></div>
<p id="err" class="muted" style="color:#b00020"></p>
<button class="btn" id="go" type="submit">Create my venue page</button>
</form>
<script>
const photos=[];
function resize(file){return new Promise(res=>{const img=new Image();img.onload=()=>{
  const m=800,s=Math.min(1,m/Math.max(img.width,img.height));const cv=document.createElement("canvas");
  cv.width=Math.round(img.width*s);cv.height=Math.round(img.height*s);cv.getContext("2d").drawImage(img,0,0,cv.width,cv.height);
  let q=.8,d=cv.toDataURL("image/jpeg",q);while(d.length>200000&&q>.3){q-=.1;d=cv.toDataURL("image/jpeg",q)}res(d)};img.src=URL.createObjectURL(file)})}
document.getElementById("photos").onchange=async e=>{
  for(const f of [...e.target.files]){if(photos.length>=6)break;const d=await resize(f);photos.push(d);
    const i=document.createElement("img");i.src=d;document.getElementById("thumbs").appendChild(i)}
  e.target.value=""};
document.getElementById("f").onsubmit=async e=>{e.preventDefault();
  const b=document.getElementById("go");b.disabled=true;b.textContent="Creating...";
  const o=Object.fromEntries(new FormData(e.target));o.photos=photos;
  const r=await fetch("/owner/venues",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(o)});
  const d=await r.json().catch(()=>({}));
  if(r.ok)location.href="/v/"+d.slug+"?new=1";else{document.getElementById("err").textContent=d.error||"Something went wrong";b.disabled=false;b.textContent="Create my venue page"}};
</script>`, u),
  );
});

owner.post("/owner/venues", async (c) => {
  const u = await currentUser(c.env, c.req.raw);
  if (!u || u.role !== "owner") return c.json({ error: "Sign in as a venue owner" }, 403);
  const b = await c.req.json<Record<string, any>>().catch(() => null);
  if (!b) return c.json({ error: "Bad request" }, 400);

  const name = String(b.name ?? "").trim().slice(0, 80);
  const type = b.type === "ground" ? "ground" : "indoor";
  const slotMinutes = [60, 90, 120].includes(Number(b.slotMinutes)) ? Number(b.slotMinutes) : 60;
  const price = Math.max(0, Math.min(1_000_000, Math.floor(Number(b.price) || 0)));
  const unitCount = Math.max(1, Math.min(6, Math.floor(Number(b.units) || 1)));
  const timeOk = (t: unknown) => /^\d{2}:\d{2}$/.test(String(t));
  if (!name || !timeOk(b.opens) || !timeOk(b.closes) || String(b.opens) >= String(b.closes))
    return c.json({ error: "Enter a name and opening hours (closing time after opening time)" }, 400);
  const photos = (Array.isArray(b.photos) ? b.photos : []).slice(0, 6) as string[];
  const parsed: string[] = [];
  for (const p of photos) {
    const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(p));
    if (!m || m[1].length > 300_000) return c.json({ error: "A photo is invalid or too large" }, 400);
    parsed.push(m[1]);
  }

  const db = createDb(c.env.DATABASE_URL);
  const [area] = await db.select().from(areas).where(eq(areas.id, String(b.areaId))).limit(1);
  const [cat] = await db.select().from(categories).where(eq(categories.slug, "cricket")).limit(1);
  if (!area || !cat) return c.json({ error: "Pick an area" }, 400);

  // Reuse the owner's business or create one (subdomain = slug of the venue name, unique).
  let [m] = await db.select().from(businessMembers).where(eq(businessMembers.userId, u.id)).limit(1);
  let businessId = m?.businessId;
  if (!businessId) {
    let sub = slugify(name);
    if (RESERVED.has(sub)) sub += "-venue";
    const taken = await db.select({ id: businesses.id }).from(businesses).where(eq(businesses.subdomain, sub)).limit(1);
    if (taken.length) sub += "-" + crypto.randomUUID().slice(0, 4);
    const [biz] = await db.insert(businesses).values({ name, subdomain: sub, status: "active" }).returning();
    businessId = biz.id;
    await db.insert(businessMembers).values({ businessId, userId: u.id, role: "owner" });
  }

  let slug = slugify(name);
  const dup = await db.select({ id: venues.id }).from(venues).where(eq(venues.slug, slug)).limit(1);
  if (dup.length) slug += "-" + crypto.randomUUID().slice(0, 4);

  const [v] = await db.insert(venues).values({
    businessId, areaId: area.id, categoryId: cat.id, name, slug, type, slotMinutes,
    description: String(b.description ?? "").slice(0, 600) || null,
    address: String(b.address ?? "").slice(0, 200) || null,
    phone: String(b.phone ?? "").slice(0, 30) || null,
    paymentInstructions: String(b.pay ?? "").slice(0, 400) || null,
  }).returning();

  await db.insert(venueUnits).values(
    Array.from({ length: unitCount }, (_, i) => ({
      businessId: businessId!, venueId: v.id, name: `${type === "indoor" ? "Hall" : "Pitch"} ${i + 1}`, sortOrder: i,
    })),
  );
  await db.insert(openingHours).values(
    Array.from({ length: 7 }, (_, d) => ({ venueId: v.id, weekday: d, opensAt: b.opens + ":00", closesAt: b.closes + ":00" })),
  );
  await db.insert(priceRules).values({ venueId: v.id, weekday: null, fromTime: "00:00:00", toTime: "23:59:59", price });
  if (parsed.length)
    await db.insert(venuePhotos).values(
      parsed.map((data, i) => ({ businessId: businessId!, venueId: v.id, dataBase64: data, sortOrder: i })),
    );
  return c.json({ slug });
});
