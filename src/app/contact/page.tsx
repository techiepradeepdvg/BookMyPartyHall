"use client";

import React, { useState } from "react";
import { CheckCircle2, Mail, MapPin, Phone } from "lucide-react";

export default function ContactPage() {
  const [sent, setSent] = useState(false);

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
      <div className="grid gap-8 md:grid-cols-12">
        <div className="md:col-span-5 space-y-5">
          <h1 className="text-3xl font-extrabold text-zinc-900">Contact Us</h1>
          <p className="text-sm text-zinc-600">
            Have questions about listing your party hall, verifying your venue, or managing an existing booking? Reach out to our team.
          </p>
          <div className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-5 text-xs text-zinc-700 shadow-sm">
            <p className="flex items-center gap-2"><Mail className="h-4 w-4 text-rose-600" /> support@utsavspace.in</p>
            <p className="flex items-center gap-2"><Phone className="h-4 w-4 text-rose-600" /> +91 80 4567 8900 (Mon–Sat, 9 AM – 7 PM)</p>
            <p className="flex items-center gap-2"><MapPin className="h-4 w-4 text-rose-600" /> Indiranagar 100 Feet Road, Bengaluru 560038</p>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setSent(true);
          }}
          className="md:col-span-7 rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm space-y-4"
        >
          <h2 className="text-lg font-bold text-zinc-900">Send us a Message</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold text-zinc-700">Your Name</label>
              <input required type="text" className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs font-semibold text-zinc-700">Email Address</label>
              <input required type="email" className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm" />
            </div>
          </div>
          <div>
            <label className="text-xs font-semibold text-zinc-700">Topic</label>
            <select className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm">
              <option>Customer Booking Support</option>
              <option>Hall Owner Onboarding &amp; Verification</option>
              <option>Report a Listing or Review</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-zinc-700">Message</label>
            <textarea required rows={4} className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm" />
          </div>
          {sent && (
            <p className="flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
              <CheckCircle2 className="h-4 w-4" /> Thanks! Your message has been received by the UtsavSpace support desk.
            </p>
          )}
          <button type="submit" className="rounded-xl bg-rose-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-rose-700">
            Send Inquiry
          </button>
        </form>
      </div>
    </div>
  );
}
