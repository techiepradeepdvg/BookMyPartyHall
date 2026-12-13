import React from "react";
import Link from "next/link";
import { Sparkles } from "lucide-react";

export function Footer() {
  return (
    <footer className="border-t border-zinc-200 bg-zinc-950 text-zinc-300">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid gap-8 md:grid-cols-4">
          <div>
            <Link href="/" className="flex items-center gap-2 text-white">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-rose-600 to-amber-500">
                <Sparkles className="h-4 w-4 text-white" />
              </div>
              <span className="text-lg font-extrabold">
                Utsav<span className="text-rose-500">Space</span>
              </span>
            </Link>
            <p className="mt-3 text-xs leading-relaxed text-zinc-400">
              India&apos;s flexible venue-booking marketplace for Party Halls, Convention Centres, Marriage Mandapams, and Rooftop Venues.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-white">Discover Venues</h3>
            <ul className="mt-3 space-y-2 text-xs text-zinc-400">
              <li><Link href="/halls?hallType=party_hall" className="hover:text-white">Party Halls</Link></li>
              <li><Link href="/halls?hallType=convention_hall" className="hover:text-white">Convention Halls</Link></li>
              <li><Link href="/halls?hallType=marriage_hall" className="hover:text-white">Marriage Halls</Link></li>
              <li><Link href="/halls?hallType=rooftop_venue" className="hover:text-white">Rooftop Venues</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-white">For Partners</h3>
            <ul className="mt-3 space-y-2 text-xs text-zinc-400">
              <li><Link href="/auth?mode=register&role=owner" className="hover:text-white">List Your Venue</Link></li>
              <li><Link href="/dashboard/owner" className="hover:text-white">Owner Dashboard</Link></li>
              <li><Link href="/dashboard/customer" className="hover:text-white">Customer Bookings</Link></li>
              <li><Link href="/dashboard/admin" className="hover:text-white">Admin Console</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-white">Company & Legal</h3>
            <ul className="mt-3 space-y-2 text-xs text-zinc-400">
              <li><Link href="/about" className="hover:text-white">About Us</Link></li>
              <li><Link href="/contact" className="hover:text-white">Contact Us</Link></li>
              <li><Link href="/terms" className="hover:text-white">Terms & Conditions</Link></li>
              <li><Link href="/privacy" className="hover:text-white">Privacy Policy</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-zinc-800 pt-6 text-xs text-zinc-500 sm:flex-row">
          <p>&copy; {new Date().getFullYear()} UtsavSpace Venue Marketplace. Built on Free-Tier Stack.</p>
          <p>Supabase PostgreSQL Ready • OpenStreetMap Powered • Next.js + Vercel</p>
        </div>
      </div>
    </footer>
  );
}
