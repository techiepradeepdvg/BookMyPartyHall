import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET() {
  const db = getDb();
  const halls = db.prepare("SELECT COUNT(*) as cnt FROM halls").get() as { cnt: number };
  return NextResponse.json({ status: "ok", mode: "local-sqlite", halls: halls.cnt });
}
