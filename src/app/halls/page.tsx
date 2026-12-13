"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Filter,
  Grid,
  LocateFixed,
  Map as MapIcon,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { HallCard } from "@/components/HallCard";
import { OsmMap } from "@/components/OsmMap";
import { formatINR } from "@/lib/pricing";
import type { Facility, HallSummary } from "@/lib/types";

function HallsSearchContent() {
  const searchParams = useSearchParams();

  const [q, setQ] = useState(searchParams.get("q") || "");
  const [city, setCity] = useState(searchParams.get("city") || "all");
  const [hallType, setHallType] = useState(searchParams.get("hallType") || "all");
  const [minCapacity, setMinCapacity] = useState(searchParams.get("minCapacity") || "");
  const [maxPrice, setMaxPrice] = useState(searchParams.get("maxPrice") || "");
  const [date, setDate] = useState(searchParams.get("date") || "");
  const [selectedFacilities, setSelectedFacilities] = useState<string[]>([]);
  const [sortBy, setSortBy] = useState(searchParams.get("sortBy") || "popularity");
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [viewMode, setViewMode] = useState<"grid" | "map">("grid");
  const [showFilters, setShowFilters] = useState(false);

  const [halls, setHalls] = useState<(HallSummary & { distance_km?: number })[]>([]);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [cities, setCities] = useState<string[]>([]);
  const [categories, setCategories] = useState<{ slug: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    fetch("/api/meta")
      .then((r) => r.json())
      .then((d) => {
        setFacilities(d.facilities || []);
        setCities((d.locations || []).map((l: { city: string }) => l.city));
        setCategories(d.categories || []);
      });
  }, []);

  const fetchHalls = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (city && city !== "all") params.set("city", city);
    if (hallType && hallType !== "all") params.set("hallType", hallType);
    if (minCapacity) params.set("minCapacity", minCapacity);
    if (maxPrice) params.set("maxPrice", maxPrice);
    if (date) params.set("date", date);
    if (selectedFacilities.length > 0) params.set("facilities", selectedFacilities.join(","));
    if (sortBy) params.set("sortBy", sortBy);
    if (coords) {
      params.set("lat", String(coords.lat));
      params.set("lng", String(coords.lng));
    }

    try {
      const res = await fetch(`/api/halls?${params.toString()}`, { cache: "no-store" });
      const data = await res.json();
      setHalls(data.halls || []);
    } finally {
      setLoading(false);
    }
  }, [q, city, hallType, minCapacity, maxPrice, date, selectedFacilities, sortBy, coords]);

  useEffect(() => {
    fetchHalls();
  }, [fetchHalls]);

  const handleNearMe = () => {
    if (!navigator.geolocation) {
      alert("Geolocation is not supported by your browser.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setSortBy("distance");
        setCity("all");
        setLocating(false);
      },
      () => {
        alert("Unable to read your location. You can still search by city, area, or PIN code.");
        setLocating(false);
      },
      { timeout: 8000 }
    );
  };

  const toggleFacility = (slug: string) => {
    setSelectedFacilities((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug]
    );
  };

  const resetFilters = () => {
    setQ("");
    setCity("all");
    setHallType("all");
    setMinCapacity("");
    setMaxPrice("");
    setDate("");
    setSelectedFacilities([]);
    setCoords(null);
    setSortBy("popularity");
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      {/* Top Search & Quick Controls */}
      <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="flex flex-1 items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5">
            <Search className="h-4 w-4 text-rose-600" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search by hall name, city, area, or PIN code..."
              className="w-full bg-transparent text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleNearMe}
              disabled={locating}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition ${
                coords
                  ? "border-emerald-600 bg-emerald-50 text-emerald-700"
                  : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
              }`}
            >
              <LocateFixed className="h-4 w-4" />
              {locating ? "Locating..." : coords ? "Near Me Active" : "Near Me"}
            </button>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-xs font-semibold text-zinc-800 focus:outline-none"
              aria-label="Sort venues"
            >
              <option value="popularity">Sort: Most Popular</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="rating">Top Customer Rating</option>
              <option value="newest">Recently Added</option>
              {coords && <option value="distance">Nearest First</option>}
            </select>

            <div className="flex rounded-xl border border-zinc-200 bg-zinc-50 p-1">
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  viewMode === "grid" ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-500"
                }`}
              >
                <Grid className="h-3.5 w-3.5" /> List
              </button>
              <button
                type="button"
                onClick={() => setViewMode("map")}
                className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  viewMode === "map" ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-500"
                }`}
              >
                <MapIcon className="h-3.5 w-3.5" /> Map
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-xs font-semibold text-zinc-800 lg:hidden"
            >
              <SlidersHorizontal className="h-4 w-4" /> Filters
            </button>
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Sidebar Filters */}
        <aside className={`lg:col-span-3 ${showFilters ? "block" : "hidden lg:block"}`}>
          <div className="sticky top-20 space-y-5 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
              <span className="flex items-center gap-1.5 text-sm font-bold text-zinc-900">
                <Filter className="h-4 w-4 text-rose-600" /> Filters
              </span>
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-semibold text-rose-600 hover:underline"
              >
                Reset all
              </button>
            </div>

            <div>
              <label className="text-xs font-semibold text-zinc-700">City</label>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-900"
              >
                <option value="all">All Cities</option>
                {cities.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-zinc-700">Hall Category</label>
              <select
                value={hallType}
                onChange={(e) => setHallType(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-900"
              >
                <option value="all">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat.slug} value={cat.slug}>{cat.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-zinc-700">Available on Date</label>
              <input
                type="date"
                value={date}
                min={new Date().toISOString().split("T")[0]}
                onChange={(e) => setDate(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-900"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-xs font-semibold text-zinc-700">Min Guests</label>
                <input
                  type="number"
                  min="0"
                  placeholder="e.g. 200"
                  value={minCapacity}
                  onChange={(e) => setMinCapacity(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-900"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-zinc-700">Max Price (₹)</label>
                <input
                  type="number"
                  min="0"
                  placeholder="e.g. 40000"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-900"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-zinc-700">Facilities &amp; Amenities</label>
              <div className="mt-2 max-h-56 space-y-1.5 overflow-y-auto pr-1">
                {facilities.map((fac) => (
                  <label key={fac.id} className="flex items-center gap-2 text-xs text-zinc-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedFacilities.includes(fac.slug)}
                      onChange={() => toggleFacility(fac.slug)}
                      className="rounded border-zinc-300 text-rose-600 focus:ring-rose-500"
                    />
                    {fac.name}
                  </label>
                ))}
              </div>
            </div>
          </div>
        </aside>

        {/* Results Area */}
        <div className="lg:col-span-9">
          <div className="mb-4 flex items-center justify-between">
            <p className="text-sm font-semibold text-zinc-700">
              {loading ? "Searching venues..." : `${halls.length} verified venue${halls.length === 1 ? "" : "s"} found`}
            </p>
            {date && (
              <span className="rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-medium text-emerald-700">
                Showing halls free on {date}
              </span>
            )}
          </div>

          {viewMode === "map" ? (
            <div className="space-y-4">
              <OsmMap
                height="520px"
                markers={halls.map((h) => ({
                  id: h.id,
                  name: h.name,
                  area: h.area,
                  city: h.city,
                  latitude: h.latitude,
                  longitude: h.longitude,
                  priceLabel: `From ${formatINR(h.min_price)}`,
                  slug: h.slug,
                }))}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                {halls.map((h) => (
                  <HallCard key={h.id} hall={h} />
                ))}
              </div>
            </div>
          ) : loading ? (
            <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className="h-80 animate-pulse rounded-2xl border border-zinc-200 bg-white p-4" />
              ))}
            </div>
          ) : halls.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-12 text-center">
              <p className="text-base font-bold text-zinc-900">No party halls matched your filters</p>
              <p className="mt-1 text-xs text-zinc-500">
                Try clearing a few facility checkboxes or increasing your budget range.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
              >
                Show All Venues
              </button>
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {halls.map((h) => (
                <HallCard key={h.id} hall={h} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function HallsPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-12 text-sm text-zinc-500">Loading venues...</div>}>
      <HallsSearchContent />
    </Suspense>
  );
}
