import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET() {
  const db = getDb();
  const categories = db
    .prepare("SELECT * FROM categories WHERE is_active = 1 ORDER BY sort_order ASC")
    .all();
  const locationsRaw = db
    .prepare("SELECT * FROM locations WHERE is_active = 1 ORDER BY sort_order ASC")
    .all() as { id: string; city: string; state: string; popular_areas_json: string; sort_order: number }[];
  const locations = locationsRaw.map((l) => ({
    id: l.id,
    city: l.city,
    state: l.state,
    popular_areas: JSON.parse(l.popular_areas_json || "[]") as string[],
  }));
  const facilities = db.prepare("SELECT * FROM facilities ORDER BY name ASC").all();

  return NextResponse.json({ categories, locations, facilities });
}
