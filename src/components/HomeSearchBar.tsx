"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Calendar, Clock, MapPin, Search } from "lucide-react";

export function HomeSearchBar() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [date, setDate] = useState("");
  const [slotType, setSlotType] = useState("full_day");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (date) params.set("date", date);
    if (slotType) params.set("slotType", slotType);
    router.push(`/halls?${params.toString()}`);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-8 grid gap-3 rounded-2xl border border-white/15 bg-white p-3 shadow-2xl sm:grid-cols-12"
    >
      <div className="flex items-center gap-2.5 rounded-xl bg-zinc-50 px-3.5 py-2.5 sm:col-span-5">
        <MapPin className="h-4 w-4 shrink-0 text-rose-600" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="City, area, venue name or PIN code (e.g. Indiranagar, 560038)"
          className="w-full bg-transparent text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none"
        />
      </div>

      <div className="flex items-center gap-2.5 rounded-xl bg-zinc-50 px-3.5 py-2.5 sm:col-span-3">
        <Calendar className="h-4 w-4 shrink-0 text-rose-600" />
        <input
          type="date"
          value={date}
          min={new Date().toISOString().split("T")[0]}
          onChange={(e) => setDate(e.target.value)}
          aria-label="Event Date"
          className="w-full bg-transparent text-sm text-zinc-900 focus:outline-none"
        />
      </div>

      <div className="flex items-center gap-2.5 rounded-xl bg-zinc-50 px-3.5 py-2.5 sm:col-span-2">
        <Clock className="h-4 w-4 shrink-0 text-rose-600" />
        <select
          value={slotType}
          onChange={(e) => setSlotType(e.target.value)}
          aria-label="Booking Duration"
          className="w-full bg-transparent text-sm text-zinc-900 focus:outline-none"
        >
          <option value="half_day">Half Day</option>
          <option value="full_day">Full Day</option>
          <option value="one_and_half_day">1.5 Days</option>
          <option value="two_days">2 Full Days</option>
          <option value="custom">Custom</option>
        </select>
      </div>

      <button
        type="submit"
        className="flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-5 py-3 text-sm font-bold text-white shadow-md transition hover:bg-rose-700 sm:col-span-2"
      >
        <Search className="h-4 w-4" />
        Find Halls
      </button>
    </form>
  );
}
