export type UserRole = "customer" | "owner" | "admin";

export type HallType =
  | "party_hall"
  | "convention_hall"
  | "marriage_hall"
  | "banquet_hall"
  | "rooftop_venue"
  | "resort_lawn";

export type ApprovalStatus = "pending" | "approved" | "rejected" | "suspended";

export type SlotType =
  | "half_day"
  | "full_day"
  | "one_and_half_day"
  | "two_days"
  | "custom";

export type BookingStatus =
  | "pending"
  | "confirmed"
  | "rejected"
  | "cancelled"
  | "completed";

export type BlockType = "maintenance" | "personal" | "offline_booking";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  mobile: string;
  avatar_url: string | null;
  status: "active" | "suspended";
  roles: UserRole[];
  owner_profile?: {
    id: string;
    business_name: string;
    gst_number: string | null;
    bio: string | null;
    contact_privacy: "public" | "masked" | "after_booking";
    is_verified: boolean;
  } | null;
}

export interface HallPhoto {
  id: string;
  hall_id: string;
  url: string;
  media_type: "image" | "video";
  caption: string | null;
  is_cover: boolean;
  sort_order: number;
}

export interface Facility {
  id: string;
  slug: string;
  name: string;
  icon: string;
  category: string;
}

export interface PricingPlan {
  id: string;
  hall_id: string;
  slot_type: SlotType;
  label: string;
  duration_hours: number;
  base_price: number;
  extra_hour_price: number;
  cleaning_fee: number;
  security_deposit: number;
  tax_percent: number;
  advance_percent: number;
  is_active: boolean;
}

export interface AvailabilityBlock {
  id: string;
  hall_id: string;
  start_datetime: string;
  end_datetime: string;
  block_type: BlockType;
  reason: string | null;
  created_by: string | null;
  created_at: string;
}

export interface HallSummary {
  id: string;
  owner_id: string;
  slug: string;
  name: string;
  hall_type: HallType;
  description: string;
  address_line: string;
  area: string;
  city: string;
  state: string;
  pin_code: string;
  latitude: number;
  longitude: number;
  google_maps_url: string | null;
  seating_capacity: number;
  floating_capacity: number;
  parking_capacity: number;
  area_sqft: number | null;
  contact_phone: string | null;
  contact_email: string | null;
  privacy_show_phone: boolean;
  cancellation_policy: string;
  house_rules: string | null;
  approval_status: ApprovalStatus;
  rejection_reason: string | null;
  is_verified: boolean;
  is_featured: boolean;
  popularity_score: number;
  created_at: string;
  cover_photo: string;
  min_price: number;
  avg_rating: number;
  review_count: number;
  facilities: Facility[];
  pricing: PricingPlan[];
  owner_business_name?: string;
  owner_privacy?: "public" | "masked" | "after_booking";
}

export interface BookingRecord {
  id: string;
  booking_code: string;
  hall_id: string;
  hall_name?: string;
  hall_slug?: string;
  hall_city?: string;
  hall_area?: string;
  hall_cover?: string;
  customer_id: string;
  customer_name?: string;
  customer_email?: string;
  customer_mobile?: string;
  pricing_id: string | null;
  slot_type: SlotType;
  start_datetime: string;
  end_datetime: string;
  duration_hours: number;
  guest_count: number;
  event_type: string;
  special_requests: string | null;
  base_amount: number;
  additional_charges: number;
  security_deposit: number;
  tax_amount: number;
  total_amount: number;
  advance_amount: number;
  balance_amount: number;
  status: BookingStatus;
  cancellation_reason: string | null;
  owner_notes: string | null;
  created_at: string;
  updated_at: string;
  payments?: PaymentRecord[];
}

export interface PaymentRecord {
  id: string;
  booking_id: string;
  payment_type: "advance" | "balance" | "deposit" | "refund" | "full";
  amount: number;
  payment_method: "offline_pending" | "upi_manual" | "bank_transfer" | "cash" | "online_gateway";
  payment_status: "pending" | "paid" | "refunded" | "failed";
  transaction_ref: string | null;
  paid_at: string | null;
  notes: string | null;
  created_at: string;
}

export interface ReviewRecord {
  id: string;
  hall_id: string;
  hall_name?: string;
  hall_slug?: string;
  booking_id: string;
  customer_id: string;
  customer_name?: string;
  rating: number;
  title: string | null;
  comment: string;
  photos: string[];
  owner_reply: string | null;
  owner_replied_at: string | null;
  is_reported: boolean;
  report_reason: string | null;
  moderation_status: "published" | "flagged" | "removed";
  created_at: string;
}

export interface NotificationRecord {
  id: string;
  user_id: string;
  type: string;
  title: string;
  message: string;
  link: string | null;
  is_read: boolean;
  email_sent: boolean;
  created_at: string;
}

export interface PriceBreakdown {
  slotType: SlotType;
  label: string;
  durationHours: number;
  baseAmount: number;
  extraHours: number;
  extraHourAmount: number;
  cleaningFee: number;
  additionalCharges: number;
  securityDeposit: number;
  taxPercent: number;
  taxAmount: number;
  totalAmount: number;
  advancePercent: number;
  advanceAmount: number;
  balanceAmount: number;
}
