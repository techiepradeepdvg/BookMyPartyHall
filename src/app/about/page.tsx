import React from "react";
import Link from "next/link";
import { CalendarCheck, MapPin, ShieldCheck, Sparkles } from "lucide-react";

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 space-y-10">
      <div className="rounded-3xl bg-gradient-to-br from-zinc-950 to-rose-950 p-8 text-white sm:p-12">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-amber-300">
          <Sparkles className="h-3.5 w-3.5" /> About UtsavSpace
        </span>
        <h1 className="mt-4 text-3xl font-extrabold sm:text-4xl">
          Making Party &amp; Event Venue Booking as Effortless as Movie Tickets
        </h1>
        <p className="mt-3 text-sm text-zinc-200 max-w-2xl leading-relaxed">
          UtsavSpace connects families, wedding planners, and corporate organizers directly with verified party halls, convention centres, marriage mandapams, and rooftop venues across India.
        </p>
      </div>

      <div className="grid gap-6 sm:grid-cols-3">
        <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
          <CalendarCheck className="h-6 w-6 text-rose-600" />
          <h2 className="mt-3 font-bold text-zinc-900">Flexible Slot Packages</h2>
          <p className="mt-1.5 text-xs text-zinc-600 leading-relaxed">
            Book Half-Day (4–6 hrs), Full-Day (12 hrs), 1.5 Days, 2 Full Days, or custom start/end hours with real-time double-booking protection.
          </p>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
          <ShieldCheck className="h-6 w-6 text-emerald-600" />
          <h2 className="mt-3 font-bold text-zinc-900">Verified Listings &amp; Transparent Pricing</h2>
          <p className="mt-1.5 text-xs text-zinc-600 leading-relaxed">
            Every property undergoes admin verification. Taxes, cleaning charges, and refundable security deposits are itemized upfront.
          </p>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
          <MapPin className="h-6 w-6 text-amber-600" />
          <h2 className="mt-3 font-bold text-zinc-900">Built for Owners &amp; Customers</h2>
          <p className="mt-1.5 text-xs text-zinc-600 leading-relaxed">
            Dedicated dashboards let venue owners manage calendars, block maintenance dates, accept/reject bookings, and track advance &amp; balance payments.
          </p>
        </div>
      </div>

      <div className="text-center">
        <Link href="/halls" className="inline-block rounded-xl bg-rose-600 px-6 py-3 text-sm font-bold text-white hover:bg-rose-700">
          Explore Verified Venues →
        </Link>
      </div>
    </div>
  );
}
