import React from "react";

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <div className="rounded-3xl border border-zinc-200 bg-white p-8 shadow-sm space-y-5 text-sm text-zinc-700 leading-relaxed">
        <h1 className="text-2xl font-extrabold text-zinc-900">Terms &amp; Conditions</h1>
        <p className="text-xs text-zinc-500">Last updated: December 2026</p>
        <section>
          <h2 className="font-bold text-zinc-900">1. Platform Role</h2>
          <p>
            UtsavSpace provides a venue discovery and booking request workflow connecting Customers with independent Hall Owners and Managers. Hall Owners are responsible for venue accuracy, licensing, fire safety, and on-site hospitality.
          </p>
        </section>
        <section>
          <h2 className="font-bold text-zinc-900">2. Booking Requests &amp; Double-Booking Prevention</h2>
          <p>
            Submitting a booking request holds no guarantee until confirmed by the Hall Owner. Upon confirmation, overlapping time slots are locked to prevent double bookings.
          </p>
        </section>
        <section>
          <h2 className="font-bold text-zinc-900">3. Cancellations &amp; Security Deposits</h2>
          <p>
            Each venue specifies its own cancellation schedule on its listing page. Refundable security deposits are returned after event completion and property inspection.
          </p>
        </section>
        <section>
          <h2 className="font-bold text-zinc-900">4. Reviews &amp; Conduct</h2>
          <p>
            Only customers with completed bookings may post reviews. Fake, abusive, or promotional spam reviews may be flagged and removed by administrators.
          </p>
        </section>
      </div>
    </div>
  );
}
