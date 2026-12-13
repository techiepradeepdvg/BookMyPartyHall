-- =============================================================================
-- Row Level Security (RLS) Policies for Supabase PostgreSQL Free Plan
-- (002_rls_policies.sql)
-- =============================================================================

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hall_owners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.halls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hall_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.facilities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hall_facilities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pricing ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.availability ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_activity_logs ENABLE ROW LEVEL SECURITY;

-- Helper functions
CREATE OR REPLACE FUNCTION public.current_app_user_id()
RETURNS UUID AS $$
  SELECT id FROM public.users WHERE auth_uid = auth.uid() LIMIT 1;
$$ LANGUAGE SQL STABLE SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.has_role(target_role TEXT)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles ur
    JOIN public.users u ON u.id = ur.user_id
    WHERE u.auth_uid = auth.uid() AND ur.role = target_role
  );
$$ LANGUAGE SQL STABLE SECURITY DEFINER;

-- Users
CREATE POLICY "users_read_self_or_admin" ON public.users
  FOR SELECT USING (auth_uid = auth.uid() OR public.has_role('admin'));
CREATE POLICY "users_update_self_or_admin" ON public.users
  FOR UPDATE USING (auth_uid = auth.uid() OR public.has_role('admin'));

-- User Roles (read self, admin manages)
CREATE POLICY "roles_read_self_or_admin" ON public.user_roles
  FOR SELECT USING (user_id = public.current_app_user_id() OR public.has_role('admin'));
CREATE POLICY "roles_admin_manage" ON public.user_roles
  FOR ALL USING (public.has_role('admin'));

-- Categories, Locations, Facilities (public read, admin write)
CREATE POLICY "categories_public_read" ON public.categories FOR SELECT USING (true);
CREATE POLICY "categories_admin_write" ON public.categories FOR ALL USING (public.has_role('admin'));

CREATE POLICY "locations_public_read" ON public.locations FOR SELECT USING (true);
CREATE POLICY "locations_admin_write" ON public.locations FOR ALL USING (public.has_role('admin'));

CREATE POLICY "facilities_public_read" ON public.facilities FOR SELECT USING (true);
CREATE POLICY "facilities_admin_write" ON public.facilities FOR ALL USING (public.has_role('admin'));

-- Hall Owners
CREATE POLICY "owners_public_read" ON public.hall_owners FOR SELECT USING (true);
CREATE POLICY "owners_manage_self" ON public.hall_owners
  FOR ALL USING (user_id = public.current_app_user_id() OR public.has_role('admin'));

-- Halls (approved halls visible publicly; owners see their own; admin sees all)
CREATE POLICY "halls_public_approved" ON public.halls
  FOR SELECT USING (
    approval_status = 'approved'
    OR owner_id IN (SELECT id FROM public.hall_owners WHERE user_id = public.current_app_user_id())
    OR public.has_role('admin')
  );
CREATE POLICY "halls_owner_insert" ON public.halls
  FOR INSERT WITH CHECK (
    owner_id IN (SELECT id FROM public.hall_owners WHERE user_id = public.current_app_user_id())
    OR public.has_role('admin')
  );
CREATE POLICY "halls_owner_update" ON public.halls
  FOR UPDATE USING (
    owner_id IN (SELECT id FROM public.hall_owners WHERE user_id = public.current_app_user_id())
    OR public.has_role('admin')
  );

-- Hall Photos, Facilities, Pricing, Availability (inherit hall ownership)
CREATE POLICY "hall_photos_read" ON public.hall_photos FOR SELECT USING (true);
CREATE POLICY "hall_photos_owner_write" ON public.hall_photos
  FOR ALL USING (
    hall_id IN (
      SELECT h.id FROM public.halls h
      JOIN public.hall_owners o ON o.id = h.owner_id
      WHERE o.user_id = public.current_app_user_id()
    ) OR public.has_role('admin')
  );

CREATE POLICY "hall_facilities_read" ON public.hall_facilities FOR SELECT USING (true);
CREATE POLICY "hall_facilities_owner_write" ON public.hall_facilities
  FOR ALL USING (
    hall_id IN (
      SELECT h.id FROM public.halls h
      JOIN public.hall_owners o ON o.id = h.owner_id
      WHERE o.user_id = public.current_app_user_id()
    ) OR public.has_role('admin')
  );

CREATE POLICY "pricing_read" ON public.pricing FOR SELECT USING (true);
CREATE POLICY "pricing_owner_write" ON public.pricing
  FOR ALL USING (
    hall_id IN (
      SELECT h.id FROM public.halls h
      JOIN public.hall_owners o ON o.id = h.owner_id
      WHERE o.user_id = public.current_app_user_id()
    ) OR public.has_role('admin')
  );

CREATE POLICY "availability_read" ON public.availability FOR SELECT USING (true);
CREATE POLICY "availability_owner_write" ON public.availability
  FOR ALL USING (
    hall_id IN (
      SELECT h.id FROM public.halls h
      JOIN public.hall_owners o ON o.id = h.owner_id
      WHERE o.user_id = public.current_app_user_id()
    ) OR public.has_role('admin')
  );

-- Bookings (customer sees own, owner sees their halls', admin sees all)
CREATE POLICY "bookings_participant_read" ON public.bookings
  FOR SELECT USING (
    customer_id = public.current_app_user_id()
    OR hall_id IN (
      SELECT h.id FROM public.halls h
      JOIN public.hall_owners o ON o.id = h.owner_id
      WHERE o.user_id = public.current_app_user_id()
    )
    OR public.has_role('admin')
  );
CREATE POLICY "bookings_customer_insert" ON public.bookings
  FOR INSERT WITH CHECK (customer_id = public.current_app_user_id());
CREATE POLICY "bookings_participant_update" ON public.bookings
  FOR UPDATE USING (
    customer_id = public.current_app_user_id()
    OR hall_id IN (
      SELECT h.id FROM public.halls h
      JOIN public.hall_owners o ON o.id = h.owner_id
      WHERE o.user_id = public.current_app_user_id()
    )
    OR public.has_role('admin')
  );

-- Payments
CREATE POLICY "payments_participant_read" ON public.payments
  FOR SELECT USING (
    booking_id IN (
      SELECT b.id FROM public.bookings b
      WHERE b.customer_id = public.current_app_user_id()
         OR b.hall_id IN (
           SELECT h.id FROM public.halls h
           JOIN public.hall_owners o ON o.id = h.owner_id
           WHERE o.user_id = public.current_app_user_id()
         )
    )
    OR public.has_role('admin')
  );

-- Reviews (published public, customers insert for own completed booking, owners reply)
CREATE POLICY "reviews_public_read" ON public.reviews
  FOR SELECT USING (moderation_status = 'published' OR public.has_role('admin'));
CREATE POLICY "reviews_completed_customer_insert" ON public.reviews
  FOR INSERT WITH CHECK (
    customer_id = public.current_app_user_id()
    AND EXISTS (
      SELECT 1 FROM public.bookings b
      WHERE b.id = booking_id
        AND b.customer_id = public.current_app_user_id()
        AND b.status = 'completed'
    )
  );

-- Notifications (owner only)
CREATE POLICY "notifications_own_read" ON public.notifications
  FOR SELECT USING (user_id = public.current_app_user_id());
CREATE POLICY "notifications_own_update" ON public.notifications
  FOR UPDATE USING (user_id = public.current_app_user_id());

-- Platform Logs (admin only)
CREATE POLICY "logs_admin_only" ON public.platform_activity_logs
  FOR SELECT USING (public.has_role('admin'));
