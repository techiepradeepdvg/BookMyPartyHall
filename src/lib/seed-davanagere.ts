import type { DatabaseSync } from "node:sqlite";

export function ensureDavanagereSeed(db: DatabaseSync, hashFn: (p: string) => string) {
  // Ensure Davanagere location exists (sorted prominently for discovery)
  db.prepare(
    `INSERT OR IGNORE INTO locations (id, city, state, popular_areas_json, is_active, sort_order)
     VALUES ('loc-dvg', 'Davanagere', 'Karnataka', ?, 1, 0)`
  ).run(
    JSON.stringify([
      "Vidyanagar",
      "PJ Extension",
      "Shamanur Road",
      "Vinayaka Nagara",
      "Hadadi Road",
      "PB Road",
      "MCC B Block",
    ])
  );

  // Ensure a dedicated Davanagere hospitality owner exists alongside own-001
  const dvgOwnerUserId = "usr-owner-dvg";
  db.prepare(
    `INSERT OR IGNORE INTO users (id, name, email, mobile, password_hash, status)
     VALUES (?, 'Basavaraj Gowda', 'davangere.venues@utsavspace.in', '9844057701', ?, 'active')`
  ).run(dvgOwnerUserId, hashFn("Owner@123"));

  db.prepare(
    `INSERT OR IGNORE INTO user_roles (id, user_id, role) VALUES ('role-owner-dvg', ?, 'owner')`
  ).run(dvgOwnerUserId);

  db.prepare(
    `INSERT OR IGNORE INTO hall_owners (id, user_id, business_name, gst_number, bio, contact_privacy, is_verified)
     VALUES ('own-003', ?, 'Malnad & Davanagere Heritage Venues', '29AABCM5770D1Z8',
       'Trusted local venue operators across Vidyanagar, Shamanur, PJ Extension & PB Road in Davanagere.', 'after_booking', 1)`
  ).run(dvgOwnerUserId);

  const dvgHalls = [
    {
      id: "hall-dvg-1",
      owner_id: "own-001",
      slug: "shivagange-convention-center-davanagere",
      name: "Shivagange Convention Center",
      hall_type: "convention_hall",
      description:
        "One of Davanagere's premier convention landmarks on Old Kundawada Road featuring majestic pillarless interiors, central air conditioning, expansive dining hall, and huge parking for grand weddings and receptions.",
      address_line: "Old Kundawada Road, Vinayaka Badavane, Vinayaka Nagara",
      area: "Vinayaka Nagara",
      pin_code: "577005",
      latitude: 14.4552,
      longitude: 75.9018,
      seating_capacity: 900,
      floating_capacity: 1400,
      parking_capacity: 250,
      area_sqft: 22000,
      contact_phone: "+91 98450 57701",
      contact_email: "bookings@shivagangedvg.in",
      privacy_show_phone: 1,
      is_featured: 1,
      popularity_score: 99,
      photos: [
        ["/images/venues/venue-convention.svg", "Shivagange Convention main auditorium", 1],
        ["/images/venues/venue-stage.svg", "Grand wedding mandap & lighting", 0],
      ],
      facilities: ["fac-ac", "fac-park", "fac-cat", "fac-outcat", "fac-dj", "fac-decor", "fac-dg", "fac-bridal", "fac-led", "fac-wheel"],
      pricing: [
        ["half_day", "Half Day (6 Hours)", 6, 35000, 5000, 3500, 10000, 18, 30],
        ["full_day", "Full Day (12 Hours)", 12, 65000, 4500, 4500, 15000, 18, 30],
        ["one_and_half_day", "1.5 Days (Muhurtham + Eve)", 36, 92000, 4000, 5500, 20000, 18, 35],
        ["two_days", "Two Full Days (48 Hours)", 48, 120000, 3500, 6500, 25000, 18, 35],
      ],
    },
    {
      id: "hall-dvg-2",
      owner_id: "own-003",
      slug: "nidhi-convention-hall-vidyanagar-davanagere",
      name: "Nidhi Convention Hall",
      hall_type: "convention_hall",
      description:
        "Modern air-conditioned convention center near Vidyanagar and Vinayaka Extension with contemporary architectural lighting, separate multi-tier dining area, and 8 AC guest rooms.",
      address_line: "Vinayaka Extension, Near Vidyanagar Main Road",
      area: "Vidyanagar",
      pin_code: "577005",
      latitude: 14.4488,
      longitude: 75.9154,
      seating_capacity: 700,
      floating_capacity: 1100,
      parking_capacity: 180,
      area_sqft: 17500,
      contact_phone: "+91 98440 57702",
      contact_email: "events@nidhiconvention.in",
      privacy_show_phone: 0,
      is_featured: 1,
      popularity_score: 96,
      photos: [
        ["/images/venues/venue-ballroom.svg", "Nidhi Convention main hall", 1],
        ["/images/venues/venue-banquet.svg", "Spacious dining hall setup", 0],
      ],
      facilities: ["fac-ac", "fac-park", "fac-outcat", "fac-decor", "fac-dg", "fac-bridal", "fac-wifi", "fac-wheel"],
      pricing: [
        ["half_day", "Half Day (5 Hours)", 5, 28000, 4000, 3000, 10000, 18, 30],
        ["full_day", "Full Day (12 Hours)", 12, 52000, 3500, 4000, 12000, 18, 30],
        ["one_and_half_day", "1.5 Days (36 Hours)", 36, 74000, 3000, 5000, 15000, 18, 35],
        ["two_days", "Two Full Days (48 Hours)", 48, 96000, 3000, 6000, 20000, 18, 35],
      ],
    },
    {
      id: "hall-dvg-3",
      owner_id: "own-003",
      slug: "sushi-convention-hall-shamanur-davanagere",
      name: "Sushi Convention Hall",
      hall_type: "convention_hall",
      description:
        "Immaculately maintained contemporary convention hall along the Shamanur / Davanagere-Harihar Bypass Road with easy highway connectivity, valet parking, and acoustic excellence.",
      address_line: "Davanagere-Harihar Bypass Road, Shamanur",
      area: "Shamanur Road",
      pin_code: "577004",
      latitude: 14.4622,
      longitude: 75.8951,
      seating_capacity: 650,
      floating_capacity: 1000,
      parking_capacity: 200,
      area_sqft: 16000,
      contact_phone: "+91 98440 57703",
      contact_email: "desk@sushiconvention.in",
      privacy_show_phone: 1,
      is_featured: 1,
      popularity_score: 94,
      photos: [
        ["/images/venues/venue-convention.svg", "Sushi Convention Hall interior", 1],
        ["/images/venues/venue-stage.svg", "Stage & floral decor view", 0],
      ],
      facilities: ["fac-ac", "fac-park", "fac-cat", "fac-outcat", "fac-dj", "fac-decor", "fac-dg", "fac-bridal", "fac-wheel"],
      pricing: [
        ["half_day", "Half Day (5 Hours)", 5, 26000, 3800, 2500, 8000, 18, 30],
        ["full_day", "Full Day (12 Hours)", 12, 48000, 3500, 3500, 12000, 18, 30],
        ["one_and_half_day", "1.5 Days (36 Hours)", 36, 68000, 3000, 4500, 15000, 18, 35],
        ["two_days", "Two Full Days (48 Hours)", 48, 88000, 2800, 5000, 18000, 18, 35],
      ],
    },
    {
      id: "hall-dvg-4",
      owner_id: "own-001",
      slug: "ss-convention-hall-mcc-b-block-davanagere",
      name: "S.S. Convention Hall (SS Mahal)",
      hall_type: "marriage_hall",
      description:
        "Iconic wedding and reception mahal in MCC B Block / Shamanur Road with grand entrance foyer, large stage, dedicated dining wing, and seamless event logistics.",
      address_line: "Shamanur Road, MCC B Block",
      area: "MCC B Block",
      pin_code: "577004",
      latitude: 14.4561,
      longitude: 75.9112,
      seating_capacity: 600,
      floating_capacity: 950,
      parking_capacity: 150,
      area_sqft: 15000,
      contact_phone: "+91 98450 57704",
      contact_email: "ssmahal@utsavspace.in",
      privacy_show_phone: 0,
      is_featured: 1,
      popularity_score: 95,
      photos: [
        ["/images/venues/venue-marriage.svg", "S.S. Convention grand mandap hall", 1],
        ["/images/venues/venue-banquet.svg", "Dining wing setup", 0],
      ],
      facilities: ["fac-ac", "fac-park", "fac-outcat", "fac-decor", "fac-dg", "fac-bridal", "fac-wheel"],
      pricing: [
        ["half_day", "Half Day (5 Hours)", 5, 24000, 3500, 2500, 8000, 18, 30],
        ["full_day", "Full Day (12 Hours)", 12, 45000, 3000, 3500, 10000, 18, 30],
        ["one_and_half_day", "1.5 Days (36 Hours)", 36, 64000, 2800, 4000, 12000, 18, 35],
        ["two_days", "Two Full Days (48 Hours)", 48, 82000, 2500, 5000, 15000, 18, 35],
      ],
    },
    {
      id: "hall-dvg-5",
      owner_id: "own-003",
      slug: "bapuji-bank-samudaya-bhavana-davanagere",
      name: "Bapuji Bank Samudaya Bhavana",
      hall_type: "marriage_hall",
      description:
        "Landmark large-capacity community & marriage hall near Shamanur Road, trusted by families across Davanagere for grand weddings, naming ceremonies, and cultural gatherings.",
      address_line: "Shamanur Main Road, Near Bapuji Layout",
      area: "Shamanur Road",
      pin_code: "577004",
      latitude: 14.4525,
      longitude: 75.9095,
      seating_capacity: 800,
      floating_capacity: 1200,
      parking_capacity: 180,
      area_sqft: 19000,
      contact_phone: "+91 98440 57705",
      contact_email: "bapujisamudaya@utsavspace.in",
      privacy_show_phone: 0,
      is_featured: 0,
      popularity_score: 91,
      photos: [
        ["/images/venues/venue-marriage.svg", "Bapuji Samudaya Bhavana main hall", 1],
      ],
      facilities: ["fac-park", "fac-outcat", "fac-decor", "fac-dg", "fac-bridal", "fac-wheel"],
      pricing: [
        ["half_day", "Half Day (5 Hours)", 5, 20000, 3000, 2000, 7000, 18, 30],
        ["full_day", "Full Day (12 Hours)", 12, 36000, 2800, 3000, 10000, 18, 30],
        ["one_and_half_day", "1.5 Days (36 Hours)", 36, 52000, 2500, 3500, 12000, 18, 30],
        ["two_days", "Two Full Days (48 Hours)", 48, 68000, 2200, 4000, 15000, 18, 35],
      ],
    },
    {
      id: "hall-dvg-6",
      owner_id: "own-003",
      slug: "bapuji-kalyana-mantapa-siddaveerappa-davanagere",
      name: "Bapuji Kalyana Mantapa",
      hall_type: "marriage_hall",
      description:
        "Traditional spacious kalyana mantapa in Siddaveerappa Layout with dedicated homam ventilation, green rooms, and 450-seat dining hall.",
      address_line: "Siddaveerappa Layout, Shamanur",
      area: "Shamanur Road",
      pin_code: "577004",
      latitude: 14.4501,
      longitude: 75.9062,
      seating_capacity: 450,
      floating_capacity: 700,
      parking_capacity: 90,
      area_sqft: 11500,
      contact_phone: "+91 98440 57706",
      contact_email: "bapujikalyana@utsavspace.in",
      privacy_show_phone: 0,
      is_featured: 0,
      popularity_score: 85,
      photos: [
        ["/images/venues/venue-stage.svg", "Traditional kalyana mantapa stage", 1],
      ],
      facilities: ["fac-park", "fac-outcat", "fac-decor", "fac-dg", "fac-bridal"],
      pricing: [
        ["half_day", "Half Day (5 Hours)", 5, 16000, 2500, 1500, 5000, 18, 30],
        ["full_day", "Full Day (12 Hours)", 12, 28000, 2200, 2500, 8000, 18, 30],
        ["one_and_half_day", "1.5 Days (36 Hours)", 36, 40000, 2000, 3000, 10000, 18, 30],
        ["two_days", "Two Full Days (48 Hours)", 48, 52000, 2000, 3500, 12000, 18, 35],
      ],
    },
    {
      id: "hall-dvg-7",
      owner_id: "own-001",
      slug: "sri-siddeshwara-palace-pj-extension-davanagere",
      name: "Sri Siddeshwara Palace",
      hall_type: "banquet_hall",
      description:
        "Luxury air-conditioned banquet palace on Hadadi Road, PJ Extension with warm chandelier lighting, acoustic stage, and tailored in-house or outside catering options.",
      address_line: "Hadadi Road, PJ Extension",
      area: "PJ Extension",
      pin_code: "577002",
      latitude: 14.4648,
      longitude: 75.9195,
      seating_capacity: 300,
      floating_capacity: 480,
      parking_capacity: 75,
      area_sqft: 8200,
      contact_phone: "+91 98450 57707",
      contact_email: "siddeshwarapalace@utsavspace.in",
      privacy_show_phone: 1,
      is_featured: 1,
      popularity_score: 92,
      photos: [
        ["/images/venues/venue-ballroom.svg", "Sri Siddeshwara Palace luxury hall", 1],
        ["/images/venues/venue-banquet.svg", "Banquet table arrangement", 0],
      ],
      facilities: ["fac-ac", "fac-park", "fac-cat", "fac-outcat", "fac-dj", "fac-decor", "fac-dg", "fac-bridal", "fac-wifi"],
      pricing: [
        ["half_day", "Half Day (5 Hours)", 5, 16000, 3000, 1500, 5000, 18, 30],
        ["full_day", "Full Day (12 Hours)", 12, 30000, 2500, 2000, 8000, 18, 30],
        ["one_and_half_day", "1.5 Days (36 Hours)", 36, 42000, 2200, 2500, 10000, 18, 35],
        ["two_days", "Two Full Days (48 Hours)", 48, 55000, 2000, 3000, 12000, 18, 35],
      ],
    },
    {
      id: "hall-dvg-8",
      owner_id: "own-001",
      slug: "mango-hotels-naveen-banquet-pb-road-davanagere",
      name: "Mango Hotels - Naveen Banquet Hall",
      hall_type: "banquet_hall",
      description:
        "Premium hospitality banquet hall on P.B. Road ideal for engagements, corporate conferences, anniversary dinners, and boutique receptions with full hotel catering.",
      address_line: "P.B. Road, Near Shamanur Cross",
      area: "PB Road",
      pin_code: "577004",
      latitude: 14.4586,
      longitude: 75.9255,
      seating_capacity: 180,
      floating_capacity: 280,
      parking_capacity: 65,
      area_sqft: 5200,
      contact_phone: "+91 98450 57708",
      contact_email: "banquets@mangonaveendvg.in",
      privacy_show_phone: 1,
      is_featured: 0,
      popularity_score: 88,
      photos: [
        ["/images/venues/venue-banquet.svg", "Mango Naveen Banquet Hall", 1],
      ],
      facilities: ["fac-ac", "fac-park", "fac-cat", "fac-dj", "fac-dg", "fac-wifi", "fac-led", "fac-wheel", "fac-bar"],
      pricing: [
        ["half_day", "Half Day (4 Hours)", 4, 14000, 2500, 1500, 5000, 18, 30],
        ["full_day", "Full Day (12 Hours)", 12, 26000, 2200, 2000, 7000, 18, 30],
        ["one_and_half_day", "1.5 Days (36 Hours)", 36, 38000, 2000, 2500, 9000, 18, 30],
        ["two_days", "Two Full Days (48 Hours)", 48, 48000, 1800, 3000, 10000, 18, 35],
      ],
    },
    {
      id: "hall-dvg-9",
      owner_id: "own-003",
      slug: "hotel-sai-international-party-hall-davanagere",
      name: "Hotel Sai International Party Hall",
      hall_type: "party_hall",
      description:
        "Centrally located party and banquet space on Davanagere-Harihar Road tailored for birthday parties, baby showers, corporate mixers, and family get-togethers.",
      address_line: "Davanagere-Harihar Road, PB Road",
      area: "PB Road",
      pin_code: "577002",
      latitude: 14.4702,
      longitude: 75.9182,
      seating_capacity: 150,
      floating_capacity: 240,
      parking_capacity: 50,
      area_sqft: 3800,
      contact_phone: "+91 98440 57709",
      contact_email: "events@saiinternationaldvg.in",
      privacy_show_phone: 1,
      is_featured: 0,
      popularity_score: 84,
      photos: [
        ["/images/venues/venue-party.svg", "Sai International Party Hall", 1],
      ],
      facilities: ["fac-ac", "fac-park", "fac-cat", "fac-dj", "fac-dg", "fac-wifi", "fac-led"],
      pricing: [
        ["half_day", "Half Day (4 Hours)", 4, 10000, 2000, 1000, 3000, 18, 25],
        ["full_day", "Full Day (12 Hours)", 12, 18000, 1800, 1500, 5000, 18, 30],
        ["one_and_half_day", "1.5 Days (36 Hours)", 36, 25000, 1600, 2000, 6000, 18, 30],
        ["two_days", "Two Full Days (48 Hours)", 48, 35000, 1500, 2500, 7500, 18, 30],
      ],
    },
    {
      id: "hall-dvg-10",
      owner_id: "own-003",
      slug: "taj-palace-marriage-hall-millath-extension-davanagere",
      name: "Taj Palace Marriage Hall",
      hall_type: "marriage_hall",
      description:
        "Popular spacious wedding palace near RTO Office & Millath Extension offering grand celebration halls, separate dining arrangement, and convenient central-city access.",
      address_line: "Bodhihal Road, Near RTO Office, Millath Extension",
      area: "Millath Extension",
      pin_code: "577001",
      latitude: 14.4745,
      longitude: 75.9312,
      seating_capacity: 500,
      floating_capacity: 800,
      parking_capacity: 110,
      area_sqft: 13000,
      contact_phone: "+91 98440 57710",
      contact_email: "tajpalacedvg@utsavspace.in",
      privacy_show_phone: 0,
      is_featured: 0,
      popularity_score: 89,
      photos: [
        ["/images/venues/venue-marriage.svg", "Taj Palace Marriage Hall", 1],
      ],
      facilities: ["fac-park", "fac-outcat", "fac-decor", "fac-dg", "fac-bridal", "fac-wheel"],
      pricing: [
        ["half_day", "Half Day (5 Hours)", 5, 18000, 2800, 2000, 6000, 18, 30],
        ["full_day", "Full Day (12 Hours)", 12, 32000, 2500, 2500, 8000, 18, 30],
        ["one_and_half_day", "1.5 Days (36 Hours)", 36, 46000, 2200, 3000, 10000, 18, 35],
        ["two_days", "Two Full Days (48 Hours)", 48, 60000, 2000, 3500, 12000, 18, 35],
      ],
    },
    {
      id: "hall-dvg-11",
      owner_id: "own-001",
      slug: "golden-palace-rooftop-party-lounge-davanagere",
      name: "Golden Palace & Rooftop Lounge",
      hall_type: "rooftop_venue",
      description:
        "Stylish evening party hall and open-air terrace near PJ Extension / Budihal Road designed for sangeet nights, cocktail receptions, and milestone birthday celebrations.",
      address_line: "Budihal Road, PJ Extension",
      area: "PJ Extension",
      pin_code: "577002",
      latitude: 14.4675,
      longitude: 75.9234,
      seating_capacity: 140,
      floating_capacity: 220,
      parking_capacity: 40,
      area_sqft: 4000,
      contact_phone: "+91 98450 57711",
      contact_email: "goldenpalace@utsavspace.in",
      privacy_show_phone: 1,
      is_featured: 0,
      popularity_score: 86,
      photos: [
        ["/images/venues/venue-rooftop.svg", "Golden Palace Rooftop Party Lounge", 1],
        ["/images/venues/venue-party.svg", "Evening DJ & lighting floor", 0],
      ],
      facilities: ["fac-park", "fac-cat", "fac-dj", "fac-decor", "fac-dg", "fac-wifi", "fac-bar"],
      pricing: [
        ["half_day", "Half Day (4 Hours)", 4, 11000, 2200, 1200, 4000, 18, 30],
        ["full_day", "Full Day (12 Hours)", 12, 20000, 2000, 1800, 6000, 18, 30],
        ["one_and_half_day", "1.5 Days (36 Hours)", 36, 28000, 1800, 2200, 8000, 18, 30],
        ["two_days", "Two Full Days (48 Hours)", 48, 36000, 1600, 2500, 9000, 18, 35],
      ],
    },
    {
      id: "hall-dvg-12",
      owner_id: "own-003",
      slug: "apoorva-resorts-celebration-lawn-davanagere",
      name: "Apoorva Resorts & Celebration Lawn",
      hall_type: "resort_lawn",
      description:
        "Lush green celebration lawn paired with an indoor banquet pavilion near Baada Cross, P.B. Road. Ideal for open-air wedding receptions, haldi/mehendi functions, and destination retreats.",
      address_line: "Near Baada Cross, P.B. Road",
      area: "PB Road",
      pin_code: "577006",
      latitude: 14.4395,
      longitude: 75.9348,
      seating_capacity: 450,
      floating_capacity: 750,
      parking_capacity: 160,
      area_sqft: 20000,
      contact_phone: "+91 98440 57712",
      contact_email: "events@apoorvaresortsdvg.in",
      privacy_show_phone: 1,
      is_featured: 1,
      popularity_score: 93,
      photos: [
        ["/images/venues/venue-lawn.svg", "Apoorva Resorts green celebration lawn", 1],
        ["/images/venues/venue-stage.svg", "Open-air floral stage", 0],
      ],
      facilities: ["fac-ac", "fac-park", "fac-cat", "fac-outcat", "fac-dj", "fac-decor", "fac-dg", "fac-bridal", "fac-bar"],
      pricing: [
        ["half_day", "Half Day (6 Hours)", 6, 25000, 4000, 3000, 10000, 18, 30],
        ["full_day", "Full Day (12 Hours)", 12, 46000, 3500, 4000, 12000, 18, 30],
        ["one_and_half_day", "1.5 Days (36 Hours)", 36, 66000, 3000, 5000, 15000, 18, 35],
        ["two_days", "Two Full Days (48 Hours)", 48, 86000, 2800, 6000, 20000, 18, 35],
      ],
    },
    {
      id: "hall-dvg-13",
      owner_id: "own-003",
      slug: "sudha-veerendra-patil-samudaya-bhavan-davanagere",
      name: "Sudha Veerendra Patil Samudaya Bhavan",
      hall_type: "party_hall",
      description:
        "Spacious and budget-friendly community celebration hall near BIET College on Shamanur Road, featuring large seating, clean dining rooms, and easy access from Vidyanagar.",
      address_line: "Near BIET College, Shamanur Road",
      area: "Shamanur Road",
      pin_code: "577004",
      latitude: 14.4465,
      longitude: 75.9081,
      seating_capacity: 350,
      floating_capacity: 550,
      parking_capacity: 85,
      area_sqft: 9800,
      contact_phone: "+91 98440 57713",
      contact_email: "svpbhavan@utsavspace.in",
      privacy_show_phone: 0,
      is_featured: 0,
      popularity_score: 83,
      photos: [
        ["/images/venues/venue-party.svg", "Sudha Veerendra Patil Samudaya Bhavan", 1],
      ],
      facilities: ["fac-park", "fac-outcat", "fac-decor", "fac-dg", "fac-bridal", "fac-wheel"],
      pricing: [
        ["half_day", "Half Day (5 Hours)", 5, 12000, 2200, 1500, 4000, 18, 25],
        ["full_day", "Full Day (12 Hours)", 12, 22000, 2000, 2000, 6000, 18, 30],
        ["one_and_half_day", "1.5 Days (36 Hours)", 36, 32000, 1800, 2500, 8000, 18, 30],
        ["two_days", "Two Full Days (48 Hours)", 48, 42000, 1600, 3000, 10000, 18, 30],
      ],
    },
    {
      id: "hall-dvg-14",
      owner_id: "own-003",
      slug: "sri-guru-bakkeshwara-wedding-hall-vidyanagar-davanagere",
      name: "Sri Guru Bakkeshwara Wedding Hall",
      hall_type: "marriage_hall",
      description:
        "Clean, well-managed wedding and engagement hall in Vidyanagar offering comfortable seating, hygienic kitchen & dining hall, and transparent package pricing.",
      address_line: "Vidyanagar Main Road, Near Bapuji Dental College",
      area: "Vidyanagar",
      pin_code: "577005",
      latitude: 14.4512,
      longitude: 75.9188,
      seating_capacity: 320,
      floating_capacity: 500,
      parking_capacity: 70,
      area_sqft: 9000,
      contact_phone: "+91 98440 57714",
      contact_email: "bakkeshwarahall@utsavspace.in",
      privacy_show_phone: 0,
      is_featured: 0,
      popularity_score: 82,
      photos: [
        ["/images/venues/venue-marriage.svg", "Sri Guru Bakkeshwara Wedding Hall", 1],
      ],
      facilities: ["fac-park", "fac-outcat", "fac-decor", "fac-dg", "fac-bridal"],
      pricing: [
        ["half_day", "Half Day (5 Hours)", 5, 13000, 2200, 1500, 5000, 18, 30],
        ["full_day", "Full Day (12 Hours)", 12, 24000, 2000, 2000, 7000, 18, 30],
        ["one_and_half_day", "1.5 Days (36 Hours)", 36, 34000, 1800, 2500, 8000, 18, 30],
        ["two_days", "Two Full Days (48 Hours)", 48, 45000, 1600, 3000, 10000, 18, 35],
      ],
    },
  ];

  const insertHall = db.prepare(`
    INSERT OR IGNORE INTO halls (
      id, owner_id, slug, name, hall_type, description, address_line, area, city, state, pin_code,
      latitude, longitude, google_maps_url, seating_capacity, floating_capacity, parking_capacity, area_sqft,
      contact_phone, contact_email, privacy_show_phone, cancellation_policy, house_rules,
      approval_status, is_verified, is_featured, popularity_score
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Davanagere', 'Karnataka', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'approved', 1, ?, ?)
  `);

  const insertPhoto = db.prepare(
    `INSERT OR IGNORE INTO hall_photos (id, hall_id, url, media_type, caption, is_cover, sort_order) VALUES (?, ?, ?, 'image', ?, ?, ?)`
  );
  const insertHallFac = db.prepare(
    `INSERT OR IGNORE INTO hall_facilities (hall_id, facility_id) VALUES (?, ?)`
  );
  const insertPricing = db.prepare(`
    INSERT OR IGNORE INTO pricing (
      id, hall_id, slot_type, label, duration_hours, base_price, extra_hour_price,
      cleaning_fee, security_deposit, tax_percent, advance_percent, is_active
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);

  for (const h of dvgHalls) {
    const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${h.latitude},${h.longitude}`;
    insertHall.run(
      h.id,
      h.owner_id,
      h.slug,
      h.name,
      h.hall_type,
      h.description,
      h.address_line,
      h.area,
      h.pin_code,
      h.latitude,
      h.longitude,
      mapsUrl,
      h.seating_capacity,
      h.floating_capacity,
      h.parking_capacity,
      h.area_sqft,
      h.contact_phone,
      h.contact_email,
      h.privacy_show_phone,
      "Free cancellation up to 7 days before the event. 50% advance retained within 7 days.",
      "Music must adhere to local 10:30 PM norms. Traditional ceremonies and custom decor supported.",
      h.is_featured,
      h.popularity_score
    );

    h.photos.forEach((p, idx) => {
      insertPhoto.run(`photo-${h.id}-${idx + 1}`, h.id, p[0] as string, p[1] as string, p[2] as number, idx);
    });
    for (const fid of h.facilities) {
      insertHallFac.run(h.id, fid);
    }
    h.pricing.forEach((pr, idx) => {
      insertPricing.run(
        `price-${h.id}-${idx + 1}`,
        h.id,
        pr[0] as string,
        pr[1] as string,
        pr[2] as number,
        pr[3] as number,
        pr[4] as number,
        pr[5] as number,
        pr[6] as number,
        pr[7] as number,
        pr[8] as number
      );
    });
  }

  // Add a sample verified review for Shivagange Convention Center & Sri Siddeshwara Palace
  const existingRevCheck = db.prepare("SELECT id FROM reviews WHERE id = 'rev-dvg-1'").get();
  if (!existingRevCheck) {
    db.prepare(`
      INSERT OR IGNORE INTO bookings (
        id, booking_code, hall_id, customer_id, pricing_id, slot_type,
        start_datetime, end_datetime, duration_hours, guest_count, event_type,
        base_amount, additional_charges, security_deposit, tax_amount, total_amount,
        advance_amount, balance_amount, status, owner_notes
      ) VALUES (
        'bkg-dvg-past-1', 'UV-2026-5771', 'hall-dvg-1', 'usr-cust-002', 'price-hall-dvg-1-2', 'full_day',
        datetime('now', '-20 days'), datetime('now', '-20 days', '+12 hours'), 12, 750, 'Wedding Reception',
        65000, 4500, 15000, 12510, 97010, 24603, 72407, 'completed', 'Grand reception completed smoothly.'
      )
    `).run();

    db.prepare(`
      INSERT OR IGNORE INTO reviews (id, hall_id, booking_id, customer_id, rating, title, comment, owner_reply, moderation_status)
      VALUES (
        'rev-dvg-1', 'hall-dvg-1', 'bkg-dvg-past-1', 'usr-cust-002', 5,
        'Best convention center in Davanagere for large weddings',
        'Hosted 800 guests effortlessly. Huge parking off Kundawada Road, strong AC, and very clean dining hall.',
        'Thank you Rohan! Glad your family reception was memorable.', 'published'
      )
    `).run();
  }
}
