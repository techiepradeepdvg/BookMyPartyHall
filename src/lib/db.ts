import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { ensureDavanagereSeed } from "./seed-davanagere";

const DATA_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), "utsavspace-data")
  : path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "parthall.db");

declare global {
  var __parthallDb: DatabaseSync | undefined;
  var __parthallSeeded: boolean | undefined;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(":");
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, "hex");
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

function initSchema(db: DatabaseSync) {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      mobile TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      avatar_url TEXT,
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS user_roles (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role TEXT NOT NULL CHECK (role IN ('customer', 'owner', 'admin')),
      granted_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (user_id, role)
    );

    CREATE TABLE IF NOT EXISTS hall_owners (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      business_name TEXT NOT NULL,
      gst_number TEXT,
      bio TEXT,
      contact_privacy TEXT NOT NULL DEFAULT 'after_booking' CHECK (contact_privacy IN ('public', 'masked', 'after_booking')),
      is_verified INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      description TEXT,
      icon TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS locations (
      id TEXT PRIMARY KEY,
      city TEXT NOT NULL,
      state TEXT NOT NULL,
      popular_areas_json TEXT NOT NULL DEFAULT '[]',
      is_active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      UNIQUE (city, state)
    );

    CREATE TABLE IF NOT EXISTS halls (
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL REFERENCES hall_owners(id) ON DELETE CASCADE,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      hall_type TEXT NOT NULL CHECK (hall_type IN ('party_hall', 'convention_hall', 'marriage_hall', 'banquet_hall', 'rooftop_venue', 'resort_lawn')),
      description TEXT NOT NULL,
      address_line TEXT NOT NULL,
      area TEXT NOT NULL,
      city TEXT NOT NULL,
      state TEXT NOT NULL,
      pin_code TEXT NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      google_maps_url TEXT,
      seating_capacity INTEGER NOT NULL,
      floating_capacity INTEGER NOT NULL,
      parking_capacity INTEGER NOT NULL DEFAULT 0,
      area_sqft INTEGER,
      contact_phone TEXT,
      contact_email TEXT,
      privacy_show_phone INTEGER NOT NULL DEFAULT 0,
      cancellation_policy TEXT NOT NULL,
      house_rules TEXT,
      approval_status TEXT NOT NULL DEFAULT 'pending' CHECK (approval_status IN ('pending', 'approved', 'rejected', 'suspended')),
      rejection_reason TEXT,
      is_verified INTEGER NOT NULL DEFAULT 0,
      is_featured INTEGER NOT NULL DEFAULT 0,
      popularity_score INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_halls_city_area ON halls(city, area, pin_code);
    CREATE INDEX IF NOT EXISTS idx_halls_status ON halls(approval_status, hall_type);

    CREATE TABLE IF NOT EXISTS hall_photos (
      id TEXT PRIMARY KEY,
      hall_id TEXT NOT NULL REFERENCES halls(id) ON DELETE CASCADE,
      url TEXT NOT NULL,
      media_type TEXT NOT NULL DEFAULT 'image' CHECK (media_type IN ('image', 'video')),
      caption TEXT,
      is_cover INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS facilities (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      icon TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'general'
    );

    CREATE TABLE IF NOT EXISTS hall_facilities (
      hall_id TEXT NOT NULL REFERENCES halls(id) ON DELETE CASCADE,
      facility_id TEXT NOT NULL REFERENCES facilities(id) ON DELETE CASCADE,
      notes TEXT,
      PRIMARY KEY (hall_id, facility_id)
    );

    CREATE TABLE IF NOT EXISTS pricing (
      id TEXT PRIMARY KEY,
      hall_id TEXT NOT NULL REFERENCES halls(id) ON DELETE CASCADE,
      slot_type TEXT NOT NULL CHECK (slot_type IN ('half_day', 'full_day', 'one_and_half_day', 'two_days', 'custom')),
      label TEXT NOT NULL,
      duration_hours INTEGER NOT NULL,
      base_price REAL NOT NULL,
      extra_hour_price REAL NOT NULL DEFAULT 0,
      cleaning_fee REAL NOT NULL DEFAULT 0,
      security_deposit REAL NOT NULL DEFAULT 0,
      tax_percent REAL NOT NULL DEFAULT 18,
      advance_percent REAL NOT NULL DEFAULT 30,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (hall_id, slot_type)
    );

    CREATE TABLE IF NOT EXISTS availability (
      id TEXT PRIMARY KEY,
      hall_id TEXT NOT NULL REFERENCES halls(id) ON DELETE CASCADE,
      start_datetime TEXT NOT NULL,
      end_datetime TEXT NOT NULL,
      block_type TEXT NOT NULL DEFAULT 'maintenance' CHECK (block_type IN ('maintenance', 'personal', 'offline_booking')),
      reason TEXT,
      created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_availability_hall ON availability(hall_id, start_datetime, end_datetime);

    CREATE TABLE IF NOT EXISTS bookings (
      id TEXT PRIMARY KEY,
      booking_code TEXT NOT NULL UNIQUE,
      hall_id TEXT NOT NULL REFERENCES halls(id) ON DELETE CASCADE,
      customer_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      pricing_id TEXT REFERENCES pricing(id) ON DELETE SET NULL,
      slot_type TEXT NOT NULL CHECK (slot_type IN ('half_day', 'full_day', 'one_and_half_day', 'two_days', 'custom')),
      start_datetime TEXT NOT NULL,
      end_datetime TEXT NOT NULL,
      duration_hours REAL NOT NULL,
      guest_count INTEGER NOT NULL,
      event_type TEXT NOT NULL,
      special_requests TEXT,
      base_amount REAL NOT NULL,
      additional_charges REAL NOT NULL DEFAULT 0,
      security_deposit REAL NOT NULL DEFAULT 0,
      tax_amount REAL NOT NULL DEFAULT 0,
      total_amount REAL NOT NULL,
      advance_amount REAL NOT NULL DEFAULT 0,
      balance_amount REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'rejected', 'cancelled', 'completed')),
      cancellation_reason TEXT,
      cancelled_by TEXT,
      owner_notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_bookings_hall_dates ON bookings(hall_id, status, start_datetime, end_datetime);
    CREATE INDEX IF NOT EXISTS idx_bookings_customer ON bookings(customer_id, status);

    CREATE TABLE IF NOT EXISTS payments (
      id TEXT PRIMARY KEY,
      booking_id TEXT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
      payment_type TEXT NOT NULL CHECK (payment_type IN ('advance', 'balance', 'deposit', 'refund', 'full')),
      amount REAL NOT NULL,
      payment_method TEXT NOT NULL DEFAULT 'offline_pending' CHECK (payment_method IN ('offline_pending', 'upi_manual', 'bank_transfer', 'cash', 'online_gateway')),
      payment_status TEXT NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'paid', 'refunded', 'failed')),
      transaction_ref TEXT,
      paid_at TEXT,
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id TEXT PRIMARY KEY,
      hall_id TEXT NOT NULL REFERENCES halls(id) ON DELETE CASCADE,
      booking_id TEXT NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE CASCADE,
      customer_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
      title TEXT,
      comment TEXT NOT NULL,
      photos_json TEXT NOT NULL DEFAULT '[]',
      owner_reply TEXT,
      owner_replied_at TEXT,
      is_reported INTEGER NOT NULL DEFAULT 0,
      report_reason TEXT,
      reported_by TEXT,
      moderation_status TEXT NOT NULL DEFAULT 'published' CHECK (moderation_status IN ('published', 'flagged', 'removed')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      link TEXT,
      is_read INTEGER NOT NULL DEFAULT 0,
      email_sent INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS platform_activity_logs (
      id TEXT PRIMARY KEY,
      actor_id TEXT,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT,
      details_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
}

function seedIfEmpty(db: DatabaseSync) {
  const row = db.prepare("SELECT COUNT(*) as cnt FROM users").get() as { cnt: number };
  if (row.cnt > 0) return;

  const now = new Date();
  const isoOffsetDays = (days: number, hour = 10, min = 0) => {
    const d = new Date(now.getTime() + days * 86400000);
    d.setHours(hour, min, 0, 0);
    return d.toISOString();
  };

  const insertUser = db.prepare(
    `INSERT INTO users (id, name, email, mobile, password_hash, status) VALUES (?, ?, ?, ?, ?, 'active')`
  );
  const insertRole = db.prepare(
    `INSERT INTO user_roles (id, user_id, role) VALUES (?, ?, ?)`
  );

  // Sample accounts for testing all 3 roles
  const adminId = "usr-admin-001";
  const owner1UserId = "usr-owner-001";
  const owner2UserId = "usr-owner-002";
  const customer1Id = "usr-cust-001";
  const customer2Id = "usr-cust-002";

  insertUser.run(adminId, "Pradeep Admin", "admin@utsavspace.in", "9800000001", hashPassword("Admin@123"));
  insertRole.run("role-admin-1", adminId, "admin");

  insertUser.run(owner1UserId, "Vikramaditya Rao", "owner@utsavspace.in", "9845011223", hashPassword("Owner@123"));
  insertRole.run("role-owner-1", owner1UserId, "owner");

  insertUser.run(owner2UserId, "Meenakshi Sundaram", "meenakshi@royalmandapam.in", "9840099887", hashPassword("Owner@123"));
  insertRole.run("role-owner-2", owner2UserId, "owner");

  insertUser.run(customer1Id, "Ananya Sharma", "customer@utsavspace.in", "9900112233", hashPassword("Customer@123"));
  insertRole.run("role-cust-1", customer1Id, "customer");

  insertUser.run(customer2Id, "Rohan Kulkarni", "rohan@example.in", "9988776655", hashPassword("Customer@123"));
  insertRole.run("role-cust-2", customer2Id, "customer");

  // Owners
  const insertOwner = db.prepare(
    `INSERT INTO hall_owners (id, user_id, business_name, gst_number, bio, contact_privacy, is_verified) VALUES (?, ?, ?, ?, ?, ?, ?)`
  );
  insertOwner.run(
    "own-001",
    owner1UserId,
    "Rao Signature Venues Pvt. Ltd.",
    "29AABCR1234F1Z5",
    "Premier hospitality group managing luxury banquet and convention spaces in Bengaluru & Hyderabad.",
    "after_booking",
    1
  );
  insertOwner.run(
    "own-002",
    owner2UserId,
    "Royal Mandapam & Heritage Halls",
    "33AABCM9876K1Z2",
    "Curated traditional marriage halls, sunlit lawns, and modern party venues across South & West India.",
    "masked",
    1
  );

  // Categories
  const insertCategory = db.prepare(
    `INSERT INTO categories (id, slug, name, description, icon, sort_order) VALUES (?, ?, ?, ?, ?, ?)`
  );
  insertCategory.run("cat-1", "party_hall", "Party Halls", "Vibrant spaces for birthdays, anniversaries & mixers", "party", 1);
  insertCategory.run("cat-2", "convention_hall", "Convention Halls", "Large-scale auditoriums & expo halls", "building", 2);
  insertCategory.run("cat-3", "marriage_hall", "Marriage Halls", "Grand mandapams & wedding reception venues", "rings", 3);
  insertCategory.run("cat-4", "banquet_hall", "Banquet Halls", "Elegant indoor dining & celebration halls", "utensils", 4);
  insertCategory.run("cat-5", "rooftop_venue", "Rooftop Venues", "Open-air skyline terraces for evening events", "sparkles", 5);
  insertCategory.run("cat-6", "resort_lawn", "Resort Lawns", "Lush green lawns & poolside celebration venues", "trees", 6);

  // Locations
  const insertLocation = db.prepare(
    `INSERT INTO locations (id, city, state, popular_areas_json, sort_order) VALUES (?, ?, ?, ?, ?)`
  );
  insertLocation.run("loc-1", "Bengaluru", "Karnataka", JSON.stringify(["Indiranagar", "Koramangala", "Whitefield", "Jayanagar"]), 1);
  insertLocation.run("loc-2", "Hyderabad", "Telangana", JSON.stringify(["Jubilee Hills", "Banjara Hills", "Gachibowli", "Madhapur"]), 2);
  insertLocation.run("loc-3", "Chennai", "Tamil Nadu", JSON.stringify(["T. Nagar", "Adyar", "Anna Nagar", "OMR"]), 3);
  insertLocation.run("loc-4", "Mumbai", "Maharashtra", JSON.stringify(["Bandra", "Juhu", "Powai", "Lower Parel"]), 4);
  insertLocation.run("loc-5", "Pune", "Maharashtra", JSON.stringify(["Koregaon Park", "Baner", "Viman Nagar"]), 5);
  insertLocation.run("loc-6", "Delhi", "Delhi", JSON.stringify(["Chattarpur", "Saket", "Vasant Kunj"]), 6);

  // Facilities
  const facilities = [
    ["fac-ac", "ac", "Central AC", "wind", "comfort"],
    ["fac-park", "parking", "Valet & Parking", "car", "logistics"],
    ["fac-cat", "catering", "In-House Catering", "utensils", "food"],
    ["fac-outcat", "outside_catering", "Outside Catering Allowed", "chef-hat", "food"],
    ["fac-dj", "dj_sound", "DJ & Pro Sound", "music", "entertainment"],
    ["fac-decor", "stage_decor", "Stage & Custom Decor", "sparkles", "decor"],
    ["fac-dg", "power_backup", "100% Power Backup", "zap", "utilities"],
    ["fac-bridal", "bridal_suite", "Bridal & Green Rooms", "door-open", "comfort"],
    ["fac-wifi", "wifi", "High-Speed Wi-Fi", "wifi", "tech"],
    ["fac-led", "projector", "LED Wall & Projector", "monitor", "tech"],
    ["fac-wheel", "wheelchair", "Wheelchair Accessible", "accessibility", "accessibility"],
    ["fac-bar", "alcohol_permitted", "Bar / Alcohol Permitted", "wine", "policy"],
  ];
  const insertFacility = db.prepare(
    `INSERT INTO facilities (id, slug, name, icon, category) VALUES (?, ?, ?, ?, ?)`
  );
  for (const f of facilities) {
    insertFacility.run(f[0], f[1], f[2], f[3], f[4]);
  }

  // Halls
  const hallsData = [
    {
      id: "hall-1",
      owner_id: "own-001",
      slug: "grand-emerald-ballroom-indiranagar",
      name: "The Grand Emerald Ballroom",
      hall_type: "banquet_hall",
      description:
        "A column-free luxury banquet hall in the heart of Indiranagar featuring crystal chandeliers, acoustic wood panelling, a pre-function foyer, and dedicated bridal suites. Ideal for receptions, milestone birthdays, and corporate galas.",
      address_line: "100 Feet Road, Near CMH Junction",
      area: "Indiranagar",
      city: "Bengaluru",
      state: "Karnataka",
      pin_code: "560038",
      latitude: 12.9784,
      longitude: 77.6408,
      seating_capacity: 350,
      floating_capacity: 550,
      parking_capacity: 90,
      area_sqft: 8500,
      contact_phone: "+91 98450 11223",
      contact_email: "events@emeraldindiranagar.in",
      privacy_show_phone: 0,
      cancellation_policy: "Free cancellation up to 7 days prior. 50% advance retained within 7 days; 100% retained within 48 hours.",
      house_rules: "Music levels must adhere to 10:30 PM municipal norms. Firecrackers prohibited indoors.",
      approval_status: "approved",
      is_verified: 1,
      is_featured: 1,
      popularity_score: 98,
      photos: [
        ["/images/venues/venue-ballroom.svg", "Grand Emerald Ballroom main chandelier hall", 1],
        ["/images/venues/venue-stage.svg", "Customized floral reception stage setup", 0],
        ["/images/venues/venue-banquet.svg", "Fine-dining banquet round-table layout", 0],
      ],
      facilities: ["fac-ac", "fac-park", "fac-cat", "fac-dj", "fac-decor", "fac-dg", "fac-bridal", "fac-wifi", "fac-wheel"],
      pricing: [
        ["half_day", "Half Day (5 Hours)", 5, 18000, 3500, 2000, 5000, 18, 30],
        ["full_day", "Full Day (12 Hours)", 12, 32000, 3000, 2500, 8000, 18, 30],
        ["one_and_half_day", "1.5 Days (Evening + Full Day)", 36, 46000, 2800, 3000, 10000, 18, 35],
        ["two_days", "Two Full Days (48 Hours)", 48, 60000, 2500, 3500, 12000, 18, 35],
      ],
    },
    {
      id: "hall-2",
      owner_id: "own-001",
      slug: "crestview-convention-centre-jubilee-hills",
      name: "Crestview Convention Centre",
      hall_type: "convention_hall",
      description:
        "State-of-the-art convention hall with a 40-ft 4K LED backdrop, tiered theatrical sound, breakout VIP lounges, and dual loading bays for expos, product launches, and mega weddings.",
      address_line: "Plot 42, Road No. 36, Jubilee Hills",
      area: "Jubilee Hills",
      city: "Hyderabad",
      state: "Telangana",
      pin_code: "500033",
      latitude: 17.4326,
      longitude: 78.4071,
      seating_capacity: 800,
      floating_capacity: 1200,
      parking_capacity: 220,
      area_sqft: 18000,
      contact_phone: "+91 98450 11223",
      contact_email: "bookings@crestviewhyd.in",
      privacy_show_phone: 1,
      cancellation_policy: "Free rescheduling up to 14 days before event. 25% cancellation fee up to 7 days prior.",
      house_rules: "Setup crew access permitted 2 hours before slot start with prior gate pass.",
      approval_status: "approved",
      is_verified: 1,
      is_featured: 1,
      popularity_score: 95,
      photos: [
        ["/images/venues/venue-convention.svg", "Main convention auditorium & LED wall", 1],
        ["/images/venues/venue-ballroom.svg", "Pre-function atrium & VIP lounge", 0],
      ],
      facilities: ["fac-ac", "fac-park", "fac-cat", "fac-outcat", "fac-dj", "fac-decor", "fac-dg", "fac-wifi", "fac-led", "fac-wheel"],
      pricing: [
        ["half_day", "Half Day (6 Hours)", 6, 42000, 6000, 4000, 15000, 18, 30],
        ["full_day", "Full Day (12 Hours)", 12, 75000, 5500, 5000, 20000, 18, 30],
        ["one_and_half_day", "1.5 Days (36 Hours)", 36, 108000, 5000, 6000, 25000, 18, 35],
        ["two_days", "Two Full Days (48 Hours)", 48, 138000, 4500, 7500, 30000, 18, 40],
      ],
    },
    {
      id: "hall-3",
      owner_id: "own-002",
      slug: "kalyani-heritage-mandapam-adyar",
      name: "Sri Kalyani Heritage Mandapam",
      hall_type: "marriage_hall",
      description:
        "Traditional South Indian architectural mandapam blended with modern comfort: teakwood pillars, separate 300-seat dining hall, homam-friendly ventilation, and 6 AC guest rooms.",
      address_line: "24 Sardar Patel Road, Adyar",
      area: "Adyar",
      city: "Chennai",
      state: "Tamil Nadu",
      pin_code: "600020",
      latitude: 13.0067,
      longitude: 80.2572,
      seating_capacity: 500,
      floating_capacity: 750,
      parking_capacity: 110,
      area_sqft: 12000,
      contact_phone: "+91 98400 99887",
      contact_email: "desk@kalyanimandapam.in",
      privacy_show_phone: 0,
      cancellation_policy: "75% refund if cancelled 21+ days prior. Non-refundable within 10 days of muhurtham date.",
      house_rules: "Vegetarian catering only inside the main dining hall. Traditional nadaswaram & acoustic music welcomed.",
      approval_status: "approved",
      is_verified: 1,
      is_featured: 1,
      popularity_score: 92,
      photos: [
        ["/images/venues/venue-marriage.svg", "Traditional carved mandapam & stage", 1],
        ["/images/venues/venue-stage.svg", "Floral wedding mandap decor", 0],
      ],
      facilities: ["fac-ac", "fac-park", "fac-outcat", "fac-decor", "fac-dg", "fac-bridal", "fac-wheel"],
      pricing: [
        ["half_day", "Half Day (5 Hours)", 5, 22000, 4000, 2500, 10000, 18, 30],
        ["full_day", "Full Day (12 Hours)", 12, 40000, 3500, 3500, 15000, 18, 30],
        ["one_and_half_day", "1.5 Days (Muhurtham + Eve)", 36, 56000, 3000, 4000, 15000, 18, 35],
        ["two_days", "Two Full Days (48 Hours)", 48, 72000, 3000, 5000, 20000, 18, 35],
      ],
    },
    {
      id: "hall-4",
      owner_id: "own-002",
      slug: "azure-skydeck-party-lounge-bandra",
      name: "Azure Skydeck & Party Lounge",
      hall_type: "rooftop_venue",
      description:
        "Chic open-air rooftop terrace overlooking Bandra skyline with retractable pergola, curated cocktail bar counter, and concert-grade DJ rig. Built for sangeets, milestone birthdays, and sundowners.",
      address_line: "Linking Road, Bandra West",
      area: "Bandra",
      city: "Mumbai",
      state: "Maharashtra",
      pin_code: "400050",
      latitude: 19.0607,
      longitude: 72.8362,
      seating_capacity: 140,
      floating_capacity: 240,
      parking_capacity: 45,
      area_sqft: 4600,
      contact_phone: "+91 98400 99887",
      contact_email: "parties@azureskydeck.in",
      privacy_show_phone: 1,
      cancellation_policy: "Free cancellation up to 5 days prior. Rain backup indoor annex included at no extra charge.",
      house_rules: "Outside alcohol permitted with valid FL-4 permit. Rooftop DJ concludes at 11:00 PM.",
      approval_status: "approved",
      is_verified: 1,
      is_featured: 1,
      popularity_score: 94,
      photos: [
        ["/images/venues/venue-rooftop.svg", "Twilight skyline rooftop deck", 1],
        ["/images/venues/venue-party.svg", "Ambient cocktail & dance floor", 0],
      ],
      facilities: ["fac-park", "fac-cat", "fac-dj", "fac-decor", "fac-dg", "fac-wifi", "fac-bar"],
      pricing: [
        ["half_day", "Half Day (4 Hours)", 4, 10000, 2500, 1500, 5000, 18, 30],
        ["full_day", "Full Day (12 Hours)", 12, 18000, 2200, 2000, 7500, 18, 30],
        ["one_and_half_day", "1.5 Days (36 Hours)", 36, 25000, 2000, 2500, 10000, 18, 30],
        ["two_days", "Two Full Days (48 Hours)", 48, 35000, 2000, 3000, 10000, 18, 35],
      ],
    },
    {
      id: "hall-5",
      owner_id: "own-001",
      slug: "velvet-petal-party-hall-koramangala",
      name: "Velvet Petal Party Hall",
      hall_type: "party_hall",
      description:
        "Boutique contemporary party hall in Koramangala 4th Block with customizable neon & floral backdrops, kids play corner, buffet gallery, and plug-and-play AV setup.",
      address_line: "80 Feet Road, 4th Block, Koramangala",
      area: "Koramangala",
      city: "Bengaluru",
      state: "Karnataka",
      pin_code: "560034",
      latitude: 12.9352,
      longitude: 77.6245,
      seating_capacity: 120,
      floating_capacity: 180,
      parking_capacity: 35,
      area_sqft: 3200,
      contact_phone: "+91 98450 11223",
      contact_email: "hello@velvetpetal.in",
      privacy_show_phone: 0,
      cancellation_policy: "Free cancellation up to 72 hours before event start time.",
      house_rules: "Confetti cannons allowed only with biodegradable paper confetti.",
      approval_status: "approved",
      is_verified: 1,
      is_featured: 0,
      popularity_score: 86,
      photos: [
        ["/images/venues/venue-party.svg", "Boutique party floor & lighting", 1],
        ["/images/venues/venue-banquet.svg", "Buffet & dessert counter zone", 0],
      ],
      facilities: ["fac-ac", "fac-park", "fac-cat", "fac-outcat", "fac-dj", "fac-wifi", "fac-led", "fac-wheel"],
      pricing: [
        ["half_day", "Half Day (4 Hours)", 4, 10000, 2000, 1000, 3000, 18, 25],
        ["full_day", "Full Day (12 Hours)", 12, 18000, 1800, 1500, 5000, 18, 30],
        ["one_and_half_day", "1.5 Days (36 Hours)", 36, 25000, 1600, 2000, 6000, 18, 30],
        ["two_days", "Two Full Days (48 Hours)", 48, 35000, 1500, 2500, 7500, 18, 30],
      ],
    },
    {
      id: "hall-6",
      owner_id: "own-002",
      slug: "eden-palms-resort-lawn-baner",
      name: "Eden Palms Resort Lawn & Glasshouse",
      hall_type: "resort_lawn",
      description:
        "Manicured 22,000 sq.ft celebration lawn paired with an air-conditioned glasshouse pavilion, poolside cocktail deck, and valet parking for grand weddings and family retreats.",
      address_line: "Pancard Club Road, Baner",
      area: "Baner",
      city: "Pune",
      state: "Maharashtra",
      pin_code: "411045",
      latitude: 18.559,
      longitude: 73.7868,
      seating_capacity: 600,
      floating_capacity: 1000,
      parking_capacity: 180,
      area_sqft: 22000,
      contact_phone: "+91 98400 99887",
      contact_email: "events@edenpalmspune.in",
      privacy_show_phone: 0,
      cancellation_policy: "Full refund minus ₹5,000 processing fee up to 15 days before event.",
      house_rules: "Glassware prohibited near poolside deck; acrylic stemware provided.",
      approval_status: "approved",
      is_verified: 1,
      is_featured: 1,
      popularity_score: 91,
      photos: [
        ["/images/venues/venue-lawn.svg", "Evening lit resort lawn & glasshouse", 1],
        ["/images/venues/venue-stage.svg", "Poolside mandap & fairy lights", 0],
      ],
      facilities: ["fac-ac", "fac-park", "fac-cat", "fac-outcat", "fac-dj", "fac-decor", "fac-dg", "fac-bridal", "fac-bar"],
      pricing: [
        ["half_day", "Half Day (6 Hours)", 6, 32000, 5000, 3500, 12000, 18, 30],
        ["full_day", "Full Day (12 Hours)", 12, 58000, 4500, 4500, 15000, 18, 30],
        ["one_and_half_day", "1.5 Days (36 Hours)", 36, 82000, 4000, 5500, 20000, 18, 35],
        ["two_days", "Two Full Days (48 Hours)", 48, 105000, 3500, 6500, 25000, 18, 35],
      ],
    },
    {
      id: "hall-7",
      owner_id: "own-001",
      slug: "lotus-pavilion-banquet-chattarpur",
      name: "The Lotus Pavilion Banquet",
      hall_type: "banquet_hall",
      description:
        "Newly renovated boutique banquet venue in South Delhi featuring lush courtyard entry, warm brass accents, and custom multi-cuisine catering kitchens.",
      address_line: "Main Chattarpur Mandir Road, Chattarpur",
      area: "Chattarpur",
      city: "Delhi",
      state: "Delhi",
      pin_code: "110074",
      latitude: 28.5067,
      longitude: 77.1749,
      seating_capacity: 280,
      floating_capacity: 420,
      parking_capacity: 100,
      area_sqft: 7400,
      contact_phone: "+91 98450 11223",
      contact_email: "delhi@lotuspavilion.in",
      privacy_show_phone: 0,
      cancellation_policy: "Free cancellation up to 10 days before event.",
      house_rules: "Valet parking mandatory for groups above 100 guests.",
      approval_status: "pending",
      is_verified: 0,
      is_featured: 0,
      popularity_score: 50,
      photos: [
        ["/images/venues/venue-banquet.svg", "Main dining pavilion interior", 1],
      ],
      facilities: ["fac-ac", "fac-park", "fac-cat", "fac-decor", "fac-dg", "fac-bridal"],
      pricing: [
        ["half_day", "Half Day (5 Hours)", 5, 24000, 4000, 2500, 8000, 18, 30],
        ["full_day", "Full Day (12 Hours)", 12, 44000, 3500, 3500, 10000, 18, 30],
      ],
    },
  ];

  const insertHall = db.prepare(`
    INSERT INTO halls (
      id, owner_id, slug, name, hall_type, description, address_line, area, city, state, pin_code,
      latitude, longitude, google_maps_url, seating_capacity, floating_capacity, parking_capacity, area_sqft,
      contact_phone, contact_email, privacy_show_phone, cancellation_policy, house_rules,
      approval_status, is_verified, is_featured, popularity_score
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertPhoto = db.prepare(
    `INSERT INTO hall_photos (id, hall_id, url, media_type, caption, is_cover, sort_order) VALUES (?, ?, ?, 'image', ?, ?, ?)`
  );
  const insertHallFac = db.prepare(
    `INSERT INTO hall_facilities (hall_id, facility_id) VALUES (?, ?)`
  );
  const insertPricing = db.prepare(`
    INSERT INTO pricing (
      id, hall_id, slot_type, label, duration_hours, base_price, extra_hour_price,
      cleaning_fee, security_deposit, tax_percent, advance_percent, is_active
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);

  for (const h of hallsData) {
    const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${h.latitude},${h.longitude}`;
    insertHall.run(
      h.id, h.owner_id, h.slug, h.name, h.hall_type, h.description,
      h.address_line, h.area, h.city, h.state, h.pin_code,
      h.latitude, h.longitude, mapsUrl, h.seating_capacity, h.floating_capacity,
      h.parking_capacity, h.area_sqft, h.contact_phone, h.contact_email,
      h.privacy_show_phone, h.cancellation_policy, h.house_rules,
      h.approval_status, h.is_verified, h.is_featured, h.popularity_score
    );

    h.photos.forEach((p, idx) => {
      insertPhoto.run(`photo-${h.id}-${idx + 1}`, h.id, p[0] as string, p[1] as string, p[2] as number, idx);
    });
    for (const fid of h.facilities) {
      insertHallFac.run(h.id, fid);
    }
    h.pricing.forEach((pr, idx) => {
      insertPricing.run(
        `price-${h.id}-${idx + 1}`,
        h.id,
        pr[0] as string,
        pr[1] as string,
        pr[2] as number,
        pr[3] as number,
        pr[4] as number,
        pr[5] as number,
        pr[6] as number,
        pr[7] as number,
        pr[8] as number
      );
    });
  }

  // Availability block (owner maintenance/personal block on hall-1 in 8 days)
  db.prepare(
    `INSERT INTO availability (id, hall_id, start_datetime, end_datetime, block_type, reason, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    "blk-001",
    "hall-1",
    isoOffsetDays(8, 0, 0),
    isoOffsetDays(8, 23, 59),
    "maintenance",
    "Annual chandelier & acoustic inspection",
    owner1UserId
  );

  // Sample Bookings (completed, confirmed, pending, cancelled)
  const insertBooking = db.prepare(`
    INSERT INTO bookings (
      id, booking_code, hall_id, customer_id, pricing_id, slot_type,
      start_datetime, end_datetime, duration_hours, guest_count, event_type, special_requests,
      base_amount, additional_charges, security_deposit, tax_amount, total_amount,
      advance_amount, balance_amount, status, cancellation_reason, owner_notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  // Completed booking for customer1 at hall-1 (allows review + shows completed review)
  insertBooking.run(
    "bkg-001", "UV-2026-1001", "hall-1", customer1Id, "price-hall-1-2", "full_day",
    isoOffsetDays(-14, 9, 0), isoOffsetDays(-14, 21, 0), 12, 280, "Engagement Ceremony",
    "Need pastel floral stage backdrop and valet counter.",
    32000, 2500, 8000, 6210, 48710, 12213, 36497, "completed", null, "Event completed smoothly. Deposit refunded."
  );

  // Completed booking for customer1 at hall-4 (eligible for submitting a new review!)
  insertBooking.run(
    "bkg-002", "UV-2026-1002", "hall-4", customer1Id, "price-hall-4-1", "half_day",
    isoOffsetDays(-5, 18, 0), isoOffsetDays(-5, 22, 0), 4, 110, "30th Birthday Bash",
    "Sunset cocktail lighting and house DJ.",
    10000, 1500, 5000, 2070, 18570, 4071, 14499, "completed", null, "Great party!"
  );

  // Confirmed upcoming booking for customer1 at hall-3
  insertBooking.run(
    "bkg-003", "UV-2026-1003", "hall-3", customer1Id, "price-hall-3-2", "full_day",
    isoOffsetDays(12, 8, 0), isoOffsetDays(12, 20, 0), 12, 420, "Family Wedding Reception",
    "Separate vegan buffet counter requested.",
    40000, 3500, 15000, 7830, 66330, 15399, 50931, "confirmed", null, "Advance received. Stage team assigned."
  );

  // Pending booking request from customer2 at hall-1 (owner can Accept or Reject!)
  insertBooking.run(
    "bkg-004", "UV-2026-1004", "hall-1", customer2Id, "price-hall-1-1", "half_day",
    isoOffsetDays(6, 17, 0), isoOffsetDays(6, 22, 0), 5, 180, "Corporate Annual Mixer",
    "Requires wireless lapel mics and podium.",
    18000, 2000, 5000, 3600, 28600, 7080, 21520, "pending", null, null
  );

  // Cancelled booking for customer1 at hall-5
  insertBooking.run(
    "bkg-005", "UV-2026-1005", "hall-5", customer1Id, "price-hall-5-1", "half_day",
    isoOffsetDays(20, 11, 0), isoOffsetDays(20, 15, 0), 4, 80, "Baby Shower",
    null,
    10000, 1000, 3000, 1980, 15980, 3495, 12485, "cancelled", "Rescheduling to next month due to family travel.", null
  );

  // Payments
  const insertPay = db.prepare(`
    INSERT INTO payments (id, booking_id, payment_type, amount, payment_method, payment_status, transaction_ref, paid_at, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertPay.run("pay-001", "bkg-001", "full", 48710, "upi_manual", "paid", "UPI-88372190", isoOffsetDays(-15), "Full settlement + deposit");
  insertPay.run("pay-002", "bkg-002", "full", 18570, "bank_transfer", "paid", "NEFT-4451209", isoOffsetDays(-6), "Settled via NEFT");
  insertPay.run("pay-003", "bkg-003", "advance", 15399, "upi_manual", "paid", "UPI-99201441", isoOffsetDays(-1), "30% booking advance");
  insertPay.run("pay-004", "bkg-004", "advance", 7080, "offline_pending", "pending", null, null, "Awaiting owner confirmation");

  // Reviews
  db.prepare(`
    INSERT INTO reviews (id, hall_id, booking_id, customer_id, rating, title, comment, owner_reply, owner_replied_at, moderation_status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'published')
  `).run(
    "rev-001",
    "hall-1",
    "bkg-001",
    customer1Id,
    5,
    "Impeccable acoustics and super helpful venue manager",
    "We hosted our engagement for 280 guests here. The chandeliers, AC cooling, and valet coordination were seamless. Zero hidden charges!",
    "Thank you Ananya! It was a pleasure hosting your engagement ceremony.",
    isoOffsetDays(-12)
  );

  // Notifications
  const insertNotif = db.prepare(`
    INSERT INTO notifications (id, user_id, type, title, message, link, is_read, email_sent)
    VALUES (?, ?, ?, ?, ?, ?, ?, 1)
  `);
  insertNotif.run(
    "not-001",
    customer1Id,
    "booking_confirmed",
    "Booking Confirmed: Sri Kalyani Heritage Mandapam",
    "Your booking UV-2026-1003 has been confirmed by the hall owner.",
    "/dashboard/customer",
    0
  );
  insertNotif.run(
    "not-002",
    customer1Id,
    "review_reminder",
    "Share your review for Azure Skydeck & Party Lounge",
    "Your event UV-2026-1002 is marked completed. Rate your experience!",
    "/dashboard/customer?tab=reviews",
    0
  );
  insertNotif.run(
    "not-003",
    owner1UserId,
    "new_booking_request",
    "New Booking Request (UV-2026-1004)",
    "Rohan Kulkarni requested The Grand Emerald Ballroom for 180 guests.",
    "/dashboard/owner",
    0
  );
  insertNotif.run(
    "not-004",
    adminId,
    "hall_pending_approval",
    "New Hall Awaiting Verification",
    "The Lotus Pavilion Banquet (Delhi) has been submitted for approval.",
    "/dashboard/admin",
    0
  );

  db.prepare(
    `INSERT INTO platform_activity_logs (id, actor_id, action, entity_type, entity_id, details_json) VALUES (?, ?, ?, ?, ?, ?)`
  ).run(
    "log-001",
    adminId,
    "platform_initialized",
    "system",
    "seed",
    JSON.stringify({ hallsSeeded: hallsData.length, usersSeeded: 5 })
  );
}

export function getDb(): DatabaseSync {
  if (!globalThis.__parthallDb) {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const db = new DatabaseSync(DB_PATH);
    initSchema(db);
    globalThis.__parthallDb = db;
  }
  if (!globalThis.__parthallSeeded) {
    seedIfEmpty(globalThis.__parthallDb);
    ensureDavanagereSeed(globalThis.__parthallDb, hashPassword);
    globalThis.__parthallSeeded = true;
  }
  return globalThis.__parthallDb;
}
