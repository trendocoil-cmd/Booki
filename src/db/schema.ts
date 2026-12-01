// Booki database schema (PostgreSQL).
// Scheduling uses the business's local time (Israel): a date string (YYYY-MM-DD)
// plus minutes from midnight. Every business in the system is in one time zone.
import { relations } from "drizzle-orm";
import { boolean, index, integer, pgTable, primaryKey, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

const id = () => text("id").primaryKey().$defaultFn(() => crypto.randomUUID());
const createdAt = () => timestamp("created_at", { withTimezone: true }).defaultNow().notNull();

export const users = pgTable("users", {
  id: id(),
  phone: text("phone").notNull().unique(), // 05XXXXXXXX — the login identity
  name: text("name").notNull(),
  locale: text("locale").notNull().default("ar"), // language for messages to this person
  email: text("email"),
  passwordHash: text("password_hash"), // business owners and admins log in with phone + password
  failedLogins: integer("failed_logins").notNull().default(0),
  lockedUntil: timestamp("locked_until", { withTimezone: true }),
  createdAt: createdAt(),
});

/** One-time login codes sent by SMS. Only a hash of the code is stored. */
export const otpCodes = pgTable("otp_codes", {
  id: id(),
  phone: text("phone").notNull(),
  codeHash: text("code_hash").notNull(),
  attempts: integer("attempts").notNull().default(0),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: createdAt(),
}, (t) => [index("otp_phone_idx").on(t.phone, t.createdAt)]);

export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(), // sha256 of the cookie token
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
}, (t) => [index("sessions_user_idx").on(t.userId)]);

export const businesses = pgTable("businesses", {
  id: id(),
  ownerId: text("owner_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(), // Arabic name
  nameHe: text("name_he").notNull().default(""), // Hebrew name
  slug: text("slug").notNull().unique(),
  phone: text("phone").notNull().default(""),
  city: text("city").notNull().default(""), // Arabic
  cityHe: text("city_he").notNull().default(""),
  address: text("address").notNull().default(""), // Arabic
  addressHe: text("address_he").notNull().default(""),
  about: text("about").notNull().default(""), // Arabic
  aboutHe: text("about_he").notNull().default(""), // Hebrew
  color: text("color").notNull().default("#4361ee"),
  logo: text("logo"), // data URL for now; move to object storage later
  cover: text("cover"), // header background image (data URL, resized on upload)
  coverColor: text("cover_color").notNull().default("#1f2a44"), // header background when there is no image
  instagram: text("instagram").notNull().default(""), // username without @
  waze: text("waze").notNull().default(""), // full Waze link; empty = navigate by address
  locale: text("locale").notNull().default("ar"),
  plan: text("plan").notNull().default("basic"), // basic | pro | business
  trialEndsAt: timestamp("trial_ends_at", { withTimezone: true }).notNull(),
  paidUntil: text("paid_until"), // YYYY-MM-DD, last day the subscription covers (set by the platform admin)
  extraStaff: integer("extra_staff").notNull().default(0), // paid add-on seats on the pro plan
  slotStep: integer("slot_step").notNull().default(15),
  // WhatsApp: confirmation on booking, a reminder N hours before, optional auto-release when not confirmed
  notifyOnBook: boolean("notify_on_book").notNull().default(true),
  remindHours: integer("remind_hours").notNull().default(24), // 0 = no reminders
  autoRelease: boolean("auto_release").notNull().default(false),
  releaseHours: integer("release_hours").notNull().default(3), // release if not confirmed this many hours before
  status: text("status").notNull().default("active"), // active | suspended (set by the platform admin)
  createdAt: createdAt(),
}, (t) => [index("businesses_owner_idx").on(t.ownerId)]);

/** Payments the platform owner received outside the system (cash, bank transfer, Bit…). */
export const payments = pgTable("payments", {
  id: id(),
  businessId: text("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
  amount: integer("amount").notNull(), // shekels
  months: integer("months").notNull(),
  plan: text("plan").notNull(),
  coversFrom: text("covers_from").notNull(),
  coversTo: text("covers_to").notNull(),
  note: text("note").notNull().default(""),
  createdAt: createdAt(),
}, (t) => [index("payments_business_idx").on(t.businessId)]);

export const staff = pgTable("staff", {
  id: id(),
  businessId: text("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  // the staff member signs in to the dashboard with this phone (sees only their own calendar)
  phone: text("phone").notNull().default(""),
  color: text("color").notNull().default("sky"),
  active: boolean("active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: createdAt(),
}, (t) => [index("staff_business_idx").on(t.businessId), index("staff_phone_idx").on(t.phone)]);

/** One row per working weekday (0 = Sunday). No row = day off. */
export const workingHours = pgTable("working_hours", {
  id: id(),
  staffId: text("staff_id").notNull().references(() => staff.id, { onDelete: "cascade" }),
  weekday: integer("weekday").notNull(),
  startMin: integer("start_min").notNull(),
  endMin: integer("end_min").notNull(),
  // optional break inside the day (no bookings offered in it)
  breakStartMin: integer("break_start_min"),
  breakEndMin: integer("break_end_min"),
}, (t) => [uniqueIndex("working_hours_staff_day").on(t.staffId, t.weekday)]);

export const timeOff = pgTable("time_off", {
  id: id(),
  staffId: text("staff_id").notNull().references(() => staff.id, { onDelete: "cascade" }),
  date: text("date").notNull(),
  note: text("note").notNull().default(""),
}, (t) => [uniqueIndex("time_off_staff_date").on(t.staffId, t.date)]);

export const services = pgTable("services", {
  id: id(),
  businessId: text("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
  name: text("name").notNull(), // Arabic name
  nameHe: text("name_he").notNull().default(""), // Hebrew name
  durationMin: integer("duration_min").notNull(),
  price: integer("price").notNull(), // whole shekels
  active: boolean("active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: createdAt(),
}, (t) => [index("services_business_idx").on(t.businessId)]);

/** Which staff perform which service. A service with no rows is offered by everyone. */
export const staffServices = pgTable("staff_services", {
  staffId: text("staff_id").notNull().references(() => staff.id, { onDelete: "cascade" }),
  serviceId: text("service_id").notNull().references(() => services.id, { onDelete: "cascade" }),
}, (t) => [primaryKey({ columns: [t.staffId, t.serviceId] })]);

export const clients = pgTable("clients", {
  id: id(),
  businessId: text("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  phone: text("phone").notNull(), // 05XXXXXXXX
  locale: text("locale").notNull().default("ar"), // language the client booked in; messages use it
  notes: text("notes").notNull().default(""),
  createdAt: createdAt(),
}, (t) => [uniqueIndex("clients_business_phone").on(t.businessId, t.phone)]);

export const appointments = pgTable("appointments", {
  id: id(),
  businessId: text("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
  staffId: text("staff_id").notNull().references(() => staff.id, { onDelete: "cascade" }),
  serviceId: text("service_id").notNull().references(() => services.id, { onDelete: "cascade" }),
  clientId: text("client_id").notNull().references(() => clients.id, { onDelete: "cascade" }),
  date: text("date").notNull(),
  startMin: integer("start_min").notNull(),
  endMin: integer("end_min").notNull(),
  price: integer("price").notNull(),
  status: text("status").notNull().default("booked"), // booked | confirmed | completed | cancelled | no_show
  source: text("source").notNull().default("online"), // online | manual
  note: text("note").notNull().default(""),
  groupId: text("group_id"), // several services booked together share a group
  // the client's private link (/c/<token>) to confirm or cancel; shared by a group
  confirmToken: text("confirm_token"),
  reminderSentAt: timestamp("reminder_sent_at", { withTimezone: true }),
  confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
  createdAt: createdAt(),
}, (t) => [index("appointments_client_idx").on(t.clientId), index("appointments_token_idx").on(t.confirmToken), index("appointments_date_idx").on(t.date), index("appointments_business_date").on(t.businessId, t.date), index("appointments_staff_date").on(t.staffId, t.date)]);

/** Customers waiting for a free slot on a day and part of day. */
export const waitlist = pgTable("waitlist", {
  id: id(),
  businessId: text("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  phone: text("phone").notNull(),
  serviceIds: text("service_ids").notNull(), // comma separated, in the order picked
  staffId: text("staff_id"), // null = anyone
  date: text("date").notNull(),
  part: text("part").notNull(), // morning | noon | evening
  locale: text("locale").notNull().default("ar"), // language for the notification
  status: text("status").notNull().default("waiting"), // waiting | booked | removed
  token: text("token").notNull().$defaultFn(() => crypto.randomUUID().replace(/-/g, "")),
  notifiedAt: timestamp("notified_at", { withTimezone: true }),
  createdAt: createdAt(),
}, (t) => [index("waitlist_business_date").on(t.businessId, t.date), uniqueIndex("waitlist_token").on(t.token)]);

/** Every WhatsApp/SMS message the system sends (or would send, in test mode). */
export const messages = pgTable("messages", {
  id: id(),
  businessId: text("business_id").references(() => businesses.id, { onDelete: "cascade" }),
  phone: text("phone").notNull(),
  kind: text("kind").notNull(), // waitlist | reminder | …
  body: text("body").notNull(),
  status: text("status").notNull(), // sent | test | failed | quota
  providerId: text("provider_id"), // WhatsApp message id
  error: text("error"),
  createdAt: createdAt(),
}, (t) => [index("messages_business_idx").on(t.businessId, t.createdAt)]);

/** Rate-limit hits (shared by all server instances). Old rows are pruned automatically. */
export const rateHits = pgTable("rate_hits", {
  id: id(),
  key: text("key").notNull(), // bucket:ip
  at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("rate_hits_key_at").on(t.key, t.at)]);

/** Messages sent from the public contact page. */
export const contactMessages = pgTable("contact_messages", {
  id: id(),
  name: text("name").notNull(),
  phone: text("phone").notNull(),
  email: text("email").notNull().default(""),
  topic: text("topic").notNull(),
  body: text("body").notNull(),
  handled: boolean("handled").notNull().default(false),
  createdAt: createdAt(),
});

// ── relations (for db.query … with) ──
export const usersRel = relations(users, ({ many }) => ({ sessions: many(sessions), businesses: many(businesses) }));
export const sessionsRel = relations(sessions, ({ one }) => ({ user: one(users, { fields: [sessions.userId], references: [users.id] }) }));
export const businessesRel = relations(businesses, ({ one, many }) => ({
  owner: one(users, { fields: [businesses.ownerId], references: [users.id] }),
  staff: many(staff), services: many(services), clients: many(clients), appointments: many(appointments), payments: many(payments),
}));
export const paymentsRel = relations(payments, ({ one }) => ({ business: one(businesses, { fields: [payments.businessId], references: [businesses.id] }) }));
export const staffRel = relations(staff, ({ one, many }) => ({
  business: one(businesses, { fields: [staff.businessId], references: [businesses.id] }),
  hours: many(workingHours), timeOff: many(timeOff), appointments: many(appointments), services: many(staffServices),
}));
export const workingHoursRel = relations(workingHours, ({ one }) => ({ staff: one(staff, { fields: [workingHours.staffId], references: [staff.id] }) }));
export const timeOffRel = relations(timeOff, ({ one }) => ({ staff: one(staff, { fields: [timeOff.staffId], references: [staff.id] }) }));
export const servicesRel = relations(services, ({ one, many }) => ({
  business: one(businesses, { fields: [services.businessId], references: [businesses.id] }),
  staff: many(staffServices), appointments: many(appointments),
}));
export const staffServicesRel = relations(staffServices, ({ one }) => ({
  staff: one(staff, { fields: [staffServices.staffId], references: [staff.id] }),
  service: one(services, { fields: [staffServices.serviceId], references: [services.id] }),
}));
export const clientsRel = relations(clients, ({ one, many }) => ({
  business: one(businesses, { fields: [clients.businessId], references: [businesses.id] }), appointments: many(appointments),
}));
export const appointmentsRel = relations(appointments, ({ one }) => ({
  business: one(businesses, { fields: [appointments.businessId], references: [businesses.id] }),
  staff: one(staff, { fields: [appointments.staffId], references: [staff.id] }),
  service: one(services, { fields: [appointments.serviceId], references: [services.id] }),
  client: one(clients, { fields: [appointments.clientId], references: [clients.id] }),
}));
export const waitlistRel = relations(waitlist, ({ one }) => ({ business: one(businesses, { fields: [waitlist.businessId], references: [businesses.id] }) }));
export const messagesRel = relations(messages, ({ one }) => ({ business: one(businesses, { fields: [messages.businessId], references: [businesses.id] }) }));
