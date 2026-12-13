import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getUserById, setSessionCookie } from "@/lib/auth";
import { getDb, hashPassword } from "@/lib/db";
import { createNotification, logPlatformActivity } from "@/lib/notifications";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const name = String(body.name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const mobile = String(body.mobile || "").trim();
    const password = String(body.password || "");
    const role = body.role === "owner" ? "owner" : "customer";
    const businessName = String(body.businessName || "").trim() || `${name} Venues`;

    if (!name || !email || !mobile || password.length < 6) {
      return NextResponse.json(
        { error: "Name, email, mobile number, and password (min 6 chars) are required." },
        { status: 400 }
      );
    }

    const db = getDb();
    const existing = db.prepare("SELECT id FROM users WHERE LOWER(email) = ?").get(email) as
      | { id: string }
      | undefined;

    if (existing) {
      return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
    }

    const userId = `usr-${crypto.randomUUID().slice(0, 8)}`;
    const roleId = `role-${crypto.randomUUID().slice(0, 8)}`;

    db.exec("BEGIN IMMEDIATE");
    try {
      db.prepare(
        `INSERT INTO users (id, name, email, mobile, password_hash, status) VALUES (?, ?, ?, ?, ?, 'active')`
      ).run(userId, name, email, mobile, hashPassword(password));

      db.prepare(`INSERT INTO user_roles (id, user_id, role) VALUES (?, ?, ?)`).run(
        roleId,
        userId,
        role
      );

      if (role === "owner") {
        const ownerId = `own-${crypto.randomUUID().slice(0, 8)}`;
        db.prepare(
          `INSERT INTO hall_owners (id, user_id, business_name, gst_number, contact_privacy, is_verified)
           VALUES (?, ?, ?, ?, 'after_booking', 0)`
        ).run(ownerId, userId, businessName, body.gstNumber ? String(body.gstNumber).trim() : null);
      }

      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }

    await setSessionCookie(userId);
    await createNotification({
      userId,
      type: "welcome",
      title: `Welcome to UtsavSpace, ${name}!`,
      message:
        role === "owner"
          ? "Your Hall Owner account is ready. Add your first venue and configure pricing slots."
          : "Explore verified party halls, check real-time availability, and book seamlessly.",
      link: role === "owner" ? "/dashboard/owner" : "/halls",
    });

    logPlatformActivity({
      actorId: userId,
      action: "user_registered",
      entityType: "user",
      entityId: userId,
      details: { role, email },
    });

    const user = getUserById(userId);
    return NextResponse.json({ user }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Registration failed" },
      { status: 500 }
    );
  }
}
