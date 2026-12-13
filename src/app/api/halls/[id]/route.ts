import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { AuthError, getCurrentUser, requireUser } from "@/lib/auth";
import { getHallCalendarSlots } from "@/lib/availability";
import { getDb } from "@/lib/db";
import { getHallDetails } from "@/lib/halls";
import { logPlatformActivity } from "@/lib/notifications";

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const viewer = await getCurrentUser();
  const hall = getHallDetails(id, viewer?.id);

  if (!hall) {
    return NextResponse.json({ error: "Hall not found" }, { status: 404 });
  }

  const calendar = getHallCalendarSlots(hall.id);
  return NextResponse.json({ hall, calendar });
}

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser("owner");
    const { id } = await context.params;
    const db = getDb();

    const existing = db
      .prepare(
        `SELECT h.id, h.owner_id, ho.user_id as owner_user_id
         FROM halls h JOIN hall_owners ho ON ho.id = h.owner_id
         WHERE h.id = ? OR h.slug = ?`
      )
      .get(id, id) as { id: string; owner_id: string; owner_user_id: string } | undefined;

    if (!existing) {
      return NextResponse.json({ error: "Hall not found" }, { status: 404 });
    }

    if (existing.owner_user_id !== user.id && !user.roles.includes("admin")) {
      return NextResponse.json({ error: "Not authorized to edit this hall" }, { status: 403 });
    }

    const body = await req.json();

    db.exec("BEGIN IMMEDIATE");
    try {
      const fields: string[] = [];
      const values: (string | number | null)[] = [];
      const editableText = [
        "name",
        "hall_type",
        "description",
        "address_line",
        "area",
        "city",
        "state",
        "pin_code",
        "google_maps_url",
        "contact_phone",
        "contact_email",
        "cancellation_policy",
        "house_rules",
      ];
      for (const col of editableText) {
        if (body[col] !== undefined) {
          fields.push(`${col} = ?`);
          values.push(body[col] === null ? null : String(body[col]));
        }
      }
      const editableNums = [
        "latitude",
        "longitude",
        "seating_capacity",
        "floating_capacity",
        "parking_capacity",
        "area_sqft",
      ];
      for (const col of editableNums) {
        if (body[col] !== undefined) {
          fields.push(`${col} = ?`);
          values.push(body[col] === null ? null : Number(body[col]));
        }
      }
      if (body.privacy_show_phone !== undefined) {
        fields.push("privacy_show_phone = ?");
        values.push(body.privacy_show_phone ? 1 : 0);
      }

      if (fields.length > 0) {
        fields.push("updated_at = datetime('now')");
        db.prepare(`UPDATE halls SET ${fields.join(", ")} WHERE id = ?`).run(...values, existing.id);
      }

      // Optional pricing plans replacement/upsert
      if (Array.isArray(body.pricing)) {
        const upsertPrice = db.prepare(`
          INSERT INTO pricing (
            id, hall_id, slot_type, label, duration_hours, base_price, extra_hour_price,
            cleaning_fee, security_deposit, tax_percent, advance_percent, is_active
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(hall_id, slot_type) DO UPDATE SET
            label = excluded.label,
            duration_hours = excluded.duration_hours,
            base_price = excluded.base_price,
            extra_hour_price = excluded.extra_hour_price,
            cleaning_fee = excluded.cleaning_fee,
            security_deposit = excluded.security_deposit,
            tax_percent = excluded.tax_percent,
            advance_percent = excluded.advance_percent,
            is_active = excluded.is_active
        `);
        for (const pr of body.pricing) {
          upsertPrice.run(
            `price-${crypto.randomUUID().slice(0, 8)}`,
            existing.id,
            pr.slot_type,
            pr.label,
            Number(pr.duration_hours),
            Number(pr.base_price),
            Number(pr.extra_hour_price || 0),
            Number(pr.cleaning_fee || 0),
            Number(pr.security_deposit || 0),
            Number(pr.tax_percent ?? 18),
            Number(pr.advance_percent ?? 30),
            pr.is_active === false ? 0 : 1
          );
        }
      }

      // Optional photos update
      if (Array.isArray(body.photos)) {
        db.prepare("DELETE FROM hall_photos WHERE hall_id = ?").run(existing.id);
        const insertPhoto = db.prepare(
          `INSERT INTO hall_photos (id, hall_id, url, media_type, caption, is_cover, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)`
        );
        body.photos.forEach(
          (p: { url: string; media_type?: string; caption?: string; is_cover?: boolean }, idx: number) => {
            insertPhoto.run(
              `photo-${crypto.randomUUID().slice(0, 8)}`,
              existing.id,
              p.url,
              p.media_type === "video" ? "video" : "image",
              p.caption || null,
              p.is_cover || idx === 0 ? 1 : 0,
              idx
            );
          }
        );
      }

      // Optional facilities update
      if (Array.isArray(body.facility_ids)) {
        db.prepare("DELETE FROM hall_facilities WHERE hall_id = ?").run(existing.id);
        const insFac = db.prepare("INSERT OR IGNORE INTO hall_facilities (hall_id, facility_id) VALUES (?, ?)");
        for (const fid of body.facility_ids) {
          insFac.run(existing.id, String(fid));
        }
      }

      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }

    logPlatformActivity({
      actorId: user.id,
      action: "hall_updated",
      entityType: "hall",
      entityId: existing.id,
    });

    const updated = getHallDetails(existing.id, user.id);
    return NextResponse.json({ hall: updated });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Update failed" },
      { status: 500 }
    );
  }
}
