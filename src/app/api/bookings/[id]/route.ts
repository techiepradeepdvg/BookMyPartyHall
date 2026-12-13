import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { AuthError, requireUser } from "@/lib/auth";
import { checkHallAvailability } from "@/lib/availability";
import { getDb } from "@/lib/db";
import { createNotification, logPlatformActivity } from "@/lib/notifications";

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const body = await req.json();
    const action = String(body.action || "");

    const db = getDb();
    const booking = db
      .prepare(
        `SELECT b.*, h.name as hall_name, ho.user_id as owner_user_id
         FROM bookings b
         JOIN halls h ON h.id = b.hall_id
         JOIN hall_owners ho ON ho.id = h.owner_id
         WHERE b.id = ?`
      )
      .get(id) as
      | {
          id: string;
          booking_code: string;
          hall_id: string;
          hall_name: string;
          customer_id: string;
          owner_user_id: string;
          start_datetime: string;
          end_datetime: string;
          status: string;
          total_amount: number;
        }
      | undefined;

    if (!booking) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    const isOwner = booking.owner_user_id === user.id;
    const isCustomer = booking.customer_id === user.id;
    const isAdmin = user.roles.includes("admin");

    if (action === "confirm") {
      if (!isOwner && !isAdmin) {
        return NextResponse.json({ error: "Only the hall owner or admin can confirm bookings." }, { status: 403 });
      }
      if (booking.status !== "pending") {
        return NextResponse.json({ error: `Cannot confirm a ${booking.status} booking.` }, { status: 400 });
      }

      let conflictingPending: { id: string; customer_id: string; booking_code: string }[] = [];

      db.exec("BEGIN IMMEDIATE");
      try {
        const avail = checkHallAvailability({
          hallId: booking.hall_id,
          startIso: booking.start_datetime,
          endIso: booking.end_datetime,
          excludeBookingId: booking.id,
        });

        if (!avail.available) {
          db.exec("ROLLBACK");
          return NextResponse.json(
            { error: avail.reason || "Cannot confirm: slot overlaps with another confirmed booking or block." },
            { status: 409 }
          );
        }

        db.prepare(
          `UPDATE bookings SET status = 'confirmed', owner_notes = ?, updated_at = datetime('now') WHERE id = ?`
        ).run(body.owner_notes ? String(body.owner_notes) : "Confirmed by venue manager", booking.id);

        // Auto-decline competing pending requests that overlap the newly confirmed window
        conflictingPending = db
          .prepare(
            `SELECT id, customer_id, booking_code FROM bookings
             WHERE hall_id = ? AND id != ? AND status = 'pending'
               AND start_datetime < ? AND end_datetime > ?`
          )
          .all(booking.hall_id, booking.id, booking.end_datetime, booking.start_datetime) as {
          id: string;
          customer_id: string;
          booking_code: string;
        }[];

        for (const conflict of conflictingPending) {
          db.prepare(
            `UPDATE bookings SET status = 'rejected', owner_notes = 'Slot confirmed for an earlier request.', updated_at = datetime('now') WHERE id = ?`
          ).run(conflict.id);
        }

        db.exec("COMMIT");
      } catch (err) {
        db.exec("ROLLBACK");
        throw err;
      }

      await createNotification({
        userId: booking.customer_id,
        type: "booking_confirmed",
        title: `Booking Confirmed (${booking.booking_code})`,
        message: `Great news! Your booking for ${booking.hall_name} has been confirmed.`,
        link: "/dashboard/customer",
      });

      for (const conflict of conflictingPending) {
        await createNotification({
          userId: conflict.customer_id,
          type: "booking_rejected",
          title: `Booking Unavailable (${conflict.booking_code})`,
          message: `Sorry, ${booking.hall_name} was just confirmed for another booking in the same time slot.`,
          link: "/halls",
        });
      }

      logPlatformActivity({
        actorId: user.id,
        action: "booking_confirmed",
        entityType: "booking",
        entityId: booking.id,
      });

      return NextResponse.json({ status: "confirmed" });
    }

    if (action === "reject") {
      if (!isOwner && !isAdmin) {
        return NextResponse.json({ error: "Only the hall owner or admin can reject bookings." }, { status: 403 });
      }
      if (booking.status !== "pending") {
        return NextResponse.json({ error: `Cannot reject a ${booking.status} booking.` }, { status: 400 });
      }
      db.prepare(
        `UPDATE bookings SET status = 'rejected', owner_notes = ?, updated_at = datetime('now') WHERE id = ?`
      ).run(body.owner_notes ? String(body.owner_notes) : "Request declined by owner", booking.id);

      await createNotification({
        userId: booking.customer_id,
        type: "booking_rejected",
        title: `Booking Request Declined (${booking.booking_code})`,
        message: `${booking.hall_name} could not accommodate your request.${body.owner_notes ? ` Note: ${body.owner_notes}` : ""}`,
        link: "/dashboard/customer",
      });

      return NextResponse.json({ status: "rejected" });
    }

    if (action === "cancel") {
      if (!isCustomer && !isOwner && !isAdmin) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      if (!["pending", "confirmed"].includes(booking.status)) {
        return NextResponse.json({ error: `Cannot cancel a ${booking.status} booking.` }, { status: 400 });
      }
      const reason = body.cancellation_reason ? String(body.cancellation_reason).trim() : "Cancelled by user";
      db.prepare(
        `UPDATE bookings SET status = 'cancelled', cancellation_reason = ?, cancelled_by = ?, updated_at = datetime('now') WHERE id = ?`
      ).run(reason, user.id, booking.id);

      const targetNotify = isCustomer ? booking.owner_user_id : booking.customer_id;
      await createNotification({
        userId: targetNotify,
        type: "booking_cancelled",
        title: `Booking Cancelled (${booking.booking_code})`,
        message: `Booking for ${booking.hall_name} was cancelled. Reason: ${reason}`,
        link: isCustomer ? "/dashboard/owner" : "/dashboard/customer",
      });

      return NextResponse.json({ status: "cancelled" });
    }

    if (action === "complete") {
      if (!isOwner && !isAdmin) {
        return NextResponse.json({ error: "Only owner or admin can mark bookings completed." }, { status: 403 });
      }
      if (booking.status !== "confirmed") {
        return NextResponse.json({ error: "Only confirmed bookings can be marked completed." }, { status: 400 });
      }
      db.prepare(`UPDATE bookings SET status = 'completed', updated_at = datetime('now') WHERE id = ?`).run(
        booking.id
      );

      await createNotification({
        userId: booking.customer_id,
        type: "booking_completed",
        title: `Event Completed — Rate ${booking.hall_name}`,
        message: `Thank you for celebrating with ${booking.hall_name}! You can now submit your star rating & review.`,
        link: "/dashboard/customer",
      });

      return NextResponse.json({ status: "completed" });
    }

    if (action === "record_payment") {
      if (!isOwner && !isAdmin) {
        return NextResponse.json({ error: "Only owner or admin can record payment status." }, { status: 403 });
      }
      const paymentType = ["advance", "balance", "deposit", "refund", "full"].includes(body.payment_type)
        ? body.payment_type
        : "advance";
      const paymentMethod = ["upi_manual", "bank_transfer", "cash", "online_gateway", "offline_pending"].includes(
        body.payment_method
      )
        ? body.payment_method
        : "upi_manual";
      const amount = Number(body.amount || 0);
      if (amount <= 0) {
        return NextResponse.json({ error: "Payment amount must be greater than 0." }, { status: 400 });
      }
      const payId = `pay-${crypto.randomUUID().slice(0, 8)}`;
      db.prepare(
        `INSERT INTO payments (id, booking_id, payment_type, amount, payment_method, payment_status, transaction_ref, paid_at, notes)
         VALUES (?, ?, ?, ?, ?, 'paid', ?, datetime('now'), ?)`
      ).run(
        payId,
        booking.id,
        paymentType,
        amount,
        paymentMethod,
        body.transaction_ref ? String(body.transaction_ref).trim() : null,
        body.notes ? String(body.notes).trim() : null
      );

      await createNotification({
        userId: booking.customer_id,
        type: "payment_recorded",
        title: `Payment Recorded (${booking.booking_code})`,
        message: `₹${amount.toLocaleString("en-IN")} (${paymentType}) recorded for ${booking.hall_name}.`,
        link: "/dashboard/customer",
      });

      return NextResponse.json({ ok: true, paymentId: payId });
    }

    return NextResponse.json({ error: "Invalid booking action" }, { status: 400 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update booking" },
      { status: 500 }
    );
  }
}
