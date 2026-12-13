"use client";

import React, { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { CalendarSlotItem } from "@/lib/availability";

interface AvailabilityCalendarProps {
  slots: CalendarSlotItem[];
  selectedDate?: string;
  onSelectDate?: (isoDate: string) => void;
}

export function AvailabilityCalendar({
  slots,
  selectedDate,
  onSelectDate,
}: AvailabilityCalendarProps) {
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });

  const year = cursor.getFullYear();
  const month = cursor.getMonth();

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayOffset = new Date(year, month, 1).getDay();

  const monthLabel = cursor.toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
  });

  const dayStatusMap = useMemo(() => {
    const map: Record<string, { confirmed: number; blocked: number; pending: number; titles: string[] }> = {};
    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      const dayStart = new Date(`${dateStr}T00:00:00`).getTime();
      const dayEnd = new Date(`${dateStr}T23:59:59`).getTime();

      const info = { confirmed: 0, blocked: 0, pending: 0, titles: [] as string[] };
      for (const s of slots) {
        const sStart = new Date(s.start_datetime).getTime();
        const sEnd = new Date(s.end_datetime).getTime();
        if (sStart <= dayEnd && sEnd >= dayStart) {
          if (s.kind === "confirmed_booking") info.confirmed++;
          else if (s.kind === "blocked") info.blocked++;
          else info.pending++;
          info.titles.push(s.title);
        }
      }
      map[dateStr] = info;
    }
    return map;
  }, [slots, year, month, daysInMonth]);

  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-bold text-zinc-900">Availability Calendar</h3>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setCursor(new Date(year, month - 1, 1))}
            className="rounded-lg border border-zinc-200 p-1 hover:bg-zinc-50"
            aria-label="Previous month"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[120px] text-center text-xs font-semibold text-zinc-800">
            {monthLabel}
          </span>
          <button
            type="button"
            onClick={() => setCursor(new Date(year, month + 1, 1))}
            className="rounded-lg border border-zinc-200 p-1 hover:bg-zinc-50"
            aria-label="Next month"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-zinc-500 mb-1">
        {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
          <div key={d} className="py-1">{d}</div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1 text-xs">
        {Array.from({ length: firstDayOffset }).map((_, i) => (
          <div key={`empty-${i}`} />
        ))}
        {Array.from({ length: daysInMonth }).map((_, idx) => {
          const day = idx + 1;
          const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
          const st = dayStatusMap[dateStr] || { confirmed: 0, blocked: 0, pending: 0, titles: [] };
          const isSelected = selectedDate === dateStr;
          const isBooked = st.confirmed > 0;
          const isBlocked = st.blocked > 0;
          const isPending = st.pending > 0;

          let cls = "border-zinc-200 bg-emerald-50/60 text-emerald-900 hover:bg-emerald-100";
          if (isBlocked) {
            cls = "border-zinc-300 bg-zinc-200 text-zinc-600 line-through";
          } else if (isBooked) {
            cls = "border-rose-200 bg-rose-100 text-rose-800 font-semibold";
          } else if (isPending) {
            cls = "border-amber-200 bg-amber-50 text-amber-800";
          }

          return (
            <button
              key={dateStr}
              type="button"
              onClick={() => onSelectDate?.(dateStr)}
              title={st.titles.length > 0 ? st.titles.join(" | ") : "Available"}
              className={`flex h-9 flex-col items-center justify-center rounded-lg border text-xs transition ${cls} ${
                isSelected ? "ring-2 ring-rose-600 ring-offset-1" : ""
              }`}
            >
              <span>{day}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap gap-3 border-t border-zinc-100 pt-3 text-[11px] text-zinc-600">
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-emerald-100 border border-emerald-300" /> Available
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-rose-100 border border-rose-300" /> Booked
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-amber-100 border border-amber-300" /> Pending Request
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-zinc-200 border border-zinc-400" /> Owner Blocked
        </span>
      </div>
    </div>
  );
}
