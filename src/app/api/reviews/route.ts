import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { AuthError, requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { createNotification } from "@/lib/notifications";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const hallId = searchParams.get("hallId");
  const mine = searchParams.get("mine") === "true";
  const ownerScope = searchParams.get("owner") === "true";
  const db = getDb();

  if (mine) {
    const user = await requireUser();
    const rows = db
      .prepare(
        `SELECT r.*, h.name as hall_name, h.slug as hall_slug
         FROM reviews r JOIN halls h ON h.id = r.hall_id
         WHERE r.customer_id = ?
         ORDER BY r.created_at DESC`
      )
      .all(user.id) as { photos_json: string; is_reported: number; [key: string]: unknown }[];

    // Also include completed bookings that do NOT have a review yet
    const eligibleBookings = db
      .prepare(
        `SELECT b.id, b.booking_code, b.hall_id, b.start_datetime, h.name as hall_name, h.slug as hall_slug
         FROM bookings b
         JOIN halls h ON h.id = b.hall_id
         LEFT JOIN reviews r ON r.booking_id = b.id
         WHERE b.customer_id = ? AND b.status = 'completed' AND r.id IS NULL`
      )
      .all(user.id);

    return NextResponse.json({
      reviews: rows.map((r) => ({ ...r, photos: JSON.parse(r.photos_json || "[]"), is_reported: Boolean(r.is_reported) })),
      eligibleBookings,
    });
  }

  if (ownerScope) {
    const user = await requireUser("owner");
    const rows = db
      .prepare(
        `SELECT r.*, h.name as hall_name, h.slug as hall_slug, u.name as customer_name
         FROM reviews r
         JOIN halls h ON h.id = r.hall_id
         JOIN hall_owners ho ON ho.id = h.owner_id
         JOIN users u ON u.id = r.customer_id
         WHERE ho.user_id = ?
         ORDER BY r.created_at DESC`
      )
      .all(user.id) as { photos_json: string; is_reported: number; [key: string]: unknown }[];

    return NextResponse.json({
      reviews: rows.map((r) => ({ ...r, photos: JSON.parse(r.photos_json || "[]"), is_reported: Boolean(r.is_reported) })),
    });
  }

  const rows = db
    .prepare(
      `SELECT r.*, u.name as customer_name, h.name as hall_name
       FROM reviews r
       JOIN users u ON u.id = r.customer_id
       JOIN halls h ON h.id = r.hall_id
       WHERE (? IS NULL OR r.hall_id = ?) AND r.moderation_status = 'published'
       ORDER BY r.created_at DESC`
    )
    .all(hallId, hallId) as { photos_json: string; is_reported: number; [key: string]: unknown }[];

  return NextResponse.json({
    reviews: rows.map((r) => ({ ...r, photos: JSON.parse(r.photos_json || "[]"), is_reported: Boolean(r.is_reported) })),
  });
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const bookingId = String(body.booking_id || "").trim();
    const rating = Number(body.rating);
    const title = body.title ? String(body.title).trim() : null;
    const comment = String(body.comment || "").trim();
    const photos = Array.isArray(body.photos) ? body.photos : [];

    if (!bookingId || !comment || rating < 1 || rating > 5) {
      return NextResponse.json(
        { error: "Completed booking ID, rating (1-5), and written feedback are required." },
        { status: 400 }
      );
    }

    const db = getDb();
    const booking = db
      .prepare(
        `SELECT b.*, h.name as hall_name, ho.user_id as owner_user_id
         FROM bookings b
         JOIN halls h ON h.id = b.hall_id
         JOIN hall_owners ho ON ho.id = h.owner_id
         WHERE b.id = ? AND b.customer_id = ?`
      )
      .get(bookingId, user.id) as
      | { id: string; hall_id: string; hall_name: string; owner_user_id: string; status: string }
      | undefined;

    if (!booking) {
      return NextResponse.json({ error: "Booking not found for your account." }, { status: 404 });
    }
    if (booking.status !== "completed") {
      return NextResponse.json(
        { error: "Only customers with completed bookings can submit reviews." },
        { status: 403 }
      );
    }

    const existing = db.prepare("SELECT id FROM reviews WHERE booking_id = ?").get(bookingId);
    if (existing) {
      return NextResponse.json({ error: "You have already reviewed this booking." }, { status: 409 });
    }

    const reviewId = `rev-${crypto.randomUUID().slice(0, 8)}`;
    db.prepare(
      `INSERT INTO reviews (id, hall_id, booking_id, customer_id, rating, title, comment, photos_json, moderation_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'published')`
    ).run(reviewId, booking.hall_id, booking.id, user.id, Math.round(rating), title, comment, JSON.stringify(photos));

    await createNotification({
      userId: booking.owner_user_id,
      type: "new_review",
      title: `New ${Math.round(rating)}★ Review on ${booking.hall_name}`,
      message: `${user.name} left a review: "${comment.slice(0, 80)}"`,
      link: "/dashboard/owner",
    });

    return NextResponse.json({ id: reviewId }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to submit review" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const reviewId = String(body.review_id || "").trim();
    const action = String(body.action || "");

    const db = getDb();
    const review = db
      .prepare(
        `SELECT r.*, h.owner_id, ho.user_id as owner_user_id
         FROM reviews r
         JOIN halls h ON h.id = r.hall_id
         JOIN hall_owners ho ON ho.id = h.owner_id
         WHERE r.id = ?`
      )
      .get(reviewId) as { id: string; owner_user_id: string } | undefined;

    if (!review) {
      return NextResponse.json({ error: "Review not found" }, { status: 404 });
    }

    if (action === "reply") {
      if (review.owner_user_id !== user.id && !user.roles.includes("admin")) {
        return NextResponse.json({ error: "Only the hall owner can reply." }, { status: 403 });
      }
      const reply = String(body.owner_reply || "").trim();
      if (!reply) {
        return NextResponse.json({ error: "Reply cannot be empty." }, { status: 400 });
      }
      db.prepare(
        `UPDATE reviews SET owner_reply = ?, owner_replied_at = datetime('now'), updated_at = datetime('now') WHERE id = ?`
      ).run(reply, reviewId);
      return NextResponse.json({ ok: true });
    }

    if (action === "report") {
      const reason = String(body.report_reason || "Inappropriate or fake review").trim();
      db.prepare(
        `UPDATE reviews SET is_reported = 1, report_reason = ?, reported_by = ?, moderation_status = 'flagged', updated_at = datetime('now') WHERE id = ?`
      ).run(reason, user.id, reviewId);
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Invalid review action" }, { status: 400 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to update review" }, { status: 500 });
  }
}
