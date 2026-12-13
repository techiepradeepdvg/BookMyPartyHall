# UtsavSpace — Party Hall, Convention Centre & Event Venue Booking Platform

A full-stack, mobile-friendly venue-booking marketplace inspired by BookMyShow, purpose-built for **Party Halls, Convention Halls, Marriage Mandapams, Banquet Halls, Rooftop Venues, and Resort Lawns**.

---

## Free-Tier Architecture & Tech Stack

| Layer | Technology | Free-Tier Limits & Notes |
| --- | --- | --- |
| **Frontend** | Next.js 15 (App Router), React 19, Tailwind CSS v4, Lucide Icons | 100% open source |
| **Backend API** | Next.js Route Handlers (`/api/*`) | Serverless-ready |
| **Local Database** | Built-in Node.js SQLite (`node:sqlite`, `data/parthall.db`) | Zero setup, auto-seeded locally |
| **Cloud Database** | Supabase PostgreSQL Free Plan | 500 MB DB, `btree_gist` exclusion constraint |
| **Authentication** | Signed HTTP-only HMAC Session Cookies + `scrypt` / Supabase Auth | Free (50,000 MAU on Supabase) |
| **Maps** | OpenStreetMap + Leaflet | 100% free, no API key required; Google Maps directions link |
| **Media Upload** | Local `/public/uploads` (dev) / Supabase Storage (prod) | 1 GB free storage on Supabase |
| **Email Alerts** | Resend Free Tier (optional via `RESEND_API_KEY`) + In-App Notifications | 3,000 emails/month free |
| **Hosting** | Vercel Hobby / Free Plan | Free tier |

---

## Database Architecture

All SQL scripts for Supabase PostgreSQL are located in [`supabase/`](./supabase/):
1. [`supabase/001_schema.sql`](./supabase/001_schema.sql) — 16 normalized tables (`users`, `user_roles`, `hall_owners`, `categories`, `locations`, `halls`, `hall_photos`, `facilities`, `hall_facilities`, `pricing`, `availability`, `bookings`, `payments`, `reviews`, `notifications`, `platform_activity_logs`) + PostgreSQL `EXCLUDE USING gist` & trigger preventing double bookings.
2. [`supabase/002_rls_policies.sql`](./supabase/002_rls_policies.sql) — Row Level Security policies for Customers, Hall Owners, and Admins.
3. [`supabase/003_seed.sql`](./supabase/003_seed.sql) — Initial categories, cities, and facilities.

---

## Running Locally (Zero External Setup Required)

1. **Install dependencies** (already installed if cloned from workspace):
   ```bash
   npm install
   ```
2. **Start development server**:
   ```bash
   npm run dev
   ```
3. Open [http://localhost:3000](http://localhost:3000).
   The local relational database (`data/parthall.db`) is automatically created and seeded with sample users, 7 halls across Indian cities, pricing packages, bookings, availability blocks, and reviews.

### Sample Test Accounts
| Role | Email | Password |
| --- | --- | --- |
| **Customer** | `customer@utsavspace.in` | `Customer@123` |
| **Hall Owner** | `owner@utsavspace.in` | `Owner@123` |
| **Super Admin** | `admin@utsavspace.in` | `Admin@123` |

---

## Automated Workflow Verification

With the server running (`npm run dev` or `npm run start`), execute:
```bash
npm run test:workflows
```
This tests Registration, Login, Search/Filters, Flexible Pricing, Booking Requests, Owner Accept/Reject, Double-Booking Overlap Rejection (`409 Conflict`), Date Blocking, Payment Recording, Booking Completion, Verified Customer Reviews, Owner Hall Creation, and Admin Approval & Moderation.

---

## Deploying to Vercel + Supabase Free Plan

1. Create a free project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** in Supabase and run in order:
   - `supabase/001_schema.sql`
   - `supabase/002_rls_policies.sql`
   - `supabase/003_seed.sql`
3. Create a public Storage bucket named `hall-media` in Supabase Storage (within the 1 GB free limit).
4. Push this repository to GitHub and import it into [vercel.com](https://vercel.com) (Hobby Free Plan).
5. Add Environment Variables in Vercel (see `.env.example`):
   - `AUTH_SESSION_SECRET` (random 32+ char string)
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - Optional: `RESEND_API_KEY` for transactional emails
6. Deploy!
