import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { AuthError, requireUser } from "@/lib/auth";
import { checkHallAvailability } from "@/lib/availability";
import { getDb } from "@/lib/db";
import { createNotification, logPlatformActivity } from "@/lib/notifications";
import { calculatePriceBreakdown } from "@/lib/pricing";
import type { BookingRecord, PricingPlan, SlotType } from "@/lib/types";

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const { searchParams } = new URL(req.url);
    const scope = searchParams.get("scope") || "customer";
    const db = getDb();

    let rows: BookingRecord[] = [];

    if (scope === "admin" && user.roles.includes("admin")) {
      rows = db
        .prepare(
          `SELECT b.*, h.name as hall_name, h.slug as hall_slug, h.city as hall_city, h.area as hall_area,
                  u.name as customer_name, u.email as customer_email, u.mobile as customer_mobile,
                  (SELECT url FROM hall_photos WHERE hall_id = h.id ORDER BY is_cover DESC, sort_order ASC LIMIT 1) as hall_cover
           FROM bookings b
           JOIN halls h ON h.id = b.hall_id
           JOIN users u ON u.id = b.customer_id
           ORDER BY b.created_at DESC`
        )
        .all() as unknown as BookingRecord[];
    } else if (scope === "owner" && (user.roles.includes("owner") || user.roles.includes("admin"))) {
      rows = db
        .prepare(
          `SELECT b.*, h.name as hall_name, h.slug as hall_slug, h.city as hall_city, h.area as hall_area,
                  u.name as customer_name, u.email as customer_email, u.mobile as customer_mobile,
                  (SELECT url FROM hall_photos WHERE hall_id = h.id ORDER BY is_cover DESC, sort_order ASC LIMIT 1) as hall_cover
           FROM bookings b
           JOIN halls h ON h.id = b.hall_id
           JOIN hall_owners ho ON ho.id = h.owner_id
           JOIN users u ON u.id = b.customer_id
           WHERE ho.user_id = ?
           ORDER BY b.created_at DESC`
        )
        .all(user.id) as unknown as BookingRecord[];
    } else {
      rows = db
        .prepare(
          `SELECT b.*, h.name as hall_name, h.slug as hall_slug, h.city as hall_city, h.area as hall_area,
                  u.name as customer_name, u.email as customer_email, u.mobile as customer_mobile,
                  (SELECT url FROM hall_photos WHERE hall_id = h.id ORDER BY is_cover DESC, sort_order ASC LIMIT 1) as hall_cover
           FROM bookings b
           JOIN halls h ON h.id = b.hall_id
           JOIN users u ON u.id = b.customer_id
           WHERE b.customer_id = ?
           ORDER BY b.created_at DESC`
        )
        .all(user.id) as unknown as BookingRecord[];
    }

    const paymentStmt = db.prepare("SELECT * FROM payments WHERE booking_id = ? ORDER BY created_at DESC");
    const bookings = rows.map((b) => ({
      ...b,
      payments: paymentStmt.all(b.id),
    }));

    return NextResponse.json({ bookings });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load bookings" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json();

    const hallId = String(body.hall_id || "").trim();
    const slotType = (body.slot_type || "half_day") as SlotType;
    const startDatetime = String(body.start_datetime || "");
    const endDatetime = String(body.end_datetime || "");
    const guestCount = Number(body.guest_count || 50);
    const eventType = String(body.event_type || "Party / Celebration").trim();
    const specialRequests = body.special_requests ? String(body.special_requests).trim() : null;

    if (!hallId || !startDatetime || !endDatetime) {
      return NextResponse.json({ error: "Hall, start date/time, and end date/time are required." }, { status: 400 });
    }

    const startMs = new Date(startDatetime).getTime();
    const endMs = new Date(endDatetime).getTime();
    if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
      return NextResponse.json({ error: "Invalid start and end date/time range." }, { status: 400 });
    }

    const normStart = new Date(startMs).toISOString();
    const normEnd = new Date(endMs).toISOString();

    const db = getDb();
    const hall = db
      .prepare(
        `SELECT h.*, ho.user_id as owner_user_id
         FROM halls h JOIN hall_owners ho ON ho.id = h.owner_id
         WHERE h.id = ? OR h.slug = ?`
      )
      .get(hallId, hallId) as
      | {
          id: string;
          name: string;
          floating_capacity: number;
          approval_status: string;
          owner_user_id: string;
        }
      | undefined;

    if (!hall || hall.approval_status !== "approved") {
      return NextResponse.json({ error: "Venue is not available for booking." }, { status: 404 });
    }

    if (guestCount < 1 || guestCount > hall.floating_capacity) {
      return NextResponse.json(
        { error: `Guest count must be between 1 and ${hall.floating_capacity} (max floating capacity).` },
        { status: 400 }
      );
    }

    const pricingPlans = (
      db.prepare("SELECT * FROM pricing WHERE hall_id = ?").all(hall.id) as (Omit<PricingPlan, "is_active"> & {
        is_active: number;
      })[]
    ).map((p) => ({ ...p, is_active: Boolean(p.is_active) }));

    const matchedPlan = pricingPlans.find((p) => p.slot_type === slotType && p.is_active);
    const breakdown = calculatePriceBreakdown({
      plans: pricingPlans,
      slotType,
      startDatetime: normStart,
      endDatetime: normEnd,
    });

    const bookingId = `bkg-${crypto.randomUUID().slice(0, 8)}`;
    const bookingCode = `UV-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

    // Atomic transaction to prevent race-condition double bookings
    db.exec("BEGIN IMMEDIATE");
    try {
      const avail = checkHallAvailability({
        hallId: hall.id,
        startIso: normStart,
        endIso: normEnd,
      });

      if (!avail.available) {
        db.exec("ROLLBACK");
        return NextResponse.json({ error: avail.reason || "Selected slot is not available." }, { status: 409 });
      }

      db.prepare(
        `INSERT INTO bookings (
          id, booking_code, hall_id, customer_id, pricing_id, slot_type,
          start_datetime, end_datetime, duration_hours, guest_count, event_type, special_requests,
          base_amount, additional_charges, security_deposit, tax_amount, total_amount,
          advance_amount, balance_amount, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`
      ).run(
        bookingId,
        bookingCode,
        hall.id,
        user.id,
        matchedPlan?.id ?? null,
        slotType,
        normStart,
        normEnd,
        breakdown.durationHours,
        guestCount,
        eventType,
        specialRequests,
        breakdown.baseAmount,
        breakdown.additionalCharges,
        breakdown.securityDeposit,
        breakdown.taxAmount,
        breakdown.totalAmount,
        breakdown.advanceAmount,
        breakdown.balanceAmount
      );

      db.prepare(
        `INSERT INTO payments (id, booking_id, payment_type, amount, payment_method, payment_status, notes)
         VALUES (?, ?, 'advance', ?, 'offline_pending', 'pending', 'Pending owner approval & advance settlement')`
      ).run(`pay-${crypto.randomUUID().slice(0, 8)}`, bookingId, breakdown.advanceAmount);

      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }

    await createNotification({
      userId: hall.owner_user_id,
      type: "new_booking_request",
      title: `New Booking Request (${bookingCode})`,
      message: `${user.name} requested ${hall.name} for ${guestCount} guests (${breakdown.label}).`,
      link: "/dashboard/owner",
    });

    await createNotification({
      userId: user.id,
      type: "booking_requested",
      title: `Booking Request Sent (${bookingCode})`,
      message: `Your request for ${hall.name} has been sent to the hall owner for confirmation.`,
      link: "/dashboard/customer",
    });

    logPlatformActivity({
      actorId: user.id,
      action: "booking_created",
      entityType: "booking",
      entityId: bookingId,
      details: { bookingCode, hallId: hall.id, totalAmount: breakdown.totalAmount },
    });

    return NextResponse.json(
      {
        id: bookingId,
        booking_code: bookingCode,
        status: "pending",
        breakdown,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Booking creation failed" },
      { status: 500 }
    );
  }
}
