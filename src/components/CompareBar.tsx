"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Scale, X } from "lucide-react";
import { formatINR, HALL_TYPE_LABELS } from "@/lib/pricing";
import { useCompare } from "./CompareContext";

export function CompareBar() {
  const { items, removeCompare, clearCompare } = useCompare();
  const [open, setOpen] = useState(false);

  if (items.length === 0) return null;

  return (
    <>
      <div className="fixed bottom-4 left-1/2 z-40 flex -translate-x-1/2 items-center gap-3 rounded-2xl border border-zinc-800 bg-zinc-900 px-4 py-2.5 text-white shadow-2xl">
        <Scale className="h-4 w-4 text-amber-400" />
        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold">{items.length} selected</span>
          <div className="hidden sm:flex items-center gap-1.5">
            {items.map((h) => (
              <span key={h.id} className="inline-flex items-center gap-1 rounded-full bg-zinc-800 px-2.5 py-1">
                <span className="max-w-[110px] truncate">{h.name}</span>
                <button type="button" onClick={() => removeCompare(h.id)} className="text-zinc-400 hover:text-white">
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
        >
          Compare Now
        </button>
        <button type="button" onClick={clearCompare} className="text-xs text-zinc-400 hover:text-white">
          Clear
        </button>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-5xl overflow-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-200 pb-4">
              <div>
                <h2 className="text-xl font-bold text-zinc-900">Compare Party & Event Halls</h2>
                <p className="text-xs text-zinc-500">Side-by-side comparison of capacity, slots, and amenities</p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-zinc-200">
                    <th className="py-3 pr-4 font-semibold text-zinc-500 w-44">Feature</th>
                    {items.map((h) => (
                      <th key={h.id} className="p-3 align-top">
                        <img
                          src={h.cover_photo}
                          alt={h.name}
                          className="mb-2 h-28 w-full rounded-xl object-cover"
                        />
                        <Link
                          href={`/halls/${h.slug}`}
                          onClick={() => setOpen(false)}
                          className="font-bold text-zinc-900 hover:text-rose-700"
                        >
                          {h.name}
                        </Link>
                        <p className="text-xs font-normal text-zinc-500">
                          {h.area}, {h.city}
                        </p>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  <tr>
                    <td className="py-3 pr-4 font-medium text-zinc-600">Category</td>
                    {items.map((h) => (
                      <td key={h.id} className="p-3">{HALL_TYPE_LABELS[h.hall_type]}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-medium text-zinc-600">Capacity</td>
                    {items.map((h) => (
                      <td key={h.id} className="p-3">
                        {h.seating_capacity} seated / {h.floating_capacity} floating
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-medium text-zinc-600">Parking</td>
                    {items.map((h) => (
                      <td key={h.id} className="p-3">{h.parking_capacity} vehicles</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-medium text-zinc-600">Half Day Price</td>
                    {items.map((h) => {
                      const plan = h.pricing.find((p) => p.slot_type === "half_day");
                      return (
                        <td key={h.id} className="p-3 font-semibold text-rose-700">
                          {plan ? formatINR(plan.base_price) : "—"}
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-medium text-zinc-600">Full Day Price</td>
                    {items.map((h) => {
                      const plan = h.pricing.find((p) => p.slot_type === "full_day");
                      return (
                        <td key={h.id} className="p-3 font-semibold text-zinc-900">
                          {plan ? formatINR(plan.base_price) : "—"}
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-medium text-zinc-600">Rating</td>
                    {items.map((h) => (
                      <td key={h.id} className="p-3">
                        ★ {h.avg_rating > 0 ? h.avg_rating.toFixed(1) : "New"} ({h.review_count} reviews)
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-medium text-zinc-600">Facilities</td>
                    {items.map((h) => (
                      <td key={h.id} className="p-3 text-xs text-zinc-600">
                        {h.facilities.map((f) => f.name).join(", ")}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-medium text-zinc-600">Action</td>
                    {items.map((h) => (
                      <td key={h.id} className="p-3">
                        <Link
                          href={`/halls/${h.slug}`}
                          onClick={() => setOpen(false)}
                          className="inline-block rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                        >
                          Check Availability
                        </Link>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
