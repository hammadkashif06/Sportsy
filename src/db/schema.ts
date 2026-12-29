import {
  boolean,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  time,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

/* ---------- Businesses (tenants) ---------- */

export const businessStatus = pgEnum("business_status", ["pending", "active", "suspended"]);

export const businesses = pgTable("businesses", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  subdomain: text("subdomain").notNull().unique(),
  status: businessStatus("status").notNull().default("pending"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/* ---------- Auth (Better Auth core tables; `role` is our extra field) ---------- */

export const platformRole = pgEnum("platform_role", ["customer", "owner", "admin"]);

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  username: text("username").unique(), // required in the app; chosen after first sign-in
  role: platformRole("role").notNull().default("customer"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  token: text("token").notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const memberRole = pgEnum("member_role", ["owner", "staff"]);

export const businessMembers = pgTable(
  "business_members",
  {
    businessId: uuid("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    role: memberRole("role").notNull().default("owner"), // legacy; roleId is the source of truth
    roleId: uuid("role_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.businessId, t.userId] })],
);

// Per-venue roles. Built-in ones (Owner, Manager, Staff) are copied in as templates and can be edited; owners add their own.
export const businessRoles = pgTable("business_roles", {
  id: uuid("id").primaryKey().defaultRandom(),
  businessId: uuid("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  permissions: jsonb("permissions").$type<string[]>().notNull().default([]),
  isOwner: boolean("is_owner").notNull().default(false), // the Owner role cannot be edited or removed
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const invitationStatus = pgEnum("invitation_status", ["pending", "accepted", "declined"]);

export const invitations = pgTable("invitations", {
  id: uuid("id").primaryKey().defaultRandom(),
  businessId: uuid("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
  invitedUserId: text("invited_user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  roleId: uuid("role_id").notNull().references(() => businessRoles.id, { onDelete: "cascade" }),
  invitedBy: text("invited_by").notNull().references(() => user.id),
  status: invitationStatus("status").notNull().default("pending"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/* ---------- Search lookups ---------- */

export const areas = pgTable("areas", {
  id: uuid("id").primaryKey().defaultRandom(),
  city: text("city").notNull(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
});

// Sports (cricket for the pitch demo).
export const categories = pgTable("categories", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
});

/* ---------- Venues ---------- */

export const venueType = pgEnum("venue_type", ["indoor", "ground"]);

export const venues = pgTable("venues", {
  id: uuid("id").primaryKey().defaultRandom(),
  businessId: uuid("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
  areaId: uuid("area_id").notNull().references(() => areas.id),
  categoryId: uuid("category_id").notNull().references(() => categories.id),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(), // public page: /v/<slug>
  type: venueType("type").notNull(),
  description: text("description"),
  address: text("address"),
  phone: text("phone"),
  paymentInstructions: text("payment_instructions"), // bank / Easypaisa / JazzCash details shown to customers
  slotMinutes: integer("slot_minutes").notNull().default(60),
  published: boolean("published").notNull().default(true),
  paymentWindowMinutes: integer("payment_window_minutes").notNull().default(240), // unpaid requests expire after this
  minSlots: integer("min_slots").notNull().default(1),
  maxSlots: integer("max_slots").notNull().default(6),
  maxAdvanceDays: integer("max_advance_days").notNull().default(90),
  site: jsonb("site").notNull().default(sql`'{}'::jsonb`), // public site customization (cover, logo, tagline, colors, sections, links, banner)
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// Bookable pitch / court / hall inside a venue. Double booking is prevented per unit.
export const venueUnits = pgTable("venue_units", {
  id: uuid("id").primaryKey().defaultRandom(),
  businessId: uuid("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
  venueId: uuid("venue_id").notNull().references(() => venues.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description"),
  facilities: text("facilities").array().notNull().default(sql`'{}'::text[]`),
  sortOrder: integer("sort_order").notNull().default(0),
});

// Photos stored in Neon for the pitch (base64, resized in the browser). Move to R2 later.
export const venuePhotos = pgTable("venue_photos", {
  id: uuid("id").primaryKey().defaultRandom(),
  businessId: uuid("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
  venueId: uuid("venue_id").notNull().references(() => venues.id, { onDelete: "cascade" }),
  unitId: uuid("unit_id").references(() => venueUnits.id, { onDelete: "cascade" }), // null = venue photo, set = photo of one hall or pitch
  contentType: text("content_type").notNull().default("image/jpeg"),
  dataBase64: text("data_base64").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// weekday: 0 = Sunday ... 6 = Saturday. A day with no row is closed.
export const openingHours = pgTable(
  "opening_hours",
  {
    venueId: uuid("venue_id").notNull().references(() => venues.id, { onDelete: "cascade" }),
    weekday: smallint("weekday").notNull(),
    opensAt: time("opens_at").notNull(),
    closesAt: time("closes_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.venueId, t.weekday] })],
);

// Price per slot (PKR) for a time band. weekday null = every day.
export const priceRules = pgTable("price_rules", {
  id: uuid("id").primaryKey().defaultRandom(),
  venueId: uuid("venue_id").notNull().references(() => venues.id, { onDelete: "cascade" }),
  unitId: uuid("unit_id").references(() => venueUnits.id, { onDelete: "cascade" }), // null = every hall; set = this hall only (replaces the venue prices for it)
  weekday: smallint("weekday"),
  fromTime: time("from_time").notNull(),
  toTime: time("to_time").notNull(),
  price: integer("price").notNull(),
});

/* ---------- Bookings ---------- */

// blocked = owner closed the slot (no customer). The exclusion constraint
// `bookings_no_overlap` (unit + time range, ignoring cancelled) is added in the migration SQL.
export const bookingStatus = pgEnum("booking_status", [
  "awaiting_payment",
  "confirmed",
  "cancelled",
  "blocked",
]);

export const bookings = pgTable("bookings", {
  id: uuid("id").primaryKey().defaultRandom(),
  businessId: uuid("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
  venueId: uuid("venue_id").notNull().references(() => venues.id, { onDelete: "cascade" }),
  unitId: uuid("unit_id").notNull().references(() => venueUnits.id, { onDelete: "cascade" }),
  customerId: text("customer_id").references(() => user.id), // null for blocked slots
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
  status: bookingStatus("status").notNull().default("awaiting_payment"),
  price: integer("price").notNull().default(0), // PKR
  expiresAt: timestamp("expires_at", { withTimezone: true }), // unpaid requests are released after this
  guestName: text("guest_name"), // set when booked without an account
  guestPhone: text("guest_phone"),
  customerNote: text("customer_note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
});
