import { getDb } from "./db";

export interface OverlapCheckResult {
  available: boolean;
  reason?: string;
  conflictingBookingCodes: string[];
  pendingRequestCount: number;
  conflictingBlocks: { id: string; block_type: string; reason: string | null; start_datetime: string; end_datetime: string }[];
}

/**
 * Checks real-time availability of a hall for [startIso, endIso).
 * Prevents double bookings against confirmed bookings and owner availability blocks.
 */
export function checkHallAvailability(params: {
  hallId: string;
  startIso: string;
  endIso: string;
  excludeBookingId?: string;
}): OverlapCheckResult {
  const { hallId, startIso, endIso, excludeBookingId } = params;
  const db = getDb();

  const startMs = new Date(startIso).getTime();
  const endMs = new Date(endIso).getTime();

  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
    return {
      available: false,
      reason: "End date & time must be after start date & time.",
      conflictingBookingCodes: [],
      pendingRequestCount: 0,
      conflictingBlocks: [],
    };
  }

  // Normalize to ISO strings for lexical/chronological SQLite comparison
  const normStart = new Date(startMs).toISOString();
  const normEnd = new Date(endMs).toISOString();

  // 1. Check owner-blocked dates (maintenance / personal / offline booking)
  const blocks = db
    .prepare(
      `SELECT id, block_type, reason, start_datetime, end_datetime
       FROM availability
       WHERE hall_id = ?
         AND start_datetime < ?
         AND end_datetime > ?`
    )
    .all(hallId, normEnd, normStart) as {
    id: string;
    block_type: string;
    reason: string | null;
    start_datetime: string;
    end_datetime: string;
  }[];

  if (blocks.length > 0) {
    return {
      available: false,
      reason: `Unavailable: Hall is blocked for ${blocks[0].block_type.replace("_", " ")}${blocks[0].reason ? ` (${blocks[0].reason})` : ""}.`,
      conflictingBookingCodes: [],
      pendingRequestCount: 0,
      conflictingBlocks: blocks,
    };
  }

  // 2. Check confirmed bookings
  const confirmedRows = db
    .prepare(
      `SELECT booking_code FROM bookings
       WHERE hall_id = ?
         AND status = 'confirmed'
         AND (? IS NULL OR id != ?)
         AND start_datetime < ?
         AND end_datetime > ?`
    )
    .all(hallId, excludeBookingId ?? null, excludeBookingId ?? null, normEnd, normStart) as {
    booking_code: string;
  }[];

  // 3. Count overlapping pending requests (informational warning)
  const pendingRow = db
    .prepare(
      `SELECT COUNT(*) as cnt FROM bookings
       WHERE hall_id = ?
         AND status = 'pending'
         AND (? IS NULL OR id != ?)
         AND start_datetime < ?
         AND end_datetime > ?`
    )
    .get(hallId, excludeBookingId ?? null, excludeBookingId ?? null, normEnd, normStart) as {
    cnt: number;
  };

  if (confirmedRows.length > 0) {
    return {
      available: false,
      reason: `Unavailable: Overlaps with confirmed booking (${confirmedRows.map((r) => r.booking_code).join(", ")}).`,
      conflictingBookingCodes: confirmedRows.map((r) => r.booking_code),
      pendingRequestCount: pendingRow.cnt,
      conflictingBlocks: [],
    };
  }

  return {
    available: true,
    conflictingBookingCodes: [],
    pendingRequestCount: pendingRow.cnt,
    conflictingBlocks: [],
  };
}

export interface CalendarSlotItem {
  id: string;
  kind: "confirmed_booking" | "pending_booking" | "blocked";
  title: string;
  start_datetime: string;
  end_datetime: string;
  status: string;
}

export function getHallCalendarSlots(hallId: string): CalendarSlotItem[] {
  const db = getDb();

  const bookings = db
    .prepare(
      `SELECT id, booking_code, event_type, start_datetime, end_datetime, status
       FROM bookings
       WHERE hall_id = ? AND status IN ('confirmed', 'pending')
       ORDER BY start_datetime ASC`
    )
    .all(hallId) as {
    id: string;
    booking_code: string;
    event_type: string;
    start_datetime: string;
    end_datetime: string;
    status: string;
  }[];

  const blocks = db
    .prepare(
      `SELECT id, block_type, reason, start_datetime, end_datetime
       FROM availability
       WHERE hall_id = ?
       ORDER BY start_datetime ASC`
    )
    .all(hallId) as {
    id: string;
    block_type: string;
    reason: string | null;
    start_datetime: string;
    end_datetime: string;
  }[];

  const items: CalendarSlotItem[] = [
    ...bookings.map((b) => ({
      id: b.id,
      kind: (b.status === "confirmed" ? "confirmed_booking" : "pending_booking") as
        | "confirmed_booking"
        | "pending_booking",
      title: b.status === "confirmed" ? `Booked (${b.booking_code})` : `Pending Request`,
      start_datetime: b.start_datetime,
      end_datetime: b.end_datetime,
      status: b.status,
    })),
    ...blocks.map((bl) => ({
      id: bl.id,
      kind: "blocked" as const,
      title: bl.reason ? `Blocked: ${bl.reason}` : `Blocked (${bl.block_type.replace("_", " ")})`,
      start_datetime: bl.start_datetime,
      end_datetime: bl.end_datetime,
      status: bl.block_type,
    })),
  ];

  return items;
}
