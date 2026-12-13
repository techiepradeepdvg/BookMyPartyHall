import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { AuthError, requireUser } from "@/lib/auth";
import { checkHallAvailability, getHallCalendarSlots } from "@/lib/availability";
import { getDb } from "@/lib/db";
import { calculatePriceBreakdown } from "@/lib/pricing";
import type { PricingPlan, SlotType } from "@/lib/types";

export async function GET(req: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const { searchParams } = new URL(req.url);
  const start = searchParams.get("start");
  const end = searchParams.get("end");
  const slotType = (searchParams.get("slotType") || "half_day") as SlotType;

  const db = getDb();
  const hall = db.prepare("SELECT id FROM halls WHERE id = ? OR slug = ?").get(id, id) as
    | { id: string }
    | undefined;
  if (!hall) {
    return NextResponse.json({ error: "Hall not found" }, { status: 404 });
  }

  const calendar = getHallCalendarSlots(hall.id);

  if (!start || !end) {
    return NextResponse.json({ calendar });
  }

  const availability = checkHallAvailability({
    hallId: hall.id,
    startIso: start,
    endIso: end,
  });

  const pricingPlans = (
    db.prepare("SELECT * FROM pricing WHERE hall_id = ?").all(hall.id) as (Omit<PricingPlan, "is_active"> & {
      is_active: number;
    })[]
  ).map((p) => ({ ...p, is_active: Boolean(p.is_active) }));

  const priceBreakdown = calculatePriceBreakdown({
    plans: pricingPlans,
    slotType,
    startDatetime: start,
    endDatetime: end,
  });

  return NextResponse.json({
    availability,
    priceBreakdown,
    calendar,
  });
}

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser("owner");
    const { id } = await context.params;
    const db = getDb();

    const hall = db
      .prepare(
        `SELECT h.id, ho.user_id as owner_user_id
         FROM halls h JOIN hall_owners ho ON ho.id = h.owner_id
         WHERE h.id = ? OR h.slug = ?`
      )
      .get(id, id) as { id: string; owner_user_id: string } | undefined;

    if (!hall) {
      return NextResponse.json({ error: "Hall not found" }, { status: 404 });
    }
    if (hall.owner_user_id !== user.id && !user.roles.includes("admin")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await req.json();
    const startIso = new Date(body.start_datetime).toISOString();
    const endIso = new Date(body.end_datetime).toISOString();
    const blockType = ["maintenance", "personal", "offline_booking"].includes(body.block_type)
      ? body.block_type
      : "maintenance";
    const reason = body.reason ? String(body.reason).trim() : null;

    if (new Date(endIso).getTime() <= new Date(startIso).getTime()) {
      return NextResponse.json({ error: "End time must be after start time." }, { status: 400 });
    }

    // Check if blocking conflicts with an already-confirmed booking
    const confirmedOverlap = db
      .prepare(
        `SELECT booking_code FROM bookings
         WHERE hall_id = ? AND status = 'confirmed'
           AND start_datetime < ? AND end_datetime > ?`
      )
      .get(hall.id, endIso, startIso) as { booking_code: string } | undefined;

    if (confirmedOverlap) {
      return NextResponse.json(
        { error: `Cannot block dates: Confirmed booking ${confirmedOverlap.booking_code} overlaps this window.` },
        { status: 409 }
      );
    }

    const blockId = `blk-${crypto.randomUUID().slice(0, 8)}`;
    db.prepare(
      `INSERT INTO availability (id, hall_id, start_datetime, end_datetime, block_type, reason, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(blockId, hall.id, startIso, endIso, blockType, reason, user.id);

    return NextResponse.json({ id: blockId, calendar: getHallCalendarSlots(hall.id) }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to block availability" }, { status: 500 });
  }
}

export async function DELETE(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser("owner");
    const { id } = await context.params;
    const { searchParams } = new URL(req.url);
    const blockId = searchParams.get("blockId");

    if (!blockId) {
      return NextResponse.json({ error: "blockId is required" }, { status: 400 });
    }

    const db = getDb();
    const hall = db
      .prepare(
        `SELECT h.id, ho.user_id as owner_user_id
         FROM halls h JOIN hall_owners ho ON ho.id = h.owner_id
         WHERE h.id = ? OR h.slug = ?`
      )
      .get(id, id) as { id: string; owner_user_id: string } | undefined;

    if (!hall) {
      return NextResponse.json({ error: "Hall not found" }, { status: 404 });
    }
    if (hall.owner_user_id !== user.id && !user.roles.includes("admin")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    db.prepare("DELETE FROM availability WHERE id = ? AND hall_id = ?").run(blockId, hall.id);
    return NextResponse.json({ ok: true, calendar: getHallCalendarSlots(hall.id) });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to remove block" }, { status: 500 });
  }
}
