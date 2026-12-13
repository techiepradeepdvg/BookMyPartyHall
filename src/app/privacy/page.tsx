import React from "react";

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <div className="rounded-3xl border border-zinc-200 bg-white p-8 shadow-sm space-y-5 text-sm text-zinc-700 leading-relaxed">
        <h1 className="text-2xl font-extrabold text-zinc-900">Privacy Policy</h1>
        <p className="text-xs text-zinc-500">Last updated: December 2026</p>
        <section>
          <h2 className="font-bold text-zinc-900">1. Data We Collect</h2>
          <p>
            We collect your name, email address, mobile number, and booking event details solely to process venue inquiries, coordinate availability, and send booking notifications.
          </p>
        </section>
        <section>
          <h2 className="font-bold text-zinc-900">2. Owner Contact Privacy Controls</h2>
          <p>
            Hall owners can choose whether their direct phone number is masked until a booking is confirmed. Customer contact details are shared with a hall owner only when a booking request is submitted for their property.
          </p>
        </section>
        <section>
          <h2 className="font-bold text-zinc-900">3. Security &amp; Authentication</h2>
          <p>
            Passwords are cryptographically salted and hashed (`scrypt` / Supabase Auth). Session tokens use HTTP-only signed cookies, and database credentials are never exposed in frontend code.
          </p>
        </section>
      </div>
    </div>
  );
}
