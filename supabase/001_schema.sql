-- =============================================================================
-- Party Hall Booking Platform (BookMyVenue / UtsavSpace)
-- Supabase PostgreSQL Free Plan Schema (001_schema.sql)
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "btree_gist";

-- -----------------------------------------------------------------------------
-- 1. USERS & ROLES
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_uid UUID UNIQUE, -- Maps to auth.users(id) in Supabase Auth
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  mobile TEXT NOT NULL,
  password_hash TEXT, -- Used only if running standalone auth; null when managed by Supabase Auth
  avatar_url TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('customer', 'owner', 'admin')),
  granted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, role)
);

CREATE TABLE IF NOT EXISTS public.hall_owners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  business_name TEXT NOT NULL,
  gst_number TEXT,
  bio TEXT,
  contact_privacy TEXT NOT NULL DEFAULT 'after_booking' CHECK (contact_privacy IN ('public', 'masked', 'after_booking')),
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 2. CATEGORIES & LOCATIONS (Admin-managed)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  icon TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  popular_areas TEXT[] DEFAULT '{}',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  UNIQUE (city, state)
);

-- -----------------------------------------------------------------------------
-- 3. HALLS, PHOTOS, FACILITIES, PRICING, AVAILABILITY
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.halls (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES public.hall_owners(id) ON DELETE CASCADE,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  hall_type TEXT NOT NULL CHECK (hall_type IN ('party_hall', 'convention_hall', 'marriage_hall', 'banquet_hall', 'rooftop_venue', 'resort_lawn')),
  description TEXT NOT NULL,
  address_line TEXT NOT NULL,
  area TEXT NOT NULL,
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  pin_code TEXT NOT NULL,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  google_maps_url TEXT,
  seating_capacity INTEGER NOT NULL CHECK (seating_capacity > 0),
  floating_capacity INTEGER NOT NULL CHECK (floating_capacity >= seating_capacity),
  parking_capacity INTEGER NOT NULL DEFAULT 0,
  area_sqft INTEGER,
  contact_phone TEXT,
  contact_email TEXT,
  privacy_show_phone BOOLEAN NOT NULL DEFAULT FALSE,
  cancellation_policy TEXT NOT NULL DEFAULT 'Free cancellation up to 7 days before the event. 50% advance retained within 7 days.',
  house_rules TEXT,
  approval_status TEXT NOT NULL DEFAULT 'pending' CHECK (approval_status IN ('pending', 'approved', 'rejected', 'suspended')),
  rejection_reason TEXT,
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  popularity_score INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_halls_city_area ON public.halls (city, area, pin_code);
CREATE INDEX IF NOT EXISTS idx_halls_type_status ON public.halls (hall_type, approval_status);

CREATE TABLE IF NOT EXISTS public.hall_photos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hall_id UUID NOT NULL REFERENCES public.halls(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  media_type TEXT NOT NULL DEFAULT 'image' CHECK (media_type IN ('image', 'video')),
  caption TEXT,
  is_cover BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.facilities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  icon TEXT,
  category TEXT NOT NULL DEFAULT 'general'
);

CREATE TABLE IF NOT EXISTS public.hall_facilities (
  hall_id UUID NOT NULL REFERENCES public.halls(id) ON DELETE CASCADE,
  facility_id UUID NOT NULL REFERENCES public.facilities(id) ON DELETE CASCADE,
  notes TEXT,
  PRIMARY KEY (hall_id, facility_id)
);

CREATE TABLE IF NOT EXISTS public.pricing (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hall_id UUID NOT NULL REFERENCES public.halls(id) ON DELETE CASCADE,
  slot_type TEXT NOT NULL CHECK (slot_type IN ('half_day', 'full_day', 'one_and_half_day', 'two_days', 'custom')),
  label TEXT NOT NULL,
  duration_hours INTEGER NOT NULL CHECK (duration_hours > 0),
  base_price NUMERIC(12, 2) NOT NULL CHECK (base_price >= 0),
  extra_hour_price NUMERIC(12, 2) NOT NULL DEFAULT 0,
  cleaning_fee NUMERIC(12, 2) NOT NULL DEFAULT 0,
  security_deposit NUMERIC(12, 2) NOT NULL DEFAULT 0,
  tax_percent NUMERIC(5, 2) NOT NULL DEFAULT 18.00,
  advance_percent NUMERIC(5, 2) NOT NULL DEFAULT 30.00,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (hall_id, slot_type)
);

CREATE TABLE IF NOT EXISTS public.availability (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hall_id UUID NOT NULL REFERENCES public.halls(id) ON DELETE CASCADE,
  start_datetime TIMESTAMPTZ NOT NULL,
  end_datetime TIMESTAMPTZ NOT NULL,
  block_type TEXT NOT NULL DEFAULT 'maintenance' CHECK (block_type IN ('maintenance', 'personal', 'offline_booking')),
  reason TEXT,
  created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (end_datetime > start_datetime)
);

CREATE INDEX IF NOT EXISTS idx_availability_hall_range ON public.availability (hall_id, start_datetime, end_datetime);

-- -----------------------------------------------------------------------------
-- 4. BOOKINGS & PAYMENTS (with DB-level double-booking prevention)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_code TEXT NOT NULL UNIQUE,
  hall_id UUID NOT NULL REFERENCES public.halls(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  pricing_id UUID REFERENCES public.pricing(id) ON DELETE SET NULL,
  slot_type TEXT NOT NULL CHECK (slot_type IN ('half_day', 'full_day', 'one_and_half_day', 'two_days', 'custom')),
  start_datetime TIMESTAMPTZ NOT NULL,
  end_datetime TIMESTAMPTZ NOT NULL,
  duration_hours NUMERIC(8, 2) NOT NULL,
  guest_count INTEGER NOT NULL CHECK (guest_count > 0),
  event_type TEXT NOT NULL DEFAULT 'Party / Celebration',
  special_requests TEXT,
  base_amount NUMERIC(12, 2) NOT NULL,
  additional_charges NUMERIC(12, 2) NOT NULL DEFAULT 0,
  security_deposit NUMERIC(12, 2) NOT NULL DEFAULT 0,
  tax_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  total_amount NUMERIC(12, 2) NOT NULL,
  advance_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  balance_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'rejected', 'cancelled', 'completed')),
  cancellation_reason TEXT,
  cancelled_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  owner_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (end_datetime > start_datetime)
);

-- Prevent overlapping confirmed bookings at the PostgreSQL index level
ALTER TABLE public.bookings
  ADD CONSTRAINT bookings_no_confirmed_overlap
  EXCLUDE USING gist (
    hall_id WITH =,
    tstzrange(start_datetime, end_datetime, '[)') WITH &&
  )
  WHERE (status = 'confirmed');

-- Prevent confirming or creating a booking over an owner-blocked slot
CREATE OR REPLACE FUNCTION public.check_booking_availability()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status IN ('pending', 'confirmed') THEN
    IF EXISTS (
      SELECT 1 FROM public.availability a
      WHERE a.hall_id = NEW.hall_id
        AND tstzrange(a.start_datetime, a.end_datetime, '[)') && tstzrange(NEW.start_datetime, NEW.end_datetime, '[)')
    ) THEN
      RAISE EXCEPTION 'Selected time range overlaps with an owner-blocked slot.';
    END IF;
  END IF;

  IF NEW.status = 'confirmed' THEN
    IF EXISTS (
      SELECT 1 FROM public.bookings b
      WHERE b.hall_id = NEW.hall_id
        AND b.id <> NEW.id
        AND b.status = 'confirmed'
        AND tstzrange(b.start_datetime, b.end_datetime, '[)') && tstzrange(NEW.start_datetime, NEW.end_datetime, '[)')
    ) THEN
      RAISE EXCEPTION 'Selected time range overlaps with an already confirmed booking.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_check_booking_availability ON public.bookings;
CREATE TRIGGER trg_check_booking_availability
  BEFORE INSERT OR UPDATE ON public.bookings
  FOR EACH ROW
  EXECUTE FUNCTION public.check_booking_availability();

CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  payment_type TEXT NOT NULL CHECK (payment_type IN ('advance', 'balance', 'deposit', 'refund', 'full')),
  amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
  payment_method TEXT NOT NULL DEFAULT 'offline_pending' CHECK (payment_method IN ('offline_pending', 'upi_manual', 'bank_transfer', 'cash', 'online_gateway')),
  payment_status TEXT NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'paid', 'refunded', 'failed')),
  transaction_ref TEXT,
  paid_at TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 5. REVIEWS & NOTIFICATIONS & AUDIT LOGS
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hall_id UUID NOT NULL REFERENCES public.halls(id) ON DELETE CASCADE,
  booking_id UUID NOT NULL UNIQUE REFERENCES public.bookings(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  title TEXT,
  comment TEXT NOT NULL,
  photos TEXT[] DEFAULT '{}',
  owner_reply TEXT,
  owner_replied_at TIMESTAMPTZ,
  is_reported BOOLEAN NOT NULL DEFAULT FALSE,
  report_reason TEXT,
  reported_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  moderation_status TEXT NOT NULL DEFAULT 'published' CHECK (moderation_status IN ('published', 'flagged', 'removed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  link TEXT,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  email_sent BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.platform_activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  details JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
