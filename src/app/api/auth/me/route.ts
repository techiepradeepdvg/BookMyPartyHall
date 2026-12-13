import { NextResponse } from "next/server";
import { AuthError, getCurrentUser, getUserById, requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function GET() {
  const user = await getCurrentUser();
  return NextResponse.json({ user });
}

export async function PATCH(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const db = getDb();

    const name = body.name ? String(body.name).trim() : user.name;
    const mobile = body.mobile ? String(body.mobile).trim() : user.mobile;

    db.prepare(
      `UPDATE users SET name = ?, mobile = ?, updated_at = datetime('now') WHERE id = ?`
    ).run(name, mobile, user.id);

    if (user.owner_profile && (body.business_name || body.bio !== undefined || body.contact_privacy || body.gst_number !== undefined)) {
      db.prepare(
        `UPDATE hall_owners
         SET business_name = ?, gst_number = ?, bio = ?, contact_privacy = ?, updated_at = datetime('now')
         WHERE user_id = ?`
      ).run(
        body.business_name ? String(body.business_name).trim() : user.owner_profile.business_name,
        body.gst_number !== undefined ? (body.gst_number ? String(body.gst_number).trim() : null) : user.owner_profile.gst_number,
        body.bio !== undefined ? (body.bio ? String(body.bio).trim() : null) : user.owner_profile.bio,
        ["public", "masked", "after_booking"].includes(body.contact_privacy)
          ? body.contact_privacy
          : user.owner_profile.contact_privacy,
        user.id
      );
    }

    return NextResponse.json({ user: getUserById(user.id) });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to update profile" }, { status: 500 });
  }
}
