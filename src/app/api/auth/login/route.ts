import { NextResponse } from "next/server";
import { getUserById, setSessionCookie } from "@/lib/auth";
import { getDb, verifyPassword } from "@/lib/db";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (!email || !password) {
      return NextResponse.json({ error: "Email and password are required." }, { status: 400 });
    }

    const db = getDb();
    const row = db
      .prepare("SELECT id, password_hash, status FROM users WHERE LOWER(email) = ?")
      .get(email) as { id: string; password_hash: string; status: string } | undefined;

    if (!row || !verifyPassword(password, row.password_hash)) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    if (row.status === "suspended") {
      return NextResponse.json(
        { error: "Your account has been suspended by an administrator. Contact support." },
        { status: 403 }
      );
    }

    await setSessionCookie(row.id);
    const user = getUserById(row.id);
    return NextResponse.json({ user });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Login failed" },
      { status: 500 }
    );
  }
}
