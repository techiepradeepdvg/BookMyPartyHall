import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { AuthError, requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { queryHalls } from "@/lib/halls";
import { createNotification, logPlatformActivity } from "@/lib/notifications";

export async function GET() {
  try {
    await requireUser("admin");
    const db = getDb();

    const users = db
      .prepare(
        `SELECT u.id, u.name, u.email, u.mobile, u.status, u.created_at,
                GROUP_CONCAT(ur.role) as roles_csv
         FROM users u
         LEFT JOIN user_roles ur ON ur.user_id = u.id
         GROUP BY u.id
         ORDER BY u.created_at DESC`
      )
      .all();

    const halls = queryHalls({ includeAllStatuses: true, sortBy: "newest" });

    const bookings = db
      .prepare(
        `SELECT b.*, h.name as hall_name, h.city as hall_city, u.name as customer_name, u.email as customer_email
         FROM bookings b
         JOIN halls h ON h.id = b.hall_id
         JOIN users u ON u.id = b.customer_id
         ORDER BY b.created_at DESC`
      )
      .all();

    const reviews = db
      .prepare(
        `SELECT r.*, h.name as hall_name, u.name as customer_name
         FROM reviews r
         JOIN halls h ON h.id = r.hall_id
         JOIN users u ON u.id = r.customer_id
         ORDER BY r.is_reported DESC, r.created_at DESC`
      )
      .all();

    const categories = db.prepare("SELECT * FROM categories ORDER BY sort_order ASC").all();
    const locations = db.prepare("SELECT * FROM locations ORDER BY sort_order ASC").all();
    const logs = db
      .prepare(
        `SELECT l.*, u.name as actor_name
         FROM platform_activity_logs l
         LEFT JOIN users u ON u.id = l.actor_id
         ORDER BY l.created_at DESC LIMIT 50`
      )
      .all();

    const revenueStats = db
      .prepare(
        `SELECT
           COUNT(*) as total_bookings,
           SUM(CASE WHEN status IN ('confirmed', 'completed') THEN total_amount ELSE 0 END) as gmv,
           SUM(CASE WHEN status = 'confirmed' THEN 1 ELSE 0 END) as confirmed_count,
           SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending_count,
           SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed_count,
           SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) as cancelled_count
         FROM bookings`
      )
      .get();

    return NextResponse.json({
      users,
      halls,
      bookings,
      reviews,
      categories,
      locations,
      logs,
      revenueStats,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to fetch admin data" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const admin = await requireUser("admin");
    const body = await req.json();
    const action = String(body.action || "");
    const db = getDb();

    if (action === "hall_status") {
      const hallId = String(body.hall_id || "");
      const status = String(body.approval_status || "");
      if (!["approved", "rejected", "suspended", "pending"].includes(status)) {
        return NextResponse.json({ error: "Invalid hall approval status" }, { status: 400 });
      }
      const hall = db
        .prepare(
          `SELECT h.id, h.name, ho.user_id as owner_user_id
           FROM halls h JOIN hall_owners ho ON ho.id = h.owner_id WHERE h.id = ?`
        )
        .get(hallId) as { id: string; name: string; owner_user_id: string } | undefined;

      if (!hall) {
        return NextResponse.json({ error: "Hall not found" }, { status: 404 });
      }

      db.prepare(
        `UPDATE halls SET approval_status = ?, is_verified = ?, is_featured = ?, rejection_reason = ?, updated_at = datetime('now') WHERE id = ?`
      ).run(
        status,
        body.is_verified !== undefined ? (body.is_verified ? 1 : 0) : status === "approved" ? 1 : 0,
        body.is_featured ? 1 : 0,
        body.rejection_reason ? String(body.rejection_reason) : null,
        hallId
      );

      await createNotification({
        userId: hall.owner_user_id,
        type: "hall_approval",
        title: `Venue ${status.toUpperCase()}: ${hall.name}`,
        message:
          status === "approved"
            ? `${hall.name} is now live and visible to customers on UtsavSpace!`
            : `${hall.name} status changed to ${status}.`,
        link: "/dashboard/owner",
      });

      logPlatformActivity({
        actorId: admin.id,
        action: `hall_${status}`,
        entityType: "hall",
        entityId: hallId,
      });

      return NextResponse.json({ ok: true });
    }

    if (action === "user_status") {
      const userId = String(body.user_id || "");
      const status = body.status === "suspended" ? "suspended" : "active";
      if (userId === admin.id) {
        return NextResponse.json({ error: "Cannot suspend your own admin account." }, { status: 400 });
      }
      db.prepare("UPDATE users SET status = ?, updated_at = datetime('now') WHERE id = ?").run(
        status,
        userId
      );
      logPlatformActivity({
        actorId: admin.id,
        action: `user_${status}`,
        entityType: "user",
        entityId: userId,
      });
      return NextResponse.json({ ok: true });
    }

    if (action === "review_moderation") {
      const reviewId = String(body.review_id || "");
      const modStatus = ["published", "flagged", "removed"].includes(body.moderation_status)
        ? body.moderation_status
        : "published";
      db.prepare(
        `UPDATE reviews SET moderation_status = ?, is_reported = ?, updated_at = datetime('now') WHERE id = ?`
      ).run(modStatus, modStatus === "published" ? 0 : 1, reviewId);
      logPlatformActivity({
        actorId: admin.id,
        action: `review_${modStatus}`,
        entityType: "review",
        entityId: reviewId,
      });
      return NextResponse.json({ ok: true });
    }

    if (action === "add_category") {
      const name = String(body.name || "").trim();
      const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "_");
      if (!name) return NextResponse.json({ error: "Category name required" }, { status: 400 });
      db.prepare(
        `INSERT INTO categories (id, slug, name, description, icon, is_active, sort_order)
         VALUES (?, ?, ?, ?, 'sparkles', 1, 99)`
      ).run(`cat-${crypto.randomUUID().slice(0, 6)}`, slug, name, body.description || "");
      return NextResponse.json({ ok: true });
    }

    if (action === "add_location") {
      const city = String(body.city || "").trim();
      const state = String(body.state || "").trim();
      const areas = String(body.areas || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      if (!city || !state) return NextResponse.json({ error: "City and state required" }, { status: 400 });
      db.prepare(
        `INSERT INTO locations (id, city, state, popular_areas_json, is_active, sort_order)
         VALUES (?, ?, ?, ?, 1, 99)`
      ).run(`loc-${crypto.randomUUID().slice(0, 6)}`, city, state, JSON.stringify(areas));
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Unknown admin action" }, { status: 400 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Admin action failed" }, { status: 500 });
  }
}
