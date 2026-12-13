import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { AuthError, getCurrentUser, requireUser } from "@/lib/auth";
import { checkHallAvailability } from "@/lib/availability";
import { getDb } from "@/lib/db";
import { queryHalls } from "@/lib/halls";
import { createNotification, logPlatformActivity } from "@/lib/notifications";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q") || undefined;
  const city = searchParams.get("city") || undefined;
  const hallType = searchParams.get("hallType") || undefined;
  const minCapacity = searchParams.get("minCapacity") ? Number(searchParams.get("minCapacity")) : undefined;
  const maxPrice = searchParams.get("maxPrice") ? Number(searchParams.get("maxPrice")) : undefined;
  const facilitiesParam = searchParams.get("facilities");
  const facilitySlugs = facilitiesParam ? facilitiesParam.split(",").filter(Boolean) : undefined;
  const sortBy = (searchParams.get("sortBy") || "popularity") as
    | "popularity"
    | "price_asc"
    | "price_desc"
    | "rating"
    | "newest"
    | "distance";
  const lat = searchParams.get("lat") ? Number(searchParams.get("lat")) : undefined;
  const lng = searchParams.get("lng") ? Number(searchParams.get("lng")) : undefined;
  const mine = searchParams.get("mine") === "true";
  const date = searchParams.get("date");

  let ownerId: string | undefined;
  let includeAllStatuses = false;

  if (mine) {
    const user = await getCurrentUser();
    if (!user?.owner_profile) {
      return NextResponse.json({ error: "Owner account required" }, { status: 403 });
    }
    ownerId = user.owner_profile.id;
    includeAllStatuses = true;
  }

  let halls = queryHalls({
    q,
    city,
    hallType,
    minCapacity,
    maxPrice,
    facilitySlugs,
    sortBy,
    lat: Number.isFinite(lat) ? lat : undefined,
    lng: Number.isFinite(lng) ? lng : undefined,
    ownerId,
    includeAllStatuses,
  });

  // Optional availability filter for a requested date
  if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
    const startIso = `${date}T09:00:00.000Z`;
    const endIso = `${date}T21:00:00.000Z`;
    halls = halls.filter((h) => checkHallAvailability({ hallId: h.id, startIso, endIso }).available);
  }

  return NextResponse.json({ halls });
}

export async function POST(req: Request) {
  try {
    const user = await requireUser("owner");
    if (!user.owner_profile) {
      return NextResponse.json({ error: "Owner profile not found" }, { status: 403 });
    }

    const body = await req.json();
    const name = String(body.name || "").trim();
    const hallType = String(body.hall_type || "party_hall");
    const description = String(body.description || "").trim();
    const addressLine = String(body.address_line || "").trim();
    const area = String(body.area || "").trim();
    const city = String(body.city || "").trim();
    const state = String(body.state || "").trim();
    const pinCode = String(body.pin_code || "").trim();
    const latitude = Number(body.latitude || 12.9716);
    const longitude = Number(body.longitude || 77.5946);
    const seatingCapacity = Number(body.seating_capacity || 100);
    const floatingCapacity = Number(body.floating_capacity || seatingCapacity);

    if (!name || !description || !addressLine || !area || !city || !pinCode) {
      return NextResponse.json(
        { error: "Hall name, description, address, area, city, and PIN code are required." },
        { status: 400 }
      );
    }

    const db = getDb();
    const hallId = `hall-${crypto.randomUUID().slice(0, 8)}`;
    const baseSlug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    const slug = `${baseSlug}-${hallId.slice(-4)}`;
    const mapsUrl =
      body.google_maps_url || `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;

    db.exec("BEGIN IMMEDIATE");
    try {
      db.prepare(
        `INSERT INTO halls (
          id, owner_id, slug, name, hall_type, description, address_line, area, city, state, pin_code,
          latitude, longitude, google_maps_url, seating_capacity, floating_capacity, parking_capacity, area_sqft,
          contact_phone, contact_email, privacy_show_phone, cancellation_policy, house_rules,
          approval_status, is_verified, is_featured, popularity_score
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 0, 0, 40)`
      ).run(
        hallId,
        user.owner_profile.id,
        slug,
        name,
        hallType,
        description,
        addressLine,
        area,
        city,
        state || "India",
        pinCode,
        latitude,
        longitude,
        mapsUrl,
        seatingCapacity,
        Math.max(seatingCapacity, floatingCapacity),
        Number(body.parking_capacity || 20),
        body.area_sqft ? Number(body.area_sqft) : null,
        body.contact_phone || user.mobile,
        body.contact_email || user.email,
        body.privacy_show_phone ? 1 : 0,
        body.cancellation_policy ||
          "Free cancellation up to 7 days before the event. 50% advance retained within 7 days.",
        body.house_rules || null
      );

      // Photos / videos
      const photos = Array.isArray(body.photos) && body.photos.length > 0
        ? body.photos
        : [{ url: "/images/venues/venue-ballroom.svg", media_type: "image", caption: name, is_cover: true }];

      const insertPhoto = db.prepare(
        `INSERT INTO hall_photos (id, hall_id, url, media_type, caption, is_cover, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)`
      );
      photos.forEach((p: { url: string; media_type?: string; caption?: string; is_cover?: boolean }, idx: number) => {
        insertPhoto.run(
          `photo-${crypto.randomUUID().slice(0, 8)}`,
          hallId,
          p.url,
          p.media_type === "video" ? "video" : "image",
          p.caption || name,
          idx === 0 || p.is_cover ? 1 : 0,
          idx
        );
      });

      // Facilities
      const facilityIds = Array.isArray(body.facility_ids) ? body.facility_ids : [];
      const insertFac = db.prepare(`INSERT OR IGNORE INTO hall_facilities (hall_id, facility_id) VALUES (?, ?)`);
      for (const fid of facilityIds) {
        insertFac.run(hallId, String(fid));
      }

      // Pricing plans
      const plans = Array.isArray(body.pricing) && body.pricing.length > 0
        ? body.pricing
        : [
            { slot_type: "half_day", label: "Half Day (5 Hours)", duration_hours: 5, base_price: 10000, extra_hour_price: 2000, cleaning_fee: 1500, security_deposit: 5000, tax_percent: 18, advance_percent: 30 },
            { slot_type: "full_day", label: "Full Day (12 Hours)", duration_hours: 12, base_price: 18000, extra_hour_price: 1800, cleaning_fee: 2000, security_deposit: 7000, tax_percent: 18, advance_percent: 30 },
            { slot_type: "one_and_half_day", label: "1.5 Days (36 Hours)", duration_hours: 36, base_price: 25000, extra_hour_price: 1500, cleaning_fee: 2500, security_deposit: 9000, tax_percent: 18, advance_percent: 35 },
            { slot_type: "two_days", label: "Two Full Days (48 Hours)", duration_hours: 48, base_price: 35000, extra_hour_price: 1500, cleaning_fee: 3000, security_deposit: 10000, tax_percent: 18, advance_percent: 35 },
          ];

      const insertPrice = db.prepare(`
        INSERT INTO pricing (
          id, hall_id, slot_type, label, duration_hours, base_price, extra_hour_price,
          cleaning_fee, security_deposit, tax_percent, advance_percent, is_active
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
      `);
      for (const pr of plans) {
        insertPrice.run(
          `price-${crypto.randomUUID().slice(0, 8)}`,
          hallId,
          pr.slot_type,
          pr.label,
          Number(pr.duration_hours),
          Number(pr.base_price),
          Number(pr.extra_hour_price || 0),
          Number(pr.cleaning_fee || 0),
          Number(pr.security_deposit || 0),
          Number(pr.tax_percent ?? 18),
          Number(pr.advance_percent ?? 30)
        );
      }

      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }

    // Notify admins
    const admins = db
      .prepare("SELECT user_id FROM user_roles WHERE role = 'admin'")
      .all() as { user_id: string }[];
    for (const adm of admins) {
      await createNotification({
        userId: adm.user_id,
        type: "hall_pending_approval",
        title: "New Hall Registration Submitted",
        message: `${name} (${city}) was submitted by ${user.name} for approval.`,
        link: "/dashboard/admin",
      });
    }

    logPlatformActivity({
      actorId: user.id,
      action: "hall_created",
      entityType: "hall",
      entityId: hallId,
      details: { name, city },
    });

    return NextResponse.json({ id: hallId, slug, approval_status: "pending" }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create hall" },
      { status: 500 }
    );
  }
}
