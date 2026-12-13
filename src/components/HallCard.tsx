"use client";

import React from "react";
import Link from "next/link";
import { Check, MapPin, Scale, ShieldCheck, Star, Users } from "lucide-react";
import { formatINR, HALL_TYPE_LABELS } from "@/lib/pricing";
import type { HallSummary } from "@/lib/types";
import { useCompare } from "./CompareContext";

export function HallCard({ hall }: { hall: HallSummary & { distance_km?: number } }) {
  const { toggleCompare, isSelected } = useCompare();
  const compared = isSelected(hall.id);

  return (
    <div className="group flex flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <Link href={`/halls/${hall.slug}`} className="relative block aspect-[16/10] overflow-hidden bg-zinc-900">
        <img
          src={hall.cover_photo}
          alt={hall.name}
          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
        />
        <div className="absolute inset-x-0 top-0 flex items-center justify-between p-3">
          <span className="rounded-full bg-black/65 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
            {HALL_TYPE_LABELS[hall.hall_type] || hall.hall_type}
          </span>
          {hall.is_verified && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600/90 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
              <ShieldCheck className="h-3.5 w-3.5" /> Verified
            </span>
          )}
        </div>
        {hall.distance_km !== undefined && (
          <div className="absolute bottom-2.5 left-3 rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-900 shadow">
            {hall.distance_km} km away
          </div>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <Link href={`/halls/${hall.slug}`} className="font-bold text-zinc-900 hover:text-rose-700 line-clamp-1 text-base">
            {hall.name}
          </Link>
          <div className="flex shrink-0 items-center gap-1 rounded-lg bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-800 border border-amber-200">
            <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
            {hall.avg_rating > 0 ? hall.avg_rating.toFixed(1) : "New"}
            {hall.review_count > 0 && <span className="font-normal text-amber-700">({hall.review_count})</span>}
          </div>
        </div>

        <p className="mt-1 flex items-center gap-1 text-xs text-zinc-500">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-rose-600" />
          <span className="line-clamp-1">
            {hall.area}, {hall.city} • {hall.pin_code}
          </span>
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-zinc-700">
          <span className="inline-flex items-center gap-1 rounded-md bg-zinc-100 px-2 py-1 font-medium">
            <Users className="h-3.5 w-3.5 text-zinc-500" />
            {hall.seating_capacity} Seat / {hall.floating_capacity} Float
          </span>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {hall.facilities.slice(0, 3).map((f) => (
            <span
              key={f.id}
              className="rounded-full border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[11px] text-zinc-600"
            >
              {f.name}
            </span>
          ))}
          {hall.facilities.length > 3 && (
            <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] text-zinc-500">
              +{hall.facilities.length - 3} more
            </span>
          )}
        </div>

        <div className="mt-auto pt-4 flex items-end justify-between border-t border-zinc-100">
          <div>
            <p className="text-[11px] uppercase tracking-wide text-zinc-500">Starts from</p>
            <p className="text-lg font-extrabold text-zinc-900">
              {formatINR(hall.min_price)}
              <span className="text-xs font-normal text-zinc-500"> / slot</span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => toggleCompare(hall)}
              title="Add to compare"
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-2 text-xs font-semibold transition ${
                compared
                  ? "border-rose-600 bg-rose-50 text-rose-700"
                  : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
              }`}
            >
              {compared ? <Check className="h-3.5 w-3.5" /> : <Scale className="h-3.5 w-3.5" />}
              {compared ? "Added" : "Compare"}
            </button>
            <Link
              href={`/halls/${hall.slug}`}
              className="rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-rose-700"
            >
              Book
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
