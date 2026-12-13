import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  CalendarCheck,
  MapPin,
  ShieldCheck,
  Sparkles,
  Star,
  TrendingUp,
} from "lucide-react";
import { HallCard } from "@/components/HallCard";
import { HomeSearchBar } from "@/components/HomeSearchBar";
import { getDb } from "@/lib/db";
import { queryHalls } from "@/lib/halls";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const popularHalls = queryHalls({ sortBy: "popularity" }).slice(0, 3);
  const topRatedHalls = queryHalls({ sortBy: "rating" }).slice(0, 3);
  const recentHalls = queryHalls({ sortBy: "newest" }).slice(0, 3);

  const db = getDb();
  const categories = db
    .prepare("SELECT * FROM categories WHERE is_active = 1 ORDER BY sort_order ASC")
    .all() as { id: string; slug: string; name: string; description: string }[];
  const locations = db
    .prepare("SELECT * FROM locations WHERE is_active = 1 ORDER BY sort_order ASC")
    .all() as { id: string; city: string; state: string; popular_areas_json: string }[];

  return (
    <div>
      {/* Hero Banner */}
      <section className="relative overflow-hidden bg-gradient-to-br from-zinc-950 via-rose-950 to-zinc-900 py-16 text-white sm:py-24">
        <div className="pointer-events-none absolute -top-24 right-0 h-96 w-96 rounded-full bg-rose-600/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-0 h-80 w-80 rounded-full bg-amber-500/15 blur-3xl" />

        <div className="relative mx-auto max-w-7xl px-4 sm:px-6">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold text-amber-300 backdrop-blur-sm">
              <Sparkles className="h-3.5 w-3.5" />
              BookMyShow-Simple Venue Discovery • Zero Middleman Fees
            </span>
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-5xl leading-tight">
              Book verified <span className="text-amber-400">Party Halls</span>, Convention Centres &amp; Marriage Venues
            </h1>
            <p className="mt-4 text-sm text-zinc-200 sm:text-base max-w-2xl">
              Compare capacities, inspect real-time slot availability for Half-Day, Full-Day, 1.5-Day, or Custom hours, and reserve directly with hall owners.
            </p>
          </div>

          <HomeSearchBar />

          <div className="mt-8 flex flex-wrap items-center gap-6 text-xs text-zinc-300">
            <span className="inline-flex items-center gap-1.5">
              <CalendarCheck className="h-4 w-4 text-emerald-400" />
              Real-Time Overlap &amp; Double-Booking Protection
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-amber-400" />
              Admin-Verified Venues &amp; Transparent Pricing
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-rose-400" />
              Interactive OpenStreetMap Discovery
            </span>
          </div>
        </div>
      </section>

      {/* Browse by Hall Category */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="flex items-end justify-between">
          <div>
            <h2 className="text-xl font-bold text-zinc-900 sm:text-2xl">Browse by Venue Category</h2>
            <p className="text-sm text-zinc-500">Pick the perfect backdrop for every celebration</p>
          </div>
          <Link href="/halls" className="text-xs font-semibold text-rose-600 hover:underline flex items-center gap-1">
            View all <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {categories.map((cat) => (
            <Link
              key={cat.id}
              href={`/halls?hallType=${cat.slug}`}
              className="group rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm transition hover:border-rose-300 hover:bg-rose-50/40"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-100 text-rose-700 group-hover:bg-rose-600 group-hover:text-white transition">
                <Building2 className="h-5 w-5" />
              </div>
              <h3 className="mt-3 text-sm font-bold text-zinc-900">{cat.name}</h3>
              <p className="mt-1 text-[11px] text-zinc-500 line-clamp-2">{cat.description}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* Browse by City */}
      <section className="border-y border-zinc-200 bg-white py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <h2 className="text-xl font-bold text-zinc-900 sm:text-2xl">Explore Popular Cities</h2>
          <p className="text-sm text-zinc-500">Instant venue availability across major hubs</p>
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {locations.map((loc) => {
              const areas = JSON.parse(loc.popular_areas_json || "[]") as string[];
              return (
                <Link
                  key={loc.id}
                  href={`/halls?city=${encodeURIComponent(loc.city)}`}
                  className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4 transition hover:border-rose-400 hover:bg-white hover:shadow-sm"
                >
                  <div className="flex items-center gap-1.5 font-bold text-zinc-900">
                    <MapPin className="h-4 w-4 text-rose-600" />
                    {loc.city}
                  </div>
                  <p className="mt-1 text-[11px] text-zinc-500">{loc.state}</p>
                  <p className="mt-2 text-[11px] text-zinc-600 line-clamp-1">{areas.slice(0, 3).join(", ")}</p>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Popular Venues */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="flex items-end justify-between">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-rose-600" />
            <div>
              <h2 className="text-xl font-bold text-zinc-900 sm:text-2xl">Popular Venues</h2>
              <p className="text-sm text-zinc-500">Most booked party and convention halls this season</p>
            </div>
          </div>
          <Link href="/halls?sortBy=popularity" className="text-xs font-semibold text-rose-600 hover:underline flex items-center gap-1">
            See all <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {popularHalls.map((h) => (
            <HallCard key={h.id} hall={h} />
          ))}
        </div>
      </section>

      {/* Top-Rated Venues */}
      <section className="mx-auto max-w-7xl px-4 pb-12 sm:px-6">
        <div className="flex items-end justify-between">
          <div className="flex items-center gap-2">
            <Star className="h-5 w-5 fill-amber-500 text-amber-500" />
            <div>
              <h2 className="text-xl font-bold text-zinc-900 sm:text-2xl">Top-Rated Venues</h2>
              <p className="text-sm text-zinc-500">Highest rated by verified event hosts</p>
            </div>
          </div>
          <Link href="/halls?sortBy=rating" className="text-xs font-semibold text-rose-600 hover:underline flex items-center gap-1">
            See all <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {topRatedHalls.map((h) => (
            <HallCard key={h.id} hall={h} />
          ))}
        </div>
      </section>

      {/* Recently Added Halls */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
        <div className="flex items-end justify-between">
          <div>
            <h2 className="text-xl font-bold text-zinc-900 sm:text-2xl">Recently Added Halls</h2>
            <p className="text-sm text-zinc-500">Freshly verified party halls and lawns</p>
          </div>
          <Link href="/halls?sortBy=newest" className="text-xs font-semibold text-rose-600 hover:underline flex items-center gap-1">
            Explore newest <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {recentHalls.map((h) => (
            <HallCard key={h.id} hall={h} />
          ))}
        </div>
      </section>

      {/* Owner Partner CTA */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
        <div className="flex flex-col items-start justify-between gap-6 rounded-3xl bg-gradient-to-r from-rose-600 to-amber-600 p-8 text-white shadow-lg sm:flex-row sm:items-center sm:p-10">
          <div className="max-w-xl">
            <h2 className="text-2xl font-extrabold sm:text-3xl">Own a Party Hall, Mandapam, or Convention Venue?</h2>
            <p className="mt-2 text-sm text-rose-50">
              Manage flexible Half-Day, Full-Day, and Multi-Day slot pricing, block personal dates on your calendar, and receive direct booking requests with zero listing fee.
            </p>
          </div>
          <Link
            href="/auth?mode=register&role=owner"
            className="shrink-0 rounded-xl bg-white px-6 py-3.5 text-sm font-bold text-rose-700 shadow hover:bg-zinc-100"
          >
            Register as Hall Owner →
          </Link>
        </div>
      </section>
    </div>
  );
}
