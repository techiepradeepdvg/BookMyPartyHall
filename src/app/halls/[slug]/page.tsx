"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertTriangle,
  Calendar,
  Car,
  CheckCircle2,
  Clock,
  Flag,
  Lock,
  Mail,
  MapPin,
  Maximize2,
  Phone,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
  XCircle,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { AvailabilityCalendar } from "@/components/AvailabilityCalendar";
import { OsmMap } from "@/components/OsmMap";
import type { CalendarSlotItem } from "@/lib/availability";
import { formatINR, HALL_TYPE_LABELS, SLOT_TYPE_DEFAULTS } from "@/lib/pricing";
import type { HallPhoto, PriceBreakdown, ReviewRecord, SlotType } from "@/lib/types";

interface HallDetailData {
  id: string;
  slug: string;
  name: string;
  hall_type: string;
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
  contact_unlocked: boolean;
  owner_business_name: string;
  owner_bio: string | null;
  cancellation_policy: string;
  house_rules: string | null;
  is_verified: boolean;
  avg_rating: number;
  review_count: number;
  photos: HallPhoto[];
  facilities: { id: string; slug: string; name: string }[];
  pricing: {
    id: string;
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
  }[];
  reviews: ReviewRecord[];
}

export default function HallDetailsPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const { user, refreshNotifications } = useAuth();

  const [hall, setHall] = useState<HallDetailData | null>(null);
  const [calendar, setCalendar] = useState<CalendarSlotItem[]>([]);
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const [loading, setLoading] = useState(true);

  // Booking form state
  const tomorrow = useMemo(() => {
    const d = new Date(Date.now() + 2 * 86400000);
    return d.toISOString().split("T")[0];
  }, []);

  const [slotType, setSlotType] = useState<SlotType>("half_day");
  const [startDate, setStartDate] = useState(tomorrow);
  const [startTime, setStartTime] = useState("10:00");
  const [customEndDate, setCustomEndDate] = useState(tomorrow);
  const [customEndTime, setCustomEndTime] = useState("18:00");
  const [guestCount, setGuestCount] = useState(100);
  const [eventType, setEventType] = useState("Birthday / Anniversary Party");
  const [specialRequests, setSpecialRequests] = useState("");

  const [availCheck, setAvailCheck] = useState<{
    available: boolean;
    reason?: string;
    pendingRequestCount: number;
  } | null>(null);
  const [priceBreakdown, setPriceBreakdown] = useState<PriceBreakdown | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [bookingMessage, setBookingMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const loadHall = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/halls/${params.slug}`, { cache: "no-store" });
      if (!res.ok) {
        setHall(null);
        return;
      }
      const data = await res.json();
      setHall(data.hall);
      setCalendar(data.calendar || []);
      if (data.hall?.seating_capacity) {
        setGuestCount(Math.min(100, data.hall.seating_capacity));
      }
    } finally {
      setLoading(false);
    }
  }, [params.slug]);

  useEffect(() => {
    loadHall();
  }, [loadHall]);

  const computedRange = useMemo(() => {
    if (!hall) return null;
    const startLocal = new Date(`${startDate}T${startTime}:00`);
    if (Number.isNaN(startLocal.getTime())) return null;

    if (slotType === "custom") {
      const endLocal = new Date(`${customEndDate}T${customEndTime}:00`);
      if (Number.isNaN(endLocal.getTime())) return null;
      return { startIso: startLocal.toISOString(), endIso: endLocal.toISOString() };
    }

    const matched = hall.pricing.find((p) => p.slot_type === slotType);
    const hours = matched?.duration_hours || SLOT_TYPE_DEFAULTS[slotType].defaultHours;
    const endLocal = new Date(startLocal.getTime() + hours * 3600000);
    return { startIso: startLocal.toISOString(), endIso: endLocal.toISOString() };
  }, [hall, slotType, startDate, startTime, customEndDate, customEndTime]);

  useEffect(() => {
    if (!hall || !computedRange) return;
    const controller = new AbortController();
    const qs = new URLSearchParams({
      start: computedRange.startIso,
      end: computedRange.endIso,
      slotType,
    });
    fetch(`/api/halls/${hall.id}/availability?${qs.toString()}`, { signal: controller.signal })
      .then((r) => r.json())
      .then((d) => {
        if (d.availability) setAvailCheck(d.availability);
        if (d.priceBreakdown) setPriceBreakdown(d.priceBreakdown);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [hall, computedRange, slotType]);

  const handleBookingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hall || !computedRange) return;
    if (!user) {
      router.push(`/auth?next=/halls/${hall.slug}`);
      return;
    }

    setSubmitting(true);
    setBookingMessage(null);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hall_id: hall.id,
          slot_type: slotType,
          start_datetime: computedRange.startIso,
          end_datetime: computedRange.endIso,
          guest_count: Number(guestCount),
          event_type: eventType,
          special_requests: specialRequests,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBookingMessage({ type: "err", text: data.error || "Could not submit booking request." });
        return;
      }
      setBookingMessage({
        type: "ok",
        text: `Booking request ${data.booking_code} submitted! Awaiting owner confirmation.`,
      });
      await refreshNotifications();
      await loadHall();
    } finally {
      setSubmitting(false);
    }
  };

  const handleReportReview = async (reviewId: string) => {
    if (!user) {
      router.push(`/auth?next=/halls/${hall?.slug}`);
      return;
    }
    const reason = prompt("Why are you reporting this review? (e.g., Fake review, Spam, Abusive)");
    if (!reason) return;
    const res = await fetch("/api/reviews", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ review_id: reviewId, action: "report", report_reason: reason }),
    });
    if (res.ok) {
      alert("Thank you. Our admin moderation team has flagged this review for inspection.");
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="h-96 animate-pulse rounded-3xl bg-zinc-200" />
      </div>
    );
  }

  if (!hall) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-zinc-900">Venue Not Found</h1>
        <p className="mt-2 text-sm text-zinc-500">This hall may have been moved or removed.</p>
        <Link href="/halls" className="mt-5 inline-block rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white">
          Browse All Halls
        </Link>
      </div>
    );
  }

  const activePhoto = hall.photos[activePhotoIdx] || hall.photos[0];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      {/* Breadcrumb */}
      <div className="mb-4 flex items-center gap-2 text-xs text-zinc-500">
        <Link href="/" className="hover:text-rose-600">Home</Link>
        <span>/</span>
        <Link href="/halls" className="hover:text-rose-600">Halls</Link>
        <span>/</span>
        <Link href={`/halls?city=${encodeURIComponent(hall.city)}`} className="hover:text-rose-600">{hall.city}</Link>
        <span>/</span>
        <span className="font-medium text-zinc-800 truncate">{hall.name}</span>
      </div>

      {/* Main Split Grid */}
      <div className="grid gap-8 lg:grid-cols-12">
        {/* Left Column: Gallery, Info, Map, Reviews */}
        <div className="space-y-8 lg:col-span-7 xl:col-span-8">
          {/* Gallery */}
          <div className="overflow-hidden rounded-3xl border border-zinc-200 bg-white shadow-sm">
            <div className="relative aspect-[16/9] bg-zinc-950">
              {activePhoto?.media_type === "video" ? (
                <video src={activePhoto.url} controls className="h-full w-full object-cover" />
              ) : (
                <img
                  src={activePhoto?.url || "/images/venues/venue-ballroom.svg"}
                  alt={activePhoto?.caption || hall.name}
                  className="h-full w-full object-cover"
                />
              )}
              <div className="absolute left-4 top-4 flex flex-wrap gap-2">
                <span className="rounded-full bg-black/70 px-3 py-1 text-xs font-semibold text-white backdrop-blur-sm">
                  {HALL_TYPE_LABELS[hall.hall_type] || hall.hall_type}
                </span>
                {hall.is_verified && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3 py-1 text-xs font-semibold text-white">
                    <ShieldCheck className="h-3.5 w-3.5" /> Verified Property
                  </span>
                )}
              </div>
            </div>
            {hall.photos.length > 1 && (
              <div className="flex gap-2 overflow-x-auto p-3 bg-zinc-50">
                {hall.photos.map((p, idx) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setActivePhotoIdx(idx)}
                    className={`relative h-16 w-24 shrink-0 overflow-hidden rounded-xl border-2 transition ${
                      idx === activePhotoIdx ? "border-rose-600" : "border-transparent opacity-75 hover:opacity-100"
                    }`}
                  >
                    {p.media_type === "video" ? (
                      <div className="flex h-full w-full items-center justify-center bg-zinc-900 text-[10px] font-bold text-white">
                        VIDEO
                      </div>
                    ) : (
                      <img src={p.url} alt={p.caption || ""} className="h-full w-full object-cover" />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Title & Highlights */}
          <div className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h1 className="text-2xl font-extrabold text-zinc-900 sm:text-3xl">{hall.name}</h1>
                <p className="mt-1.5 flex items-center gap-1.5 text-sm text-zinc-600">
                  <MapPin className="h-4 w-4 text-rose-600 shrink-0" />
                  {hall.address_line}, {hall.area}, {hall.city}, {hall.state} — {hall.pin_code}
                </p>
              </div>
              <div className="flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2">
                <Star className="h-5 w-5 fill-amber-500 text-amber-500" />
                <div>
                  <p className="text-sm font-extrabold text-amber-900">
                    {hall.avg_rating > 0 ? hall.avg_rating.toFixed(1) : "New"}
                  </p>
                  <p className="text-[11px] text-amber-700">{hall.review_count} review{hall.review_count === 1 ? "" : "s"}</p>
                </div>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-2xl bg-zinc-50 p-3.5 border border-zinc-100">
                <Users className="h-4 w-4 text-rose-600 mb-1" />
                <p className="text-xs text-zinc-500">Seating</p>
                <p className="text-sm font-bold text-zinc-900">{hall.seating_capacity} Guests</p>
              </div>
              <div className="rounded-2xl bg-zinc-50 p-3.5 border border-zinc-100">
                <Sparkles className="h-4 w-4 text-rose-600 mb-1" />
                <p className="text-xs text-zinc-500">Floating</p>
                <p className="text-sm font-bold text-zinc-900">{hall.floating_capacity} Guests</p>
              </div>
              <div className="rounded-2xl bg-zinc-50 p-3.5 border border-zinc-100">
                <Car className="h-4 w-4 text-rose-600 mb-1" />
                <p className="text-xs text-zinc-500">Parking</p>
                <p className="text-sm font-bold text-zinc-900">{hall.parking_capacity} Vehicles</p>
              </div>
              <div className="rounded-2xl bg-zinc-50 p-3.5 border border-zinc-100">
                <Maximize2 className="h-4 w-4 text-rose-600 mb-1" />
                <p className="text-xs text-zinc-500">Hall Area</p>
                <p className="text-sm font-bold text-zinc-900">
                  {hall.area_sqft ? `${hall.area_sqft.toLocaleString("en-IN")} sq.ft` : "Spacious"}
                </p>
              </div>
            </div>

            <div className="mt-6 border-t border-zinc-100 pt-5">
              <h2 className="text-base font-bold text-zinc-900">About This Venue</h2>
              <p className="mt-2 text-sm leading-relaxed text-zinc-600">{hall.description}</p>
            </div>

            {/* Facilities */}
            <div className="mt-6 border-t border-zinc-100 pt-5">
              <h2 className="text-base font-bold text-zinc-900">Facilities &amp; Amenities</h2>
              <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {hall.facilities.map((f) => (
                  <div
                    key={f.id}
                    className="flex items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-medium text-zinc-800"
                  >
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    {f.name}
                  </div>
                ))}
              </div>
            </div>

            {/* Slot Pricing Table */}
            <div className="mt-6 border-t border-zinc-100 pt-5">
              <h2 className="text-base font-bold text-zinc-900">Configured Slot Packages</h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {hall.pricing.filter((p) => p.is_active).map((p) => (
                  <div
                    key={p.id}
                    className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4 flex items-center justify-between"
                  >
                    <div>
                      <p className="text-sm font-bold text-zinc-900">{p.label}</p>
                      <p className="text-xs text-zinc-500">
                        {p.duration_hours} hrs • Deposit {formatINR(p.security_deposit)} • Tax {p.tax_percent}%
                      </p>
                    </div>
                    <p className="text-base font-extrabold text-rose-700">{formatINR(p.base_price)}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Policies & Owner Contact */}
            <div className="mt-6 grid gap-4 border-t border-zinc-100 pt-5 sm:grid-cols-2">
              <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-700">Cancellation Policy</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-600">{hall.cancellation_policy}</p>
                {hall.house_rules && (
                  <>
                    <h4 className="mt-3 text-xs font-bold uppercase tracking-wider text-zinc-700">House Rules</h4>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-600">{hall.house_rules}</p>
                  </>
                )}
              </div>

              <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-700">Venue Manager &amp; Contact</h3>
                <p className="mt-1.5 text-sm font-bold text-zinc-900">{hall.owner_business_name}</p>
                {hall.owner_bio && <p className="mt-1 text-xs text-zinc-600">{hall.owner_bio}</p>}

                <div className="mt-3 space-y-1.5 text-xs">
                  <div className="flex items-center gap-2 text-zinc-700">
                    <Phone className="h-3.5 w-3.5 text-rose-600" />
                    <span>{hall.contact_phone || "Hidden"}</span>
                    {!hall.contact_unlocked && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-zinc-200 px-2 py-0.5 text-[10px] font-medium text-zinc-700">
                        <Lock className="h-2.5 w-2.5" /> Unlocks on confirmation
                      </span>
                    )}
                  </div>
                  {hall.contact_email && (
                    <div className="flex items-center gap-2 text-zinc-700">
                      <Mail className="h-3.5 w-3.5 text-rose-600" />
                      <span>{hall.contact_email}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* OpenStreetMap */}
          <div className="space-y-3">
            <h2 className="text-lg font-bold text-zinc-900">Venue Location Map</h2>
            <OsmMap
              height="340px"
              zoom={14}
              markers={[
                {
                  id: hall.id,
                  name: hall.name,
                  area: hall.area,
                  city: hall.city,
                  latitude: hall.latitude,
                  longitude: hall.longitude,
                },
              ]}
            />
          </div>

          {/* Reviews */}
          <div className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-zinc-900">Verified Customer Reviews</h2>
                <p className="text-xs text-zinc-500">Only customers with completed bookings can review</p>
              </div>
              <Link
                href="/dashboard/customer?tab=reviews"
                className="text-xs font-semibold text-rose-600 hover:underline"
              >
                Write a review →
              </Link>
            </div>

            {hall.reviews.length === 0 ? (
              <p className="mt-4 text-sm text-zinc-500">No reviews yet. Be the first host to celebrate and review this venue!</p>
            ) : (
              <div className="mt-4 space-y-4">
                {hall.reviews.map((rev) => (
                  <div key={rev.id} className="rounded-2xl border border-zinc-100 bg-zinc-50 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-zinc-900">{rev.customer_name}</span>
                          <span className="inline-flex items-center gap-0.5 rounded-md bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">
                            {rev.rating} ★
                          </span>
                        </div>
                        {rev.title && <p className="mt-1 text-sm font-semibold text-zinc-800">{rev.title}</p>}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleReportReview(rev.id)}
                        className="inline-flex items-center gap-1 text-[11px] text-zinc-400 hover:text-rose-600"
                        title="Report inappropriate or fake review"
                      >
                        <Flag className="h-3 w-3" /> Report
                      </button>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-zinc-600">{rev.comment}</p>
                    {rev.photos && rev.photos.length > 0 && (
                      <div className="mt-3 flex gap-2">
                        {rev.photos.map((url, i) => (
                          <img key={i} src={url} alt="Review upload" className="h-16 w-20 rounded-lg object-cover border border-zinc-200" />
                        ))}
                      </div>
                    )}
                    {rev.owner_reply && (
                      <div className="mt-3 rounded-xl border border-rose-100 bg-white p-3 text-xs">
                        <span className="font-bold text-rose-700">Owner Response: </span>
                        <span className="text-zinc-700">{rev.owner_reply}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Sticky Flexible Booking & Availability Panel */}
        <div className="lg:col-span-5 xl:col-span-4 space-y-6">
          <div className="sticky top-20 space-y-5">
            <form
              onSubmit={handleBookingSubmit}
              className="rounded-3xl border border-zinc-200 bg-white p-5 shadow-lg"
            >
              <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
                <div>
                  <h2 className="text-lg font-extrabold text-zinc-900">Book This Venue</h2>
                  <p className="text-xs text-zinc-500">Flexible slots with instant overlap validation</p>
                </div>
                <Clock className="h-5 w-5 text-rose-600" />
              </div>

              {/* Duration Selector */}
              <div className="mt-4">
                <label className="text-xs font-bold text-zinc-700">1. Select Duration Package</label>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {(["half_day", "full_day", "one_and_half_day", "two_days", "custom"] as SlotType[]).map((st) => {
                    const plan = hall.pricing.find((p) => p.slot_type === st && p.is_active);
                    const label = plan ? plan.label.split("(")[0].trim() : SLOT_TYPE_DEFAULTS[st].label;
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setSlotType(st)}
                        className={`rounded-xl border p-2.5 text-left transition ${
                          slotType === st
                            ? "border-rose-600 bg-rose-50 text-rose-900 ring-1 ring-rose-600"
                            : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
                        } ${st === "custom" ? "col-span-2" : ""}`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold">{label}</span>
                          {plan && (
                            <span className="text-xs font-extrabold text-rose-700">
                              {formatINR(plan.base_price)}
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-zinc-500 mt-0.5">
                          {plan ? `${plan.duration_hours} hours` : "Pick custom start & end"}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Date & Time Pickers */}
              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-xs font-semibold text-zinc-700">Start Date</label>
                  <input
                    type="date"
                    required
                    value={startDate}
                    min={new Date().toISOString().split("T")[0]}
                    onChange={(e) => {
                      setStartDate(e.target.value);
                      if (e.target.value > customEndDate) setCustomEndDate(e.target.value);
                    }}
                    className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-900"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-zinc-700">Start Time</label>
                  <input
                    type="time"
                    required
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-900"
                  />
                </div>
              </div>

              {slotType === "custom" && (
                <div className="mt-3 grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-xs font-semibold text-zinc-700">End Date</label>
                    <input
                      type="date"
                      required
                      value={customEndDate}
                      min={startDate}
                      onChange={(e) => setCustomEndDate(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-900"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-zinc-700">End Time</label>
                    <input
                      type="time"
                      required
                      value={customEndTime}
                      onChange={(e) => setCustomEndTime(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-900"
                    />
                  </div>
                </div>
              )}

              {/* Real-Time Availability Banner */}
              {availCheck && (
                <div
                  className={`mt-4 rounded-xl border p-3 text-xs ${
                    availCheck.available
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-rose-200 bg-rose-50 text-rose-800"
                  }`}
                >
                  <div className="flex items-start gap-2">
                    {availCheck.available ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
                    ) : (
                      <XCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
                    )}
                    <div>
                      <p className="font-bold">
                        {availCheck.available
                          ? "Slot Available! No confirmed conflicts."
                          : availCheck.reason || "Slot is unavailable."}
                      </p>
                      {availCheck.available && availCheck.pendingRequestCount > 0 && (
                        <p className="mt-0.5 flex items-center gap-1 text-amber-700">
                          <AlertTriangle className="h-3 w-3" />
                          {availCheck.pendingRequestCount} pending request(s) also overlap this slot.
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Event Details */}
              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-xs font-semibold text-zinc-700">
                    Guests (Max {hall.floating_capacity})
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={hall.floating_capacity}
                    value={guestCount}
                    onChange={(e) => setGuestCount(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-900"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-zinc-700">Event Type</label>
                  <input
                    type="text"
                    required
                    value={eventType}
                    onChange={(e) => setEventType(e.target.value)}
                    placeholder="Wedding, Birthday..."
                    className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-900"
                  />
                </div>
              </div>

              <div className="mt-3">
                <label className="text-xs font-semibold text-zinc-700">Special Requests (Optional)</label>
                <textarea
                  rows={2}
                  value={specialRequests}
                  onChange={(e) => setSpecialRequests(e.target.value)}
                  placeholder="Stage layout, catering timing, extra chairs..."
                  className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-900"
                />
              </div>

              {/* Automatic Price Breakdown */}
              {priceBreakdown && (
                <div className="mt-4 rounded-2xl border border-zinc-200 bg-zinc-50 p-3.5 text-xs space-y-1.5">
                  <div className="flex justify-between text-zinc-700">
                    <span>{priceBreakdown.label} ({priceBreakdown.durationHours}h)</span>
                    <span className="font-semibold">{formatINR(priceBreakdown.baseAmount)}</span>
                  </div>
                  {priceBreakdown.additionalCharges > 0 && (
                    <div className="flex justify-between text-zinc-600">
                      <span>Cleaning &amp; Extra Hour Charges</span>
                      <span>{formatINR(priceBreakdown.additionalCharges)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-zinc-600">
                    <span>GST ({priceBreakdown.taxPercent}%)</span>
                    <span>{formatINR(priceBreakdown.taxAmount)}</span>
                  </div>
                  <div className="flex justify-between text-zinc-600">
                    <span>Security Deposit (Refundable)</span>
                    <span>{formatINR(priceBreakdown.securityDeposit)}</span>
                  </div>
                  <div className="flex justify-between border-t border-zinc-200 pt-2 text-sm font-extrabold text-zinc-900">
                    <span>Total Booking Amount</span>
                    <span className="text-rose-700">{formatINR(priceBreakdown.totalAmount)}</span>
                  </div>
                  <div className="flex justify-between text-[11px] text-zinc-500">
                    <span>Advance on confirmation ({priceBreakdown.advancePercent}%)</span>
                    <span>{formatINR(priceBreakdown.advanceAmount)}</span>
                  </div>
                  <div className="flex justify-between text-[11px] text-zinc-500">
                    <span>Balance + Deposit due at venue</span>
                    <span>{formatINR(priceBreakdown.balanceAmount)}</span>
                  </div>
                </div>
              )}

              {bookingMessage && (
                <div
                  className={`mt-3 rounded-xl p-3 text-xs font-medium ${
                    bookingMessage.type === "ok"
                      ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                      : "bg-rose-50 text-rose-800 border border-rose-200"
                  }`}
                >
                  {bookingMessage.text}
                  {bookingMessage.type === "ok" && (
                    <Link href="/dashboard/customer" className="ml-2 font-bold underline">
                      View in Dashboard →
                    </Link>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || (availCheck ? !availCheck.available : false)}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-3 text-sm font-bold text-white shadow-md transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:bg-zinc-300"
              >
                <Calendar className="h-4 w-4" />
                {!user
                  ? "Sign In to Request Booking"
                  : submitting
                    ? "Submitting Request..."
                    : "Submit Booking Request"}
              </button>
              <p className="mt-2 text-center text-[11px] text-zinc-500">
                No online payment required now. Owner confirms slot before advance settlement.
              </p>
            </form>

            <AvailabilityCalendar
              slots={calendar}
              selectedDate={startDate}
              onSelectDate={(d) => {
                setStartDate(d);
                if (d > customEndDate) setCustomEndDate(d);
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
