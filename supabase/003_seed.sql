-- =============================================================================
-- Sample Seed Data for Supabase PostgreSQL Free Plan (003_seed.sql)
-- =============================================================================

-- Categories
INSERT INTO public.categories (slug, name, description, icon, sort_order) VALUES
  ('party_hall', 'Party Halls', 'Vibrant spaces for birthdays, anniversaries, and social mixers', 'party', 1),
  ('convention_hall', 'Convention Halls', 'Large-scale auditoriums and halls for conferences & expos', 'building', 2),
  ('marriage_hall', 'Marriage Halls', 'Grand traditional & modern venues for weddings and receptions', 'rings', 3),
  ('banquet_hall', 'Banquet Halls', 'Elegant indoor dining and celebration venues with full catering setups', 'utensils', 4),
  ('rooftop_venue', 'Rooftop Venues', 'Open-air skyline terraces for evening cocktails and sangeets', 'sparkles', 5),
  ('resort_lawn', 'Resort Lawns', 'Lush outdoor lawns and poolside venues for destination celebrations', 'trees', 6)
ON CONFLICT (slug) DO NOTHING;

-- Locations
INSERT INTO public.locations (city, state, popular_areas, sort_order) VALUES
  ('Davanagere', 'Karnataka', ARRAY['Vidyanagar', 'PJ Extension', 'Shamanur Road', 'Vinayaka Nagara', 'Hadadi Road', 'PB Road'], 0),
  ('Bengaluru', 'Karnataka', ARRAY['Indiranagar', 'Koramangala', 'Whitefield', 'Jayanagar', 'Yelahanka'], 1),
  ('Hyderabad', 'Telangana', ARRAY['Jubilee Hills', 'Banjara Hills', 'Gachibowli', 'Madhapur', 'Secunderabad'], 2),
  ('Chennai', 'Tamil Nadu', ARRAY['T. Nagar', 'Adyar', 'Anna Nagar', 'OMR', 'Velachery'], 3),
  ('Mumbai', 'Maharashtra', ARRAY['Bandra', 'Andheri', 'Juhu', 'Powai', 'Lower Parel'], 4),
  ('Pune', 'Maharashtra', ARRAY['Koregaon Park', 'Baner', 'Viman Nagar', 'Kothrud'], 5),
  ('Delhi', 'Delhi', ARRAY['Chattarpur', 'Connaught Place', 'Saket', 'Vasant Kunj'], 6)
ON CONFLICT (city, state) DO NOTHING;

-- Facilities
INSERT INTO public.facilities (slug, name, icon, category) VALUES
  ('ac', 'Central Air Conditioning', 'wind', 'comfort'),
  ('parking', 'Valet & Dedicated Parking', 'car', 'logistics'),
  ('catering', 'In-House Catering Available', 'utensils', 'food'),
  ('outside_catering', 'Outside Catering Allowed', 'chef-hat', 'food'),
  ('dj_sound', 'DJ & Pro Sound System', 'music', 'entertainment'),
  ('stage_decor', 'Stage & Custom Decor', 'sparkles', 'decor'),
  ('power_backup', '100% DG Power Backup', 'zap', 'utilities'),
  ('bridal_suite', 'Bridal & Green Rooms', 'door-open', 'comfort'),
  ('wifi', 'High-Speed Wi-Fi', 'wifi', 'tech'),
  ('projector', 'LED Wall & Projector', 'monitor', 'tech'),
  ('wheelchair', 'Wheelchair Accessible', 'accessibility', 'accessibility'),
  ('alcohol_permitted', 'Bar / Alcohol Permitted', 'wine', 'policy')
ON CONFLICT (slug) DO NOTHING;
