import { getDb } from "./db";
import type {
  Facility,
  HallPhoto,
  HallSummary,
  PricingPlan,
  ReviewRecord,
} from "./types";

export interface HallSearchFilters {
  q?: string;
  city?: string;
  hallType?: string;
  minCapacity?: number;
  maxPrice?: number;
  facilitySlugs?: string[];
  sortBy?: "popularity" | "price_asc" | "price_desc" | "rating" | "newest" | "distance";
  lat?: number;
  lng?: number;
  includeAllStatuses?: boolean;
  ownerId?: string;
  featuredOnly?: boolean;
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function maskPhone(phone: string | null): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\s+/g, "");
  if (digits.length < 6) return "••••••";
  return `${digits.slice(0, 5)} •••• ${digits.slice(-2)}`;
}

export function queryHalls(filters: HallSearchFilters = {}): (HallSummary & { distance_km?: number })[] {
  const db = getDb();

  const where: string[] = [];
  const params: (string | number)[] = [];

  if (!filters.includeAllStatuses) {
    where.push("h.approval_status = 'approved'");
  }
  if (filters.ownerId) {
    where.push("h.owner_id = ?");
    params.push(filters.ownerId);
  }
  if (filters.featuredOnly) {
    where.push("h.is_featured = 1");
  }
  if (filters.city && filters.city !== "all") {
    const normalizedCity = filters.city.trim().toLowerCase() === "davangere" ? "Davanagere" : filters.city.trim();
    where.push("LOWER(h.city) = LOWER(?)");
    params.push(normalizedCity);
  }
  if (filters.hallType && filters.hallType !== "all") {
    where.push("h.hall_type = ?");
    params.push(filters.hallType);
  }
  if (filters.minCapacity && filters.minCapacity > 0) {
    where.push("h.floating_capacity >= ?");
    params.push(filters.minCapacity);
  }
  if (filters.q && filters.q.trim().length > 0) {
    const rawQ = filters.q.trim().toLowerCase();
    const normalizedQ = rawQ.replace(/davangere/g, "davanagere");
    const term = `%${normalizedQ}%`;
    where.push(
      "(LOWER(h.name) LIKE ? OR LOWER(h.city) LIKE ? OR LOWER(h.area) LIKE ? OR LOWER(h.address_line) LIKE ? OR h.pin_code LIKE ?)"
    );
    params.push(term, term, term, term, term);
  }

  const whereClause = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";

  const rows = db
    .prepare(
      `SELECT h.*, ho.business_name as owner_business_name, ho.contact_privacy as owner_privacy
       FROM halls h
       JOIN hall_owners ho ON ho.id = h.owner_id
       ${whereClause}
       ORDER BY h.is_featured DESC, h.popularity_score DESC, h.created_at DESC`
    )
    .all(...params) as (Omit<
    HallSummary,
    "privacy_show_phone" | "is_verified" | "is_featured" | "cover_photo" | "min_price" | "avg_rating" | "review_count" | "facilities" | "pricing"
  > & {
    privacy_show_phone: number;
    is_verified: number;
    is_featured: number;
  })[];

  const hydrated: (HallSummary & { distance_km?: number })[] = [];

  for (const h of rows) {
    const photos = db
      .prepare("SELECT * FROM hall_photos WHERE hall_id = ? ORDER BY is_cover DESC, sort_order ASC")
      .all(h.id) as (Omit<HallPhoto, "is_cover"> & { is_cover: number })[];

    const facilities = (
      db
        .prepare(
          `SELECT f.* FROM facilities f
           JOIN hall_facilities hf ON hf.facility_id = f.id
           WHERE hf.hall_id = ?
           ORDER BY f.name ASC`
        )
        .all(h.id) as unknown as Facility[]
    ).map((f) => ({ ...f }));

    if (filters.facilitySlugs && filters.facilitySlugs.length > 0) {
      const slugs = new Set(facilities.map((f) => f.slug));
      const hasAll = filters.facilitySlugs.every((s) => slugs.has(s));
      if (!hasAll) continue;
    }

    const pricingRows = db
      .prepare("SELECT * FROM pricing WHERE hall_id = ? AND is_active = 1 ORDER BY base_price ASC")
      .all(h.id) as (Omit<PricingPlan, "is_active"> & { is_active: number })[];
    const pricing: PricingPlan[] = pricingRows.map((p) => ({ ...p, is_active: Boolean(p.is_active) }));

    const minPrice = pricing.length > 0 ? Math.min(...pricing.map((p) => Number(p.base_price))) : 0;
    if (filters.maxPrice && filters.maxPrice > 0 && minPrice > filters.maxPrice) {
      continue;
    }

    const ratingStats = db
      .prepare(
        `SELECT COALESCE(AVG(rating), 0) as avg_rating, COUNT(*) as review_count
         FROM reviews
         WHERE hall_id = ? AND moderation_status = 'published'`
      )
      .get(h.id) as { avg_rating: number; review_count: number };

    const distanceKm =
      filters.lat !== undefined && filters.lng !== undefined
        ? Math.round(haversineKm(filters.lat, filters.lng, h.latitude, h.longitude) * 10) / 10
        : undefined;

    // Respect owner privacy controls on public listing summary
    const showRawPhone = Boolean(h.privacy_show_phone) || h.owner_privacy === "public";

    hydrated.push({
      ...h,
      privacy_show_phone: Boolean(h.privacy_show_phone),
      is_verified: Boolean(h.is_verified),
      is_featured: Boolean(h.is_featured),
      contact_phone: showRawPhone ? h.contact_phone : maskPhone(h.contact_phone),
      cover_photo: photos[0]?.url || "/images/venues/venue-ballroom.svg",
      min_price: minPrice,
      avg_rating: Math.round(Number(ratingStats.avg_rating) * 10) / 10,
      review_count: Number(ratingStats.review_count),
      facilities,
      pricing,
      distance_km: distanceKm,
    });
  }

  switch (filters.sortBy) {
    case "price_asc":
      hydrated.sort((a, b) => a.min_price - b.min_price);
      break;
    case "price_desc":
      hydrated.sort((a, b) => b.min_price - a.min_price);
      break;
    case "rating":
      hydrated.sort((a, b) => b.avg_rating - a.avg_rating || b.review_count - a.review_count);
      break;
    case "newest":
      hydrated.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      break;
    case "distance":
      if (filters.lat !== undefined && filters.lng !== undefined) {
        hydrated.sort((a, b) => (a.distance_km ?? 99999) - (b.distance_km ?? 99999));
      }
      break;
    default:
      hydrated.sort((a, b) => b.popularity_score - a.popularity_score);
  }

  return hydrated;
}

export function getHallDetails(slugOrId: string, viewerUserId?: string | null) {
  const db = getDb();
  const h = db
    .prepare(
      `SELECT h.*, ho.business_name as owner_business_name, ho.bio as owner_bio,
              ho.contact_privacy as owner_privacy, ho.user_id as owner_user_id,
              u.name as owner_name
       FROM halls h
       JOIN hall_owners ho ON ho.id = h.owner_id
       JOIN users u ON u.id = ho.user_id
       WHERE h.slug = ? OR h.id = ?`
    )
    .get(slugOrId, slugOrId) as
    | (Omit<
        HallSummary,
        "privacy_show_phone" | "is_verified" | "is_featured" | "cover_photo" | "min_price" | "avg_rating" | "review_count" | "facilities" | "pricing"
      > & {
        privacy_show_phone: number;
        is_verified: number;
        is_featured: number;
        owner_bio: string | null;
        owner_user_id: string;
        owner_name: string;
      })
    | undefined;

  if (!h) return null;

  const photos = (
    db
      .prepare("SELECT * FROM hall_photos WHERE hall_id = ? ORDER BY is_cover DESC, sort_order ASC")
      .all(h.id) as (Omit<HallPhoto, "is_cover"> & { is_cover: number })[]
  ).map((p) => ({ ...p, is_cover: Boolean(p.is_cover) }));

  const facilities = (
    db
      .prepare(
        `SELECT f.* FROM facilities f
         JOIN hall_facilities hf ON hf.facility_id = f.id
         WHERE hf.hall_id = ?
         ORDER BY f.name ASC`
      )
      .all(h.id) as unknown as Facility[]
  ).map((f) => ({ ...f }));

  const pricing = (
    db
      .prepare("SELECT * FROM pricing WHERE hall_id = ? ORDER BY base_price ASC")
      .all(h.id) as (Omit<PricingPlan, "is_active"> & { is_active: number })[]
  ).map((p) => ({ ...p, is_active: Boolean(p.is_active) }));

  const rawReviews = db
    .prepare(
      `SELECT r.*, u.name as customer_name
       FROM reviews r
       JOIN users u ON u.id = r.customer_id
       WHERE r.hall_id = ? AND r.moderation_status = 'published'
       ORDER BY r.created_at DESC`
    )
    .all(h.id) as (Omit<ReviewRecord, "photos" | "is_reported"> & {
    photos_json: string;
    is_reported: number;
  })[];

  const reviews: ReviewRecord[] = rawReviews.map((r) => ({
    ...r,
    photos: JSON.parse(r.photos_json || "[]"),
    is_reported: Boolean(r.is_reported),
  }));

  const avgRating =
    reviews.length > 0
      ? Math.round((reviews.reduce((acc, r) => acc + r.rating, 0) / reviews.length) * 10) / 10
      : 0;

  // Check if viewer has a confirmed/completed booking to unlock owner contact privacy
  let viewerHasConfirmedBooking = false;
  if (viewerUserId) {
    const confirmedCheck = db
      .prepare(
        `SELECT COUNT(*) as cnt FROM bookings
         WHERE hall_id = ? AND customer_id = ? AND status IN ('confirmed', 'completed')`
      )
      .get(h.id, viewerUserId) as { cnt: number };
    viewerHasConfirmedBooking = confirmedCheck.cnt > 0 || viewerUserId === h.owner_user_id;
  }

  const canSeePhone =
    Boolean(h.privacy_show_phone) ||
    h.owner_privacy === "public" ||
    (h.owner_privacy === "after_booking" && viewerHasConfirmedBooking);

  return {
    ...h,
    privacy_show_phone: Boolean(h.privacy_show_phone),
    is_verified: Boolean(h.is_verified),
    is_featured: Boolean(h.is_featured),
    contact_phone: canSeePhone ? h.contact_phone : maskPhone(h.contact_phone),
    contact_unlocked: canSeePhone,
    cover_photo: photos[0]?.url || "/images/venues/venue-ballroom.svg",
    min_price: pricing.filter((p) => p.is_active).length > 0
      ? Math.min(...pricing.filter((p) => p.is_active).map((p) => Number(p.base_price)))
      : 0,
    avg_rating: avgRating,
    review_count: reviews.length,
    photos,
    facilities,
    pricing,
    reviews,
  };
}
