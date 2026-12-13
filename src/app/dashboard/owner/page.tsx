"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  BarChart3,
  Building2,
  Calendar,
  CalendarOff,
  Check,
  CheckCircle2,
  CreditCard,
  Edit3,
  ImagePlus,
  Plus,
  Settings,
  Star,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { AvailabilityCalendar } from "@/components/AvailabilityCalendar";
import { OsmMap } from "@/components/OsmMap";
import type { CalendarSlotItem } from "@/lib/availability";
import { formatINR, HALL_TYPE_LABELS } from "@/lib/pricing";
import type { BookingRecord, Facility, HallSummary, PricingPlan, ReviewRecord, SlotType } from "@/lib/types";

type OwnerTab =
  | "halls"
  | "add_hall"
  | "edit_hall"
  | "availability"
  | "requests"
  | "confirmed"
  | "revenue"
  | "reviews"
  | "settings";

export default function OwnerDashboardPage() {
  const { user, loading: authLoading, refreshUser, refreshNotifications } = useAuth();
  const [tab, setTab] = useState<OwnerTab>("halls");

  const [halls, setHalls] = useState<HallSummary[]>([]);
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [loading, setLoading] = useState(true);

  // Selected hall for Availability / Editing
  const [selectedHallId, setSelectedHallId] = useState<string>("");
  const [calendarSlots, setCalendarSlots] = useState<CalendarSlotItem[]>([]);

  // Block Dates form
  const [blockStart, setBlockStart] = useState(() => new Date(Date.now() + 86400000).toISOString().split("T")[0]);
  const [blockEnd, setBlockEnd] = useState(() => new Date(Date.now() + 86400000).toISOString().split("T")[0]);
  const [blockType, setBlockType] = useState<"maintenance" | "personal" | "offline_booking">("maintenance");
  const [blockReason, setBlockReason] = useState("");

  // Add / Edit Hall form state
  const [editModeHallId, setEditModeHallId] = useState<string | null>(null);
  const [hallName, setHallName] = useState("");
  const [hallType, setHallType] = useState("party_hall");
  const [description, setDescription] = useState("");
  const [addressLine, setAddressLine] = useState("");
  const [area, setArea] = useState("");
  const [city, setCity] = useState("Bengaluru");
  const [stateName, setStateName] = useState("Karnataka");
  const [pinCode, setPinCode] = useState("560038");
  const [lat, setLat] = useState(12.9716);
  const [lng, setLng] = useState(77.5946);
  const [seatingCap, setSeatingCap] = useState(200);
  const [floatingCap, setFloatingCap] = useState(320);
  const [parkingCap, setParkingCap] = useState(40);
  const [areaSqft, setAreaSqft] = useState(5000);
  const [contactPhone, setContactPhone] = useState("");
  const [privacyShowPhone, setPrivacyShowPhone] = useState(false);
  const [selectedFacilityIds, setSelectedFacilityIds] = useState<string[]>([]);
  const [uploadedMedia, setUploadedMedia] = useState<{ url: string; media_type: "image" | "video"; caption: string }[]>([
    { url: "/images/venues/venue-ballroom.svg", media_type: "image", caption: "Main Venue View" },
  ]);
  const [pricingRows, setPricingRows] = useState<
    { slot_type: SlotType; label: string; duration_hours: number; base_price: number; cleaning_fee: number; security_deposit: number; tax_percent: number; advance_percent: number; is_active: boolean }[]
  >([
    { slot_type: "half_day", label: "Half Day (5 Hours)", duration_hours: 5, base_price: 10000, cleaning_fee: 1500, security_deposit: 5000, tax_percent: 18, advance_percent: 30, is_active: true },
    { slot_type: "full_day", label: "Full Day (12 Hours)", duration_hours: 12, base_price: 18000, cleaning_fee: 2000, security_deposit: 7000, tax_percent: 18, advance_percent: 30, is_active: true },
    { slot_type: "one_and_half_day", label: "1.5 Days (36 Hours)", duration_hours: 36, base_price: 25000, cleaning_fee: 2500, security_deposit: 9000, tax_percent: 18, advance_percent: 35, is_active: true },
    { slot_type: "two_days", label: "Two Full Days (48 Hours)", duration_hours: 48, base_price: 35000, cleaning_fee: 3000, security_deposit: 10000, tax_percent: 18, advance_percent: 35, is_active: true },
  ]);
  const [formMsg, setFormMsg] = useState<string | null>(null);

  // Settings form
  const [bizName, setBizName] = useState("");
  const [gstNumber, setGstNumber] = useState("");
  const [bio, setBio] = useState("");
  const [contactPrivacy, setContactPrivacy] = useState<"public" | "masked" | "after_booking">("after_booking");
  const [settingsSaved, setSettingsSaved] = useState(false);

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [hRes, bRes, rRes, mRes] = await Promise.all([
        fetch("/api/halls?mine=true", { cache: "no-store" }),
        fetch("/api/bookings?scope=owner", { cache: "no-store" }),
        fetch("/api/reviews?owner=true", { cache: "no-store" }),
        fetch("/api/meta", { cache: "no-store" }),
      ]);
      const hData = await hRes.json();
      const bData = await bRes.json();
      const rData = await rRes.json();
      const mData = await mRes.json();

      setHalls(hData.halls || []);
      setBookings(bData.bookings || []);
      setReviews(rData.reviews || []);
      setFacilities(mData.facilities || []);
      if (hData.halls?.[0]?.id) {
        setSelectedHallId((prev) => prev || hData.halls[0].id);
      }
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (user?.owner_profile) {
      setBizName(user.owner_profile.business_name);
      setGstNumber(user.owner_profile.gst_number || "");
      setBio(user.owner_profile.bio || "");
      setContactPrivacy(user.owner_profile.contact_privacy);
      setContactPhone(user.mobile);
      loadData();
    }
  }, [user, loadData]);

  const loadCalendar = useCallback(async (hallId: string) => {
    if (!hallId) return;
    const res = await fetch(`/api/halls/${hallId}/availability`, { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setCalendarSlots(d.calendar || []);
    }
  }, []);

  useEffect(() => {
    if (selectedHallId) loadCalendar(selectedHallId);
  }, [selectedHallId, loadCalendar]);

  const startEditHall = async (hallId: string) => {
    const res = await fetch(`/api/halls/${hallId}`, { cache: "no-store" });
    const data = await res.json();
    const h = data.hall;
    if (!h) return;
    setEditModeHallId(h.id);
    setHallName(h.name);
    setHallType(h.hall_type);
    setDescription(h.description);
    setAddressLine(h.address_line);
    setArea(h.area);
    setCity(h.city);
    setStateName(h.state);
    setPinCode(h.pin_code);
    setLat(h.latitude);
    setLng(h.longitude);
    setSeatingCap(h.seating_capacity);
    setFloatingCap(h.floating_capacity);
    setParkingCap(h.parking_capacity);
    setAreaSqft(h.area_sqft || 4000);
    setContactPhone(h.contact_phone || user?.mobile || "");
    setPrivacyShowPhone(Boolean(h.privacy_show_phone));
    setSelectedFacilityIds((h.facilities || []).map((f: Facility) => f.id));
    setUploadedMedia(
      (h.photos || []).map((p: { url: string; media_type: "image" | "video"; caption: string | null }) => ({
        url: p.url,
        media_type: p.media_type,
        caption: p.caption || h.name,
      }))
    );
    if (h.pricing?.length > 0) {
      setPricingRows(
        h.pricing.map((p: PricingPlan) => ({
          slot_type: p.slot_type,
          label: p.label,
          duration_hours: p.duration_hours,
          base_price: p.base_price,
          cleaning_fee: p.cleaning_fee,
          security_deposit: p.security_deposit,
          tax_percent: p.tax_percent,
          advance_percent: p.advance_percent,
          is_active: p.is_active,
        }))
      );
    }
    setFormMsg(null);
    setTab("edit_hall");
  };

  const resetAddHallForm = () => {
    setEditModeHallId(null);
    setHallName("");
    setHallType("party_hall");
    setDescription("");
    setAddressLine("");
    setArea("");
    setSeatingCap(200);
    setFloatingCap(300);
    setUploadedMedia([{ url: "/images/venues/venue-party.svg", media_type: "image", caption: "Main Hall" }]);
    setFormMsg(null);
    setTab("add_hall");
  };

  const handleUploadMedia = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/upload", { method: "POST", body: fd });
    const data = await res.json();
    if (res.ok && data.url) {
      setUploadedMedia((prev) => [
        ...prev,
        { url: data.url, media_type: data.media_type, caption: file.name },
      ]);
    } else {
      alert(data.error || "Upload failed");
    }
  };

  const handleSaveHall = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormMsg(null);

    const payload = {
      name: hallName,
      hall_type: hallType,
      description,
      address_line: addressLine,
      area,
      city,
      state: stateName,
      pin_code: pinCode,
      latitude: lat,
      longitude: lng,
      seating_capacity: Number(seatingCap),
      floating_capacity: Number(floatingCap),
      parking_capacity: Number(parkingCap),
      area_sqft: Number(areaSqft),
      contact_phone: contactPhone,
      privacy_show_phone: privacyShowPhone,
      facility_ids: selectedFacilityIds,
      photos: uploadedMedia.map((m, idx) => ({ ...m, is_cover: idx === 0 })),
      pricing: pricingRows,
    };

    const isEdit = Boolean(editModeHallId);
    const res = await fetch(isEdit ? `/api/halls/${editModeHallId}` : "/api/halls", {
      method: isEdit ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      setFormMsg(data.error || "Failed to save hall.");
      return;
    }
    await loadData();
    await refreshNotifications();
    setFormMsg(
      isEdit
        ? "Hall details, photos & pricing updated!"
        : "Hall submitted! It will go live once approved by an Admin."
    );
    setTab("halls");
  };

  const handleBlockDates = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedHallId) return;
    const res = await fetch(`/api/halls/${selectedHallId}/availability`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        start_datetime: `${blockStart}T00:00:00`,
        end_datetime: `${blockEnd}T23:59:59`,
        block_type: blockType,
        reason: blockReason || `${blockType} block`,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      alert(data.error || "Could not block dates");
      return;
    }
    setBlockReason("");
    setCalendarSlots(data.calendar || []);
  };

  const handleRemoveBlock = async (blockId: string) => {
    const res = await fetch(`/api/halls/${selectedHallId}/availability?blockId=${blockId}`, {
      method: "DELETE",
    });
    if (res.ok) {
      const data = await res.json();
      setCalendarSlots(data.calendar || []);
    }
  };

  const handleBookingAction = async (bookingId: string, action: "confirm" | "reject" | "complete") => {
    const ownerNotes =
      action === "reject" ? prompt("Reason for declining (optional):") || "Slot unavailable" : undefined;
    const res = await fetch(`/api/bookings/${bookingId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, owner_notes: ownerNotes }),
    });
    const data = await res.json();
    if (!res.ok) {
      alert(data.error || "Action failed");
      return;
    }
    await loadData();
    await refreshNotifications();
    if (selectedHallId) loadCalendar(selectedHallId);
  };

  const handleRecordPayment = async (booking: BookingRecord) => {
    const amtStr = prompt(`Record payment amount in ₹ (Total: ${booking.total_amount}):`, String(booking.advance_amount));
    if (!amtStr) return;
    const amount = Number(amtStr);
    if (!amount || amount <= 0) return;
    const payType = prompt("Payment type: advance | balance | deposit | full", "advance") || "advance";
    const method = prompt("Method: upi_manual | bank_transfer | cash", "upi_manual") || "upi_manual";
    const ref = prompt("Transaction reference (optional):", `TXN-${Date.now().toString().slice(-6)}`) || "";

    const res = await fetch(`/api/bookings/${booking.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "record_payment",
        amount,
        payment_type: payType,
        payment_method: method,
        transaction_ref: ref,
      }),
    });
    if (res.ok) {
      await loadData();
    } else {
      const d = await res.json();
      alert(d.error || "Failed to record payment");
    }
  };

  const handleReplyReview = async (reviewId: string) => {
    const reply = prompt("Enter your reply to this customer review:");
    if (!reply) return;
    const res = await fetch("/api/reviews", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ review_id: reviewId, action: "reply", owner_reply: reply }),
    });
    if (res.ok) await loadData();
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsSaved(false);
    const res = await fetch("/api/auth/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        business_name: bizName,
        gst_number: gstNumber,
        bio,
        contact_privacy: contactPrivacy,
      }),
    });
    if (res.ok) {
      setSettingsSaved(true);
      await refreshUser();
    }
  };

  if (authLoading) {
    return <div className="mx-auto max-w-7xl px-4 py-12 text-sm text-zinc-500">Loading owner dashboard...</div>;
  }

  if (!user || (!user.roles.includes("owner") && !user.roles.includes("admin"))) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-zinc-900">Hall Owner Access Required</h1>
        <p className="mt-2 text-sm text-zinc-500">Sign in with an Owner account to list halls and manage bookings.</p>
        <Link href="/auth?mode=register&role=owner" className="mt-4 inline-block rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-bold text-white">
          Owner Sign In / Register →
        </Link>
      </div>
    );
  }

  const pendingRequests = bookings.filter((b) => b.status === "pending");
  const activeConfirmed = bookings.filter((b) => ["confirmed", "completed", "cancelled", "rejected"].includes(b.status));
  const totalRevenue = bookings
    .filter((b) => ["confirmed", "completed"].includes(b.status))
    .reduce((acc, b) => acc + Number(b.total_amount), 0);
  const collectedRevenue = bookings.reduce(
    (acc, b) =>
      acc +
      (b.payments || [])
        .filter((p) => p.payment_status === "paid")
        .reduce((s, p) => s + Number(p.amount), 0),
    0
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-zinc-200 pb-6 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold text-zinc-900">Owner &amp; Manager Dashboard</h1>
          <p className="text-sm text-zinc-500">
            {user.owner_profile?.business_name} • Manage halls, flexible slot pricing, calendar &amp; bookings
          </p>
        </div>
        <button
          type="button"
          onClick={resetAddHallForm}
          className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-rose-700 self-start"
        >
          <Plus className="h-4 w-4" /> Add New Hall
        </button>
      </div>

      {/* Navigation Tabs */}
      <div className="mt-6 flex flex-wrap gap-2">
        {[
          { id: "halls", label: `My Halls (${halls.length})`, icon: Building2 },
          { id: "add_hall", label: "Add New Hall", icon: Plus },
          { id: "availability", label: "Availability Calendar", icon: Calendar },
          { id: "requests", label: `Booking Requests (${pendingRequests.length})`, icon: CalendarOff },
          { id: "confirmed", label: `All Bookings (${activeConfirmed.length})`, icon: CheckCircle2 },
          { id: "revenue", label: "Revenue Summary", icon: BarChart3 },
          { id: "reviews", label: `Reviews (${reviews.length})`, icon: Star },
          { id: "settings", label: "Profile & Privacy", icon: Settings },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => (t.id === "add_hall" ? resetAddHallForm() : setTab(t.id as OwnerTab))}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                tab === t.id || (tab === "edit_hall" && t.id === "halls")
                  ? "bg-zinc-900 text-white"
                  : "border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {formMsg && (
        <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
          {formMsg}
        </div>
      )}

      {/* MY HALLS */}
      {tab === "halls" && (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {loading ? (
            <p className="text-sm text-zinc-500">Loading your halls...</p>
          ) : halls.length === 0 ? (
            <div className="col-span-full rounded-2xl border border-dashed border-zinc-300 bg-white p-10 text-center">
              <p className="font-bold text-zinc-900">You haven&apos;t listed any halls yet</p>
              <button
                type="button"
                onClick={resetAddHallForm}
                className="mt-3 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white"
              >
                + Add Your First Hall
              </button>
            </div>
          ) : (
            halls.map((h) => (
              <div key={h.id} className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm flex flex-col">
                <div className="relative h-44 bg-zinc-900">
                  <img src={h.cover_photo} alt={h.name} className="h-full w-full object-cover" />
                  <span
                    className={`absolute right-3 top-3 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                      h.approval_status === "approved"
                        ? "bg-emerald-600 text-white"
                        : h.approval_status === "pending"
                          ? "bg-amber-500 text-white"
                          : "bg-rose-600 text-white"
                    }`}
                  >
                    {h.approval_status}
                  </span>
                </div>
                <div className="p-4 flex-1 flex flex-col">
                  <h3 className="font-bold text-zinc-900">{h.name}</h3>
                  <p className="text-xs text-zinc-500">
                    {HALL_TYPE_LABELS[h.hall_type]} • {h.area}, {h.city}
                  </p>
                  <p className="mt-2 text-xs text-zinc-700">
                    Capacity: {h.seating_capacity}/{h.floating_capacity} • Starts {formatINR(h.min_price)}
                  </p>
                  <div className="mt-auto pt-4 flex gap-2">
                    <button
                      type="button"
                      onClick={() => startEditHall(h.id)}
                      className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-zinc-200 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
                    >
                      <Edit3 className="h-3.5 w-3.5" /> Edit &amp; Pricing
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedHallId(h.id);
                        setTab("availability");
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-zinc-900 py-2 text-xs font-semibold text-white hover:bg-zinc-800"
                    >
                      <Calendar className="h-3.5 w-3.5" /> Calendar
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* ADD / EDIT HALL */}
      {(tab === "add_hall" || tab === "edit_hall") && (
        <form onSubmit={handleSaveHall} className="mt-6 space-y-6 rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between border-b border-zinc-100 pb-4">
            <h2 className="text-lg font-bold text-zinc-900">
              {editModeHallId ? "Manage Hall Details, Photos & Pricing" : "Register a New Party / Convention Hall"}
            </h2>
            <button type="button" onClick={() => setTab("halls")} className="text-xs font-semibold text-zinc-500 hover:text-zinc-900">
              Cancel
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold text-zinc-700">Hall Name</label>
              <input required type="text" value={hallName} onChange={(e) => setHallName(e.target.value)} className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs font-semibold text-zinc-700">Category</label>
              <select value={hallType} onChange={(e) => setHallType(e.target.value)} className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm">
                {Object.entries(HALL_TYPE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-zinc-700">Description</label>
            <textarea required rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm" />
          </div>

          <div className="grid gap-4 sm:grid-cols-4">
            <div className="sm:col-span-2">
              <label className="text-xs font-semibold text-zinc-700">Street Address</label>
              <input required type="text" value={addressLine} onChange={(e) => setAddressLine(e.target.value)} className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs font-semibold text-zinc-700">Area / Locality</label>
              <input required type="text" value={area} onChange={(e) => setArea(e.target.value)} className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs font-semibold text-zinc-700">PIN Code</label>
              <input required type="text" value={pinCode} onChange={(e) => setPinCode(e.target.value)} className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm" />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-4">
            <div>
              <label className="text-xs font-semibold text-zinc-700">City</label>
              <input required type="text" value={city} onChange={(e) => setCity(e.target.value)} className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs font-semibold text-zinc-700">State</label>
              <input required type="text" value={stateName} onChange={(e) => setStateName(e.target.value)} className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs font-semibold text-zinc-700">Latitude</label>
              <input type="number" step="0.00001" value={lat} onChange={(e) => setLat(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs font-semibold text-zinc-700">Longitude</label>
              <input type="number" step="0.00001" value={lng} onChange={(e) => setLng(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm" />
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-xs font-semibold text-zinc-700">Click Map to Pin Exact Venue Location</p>
            <OsmMap
              height="240px"
              zoom={12}
              selectable
              onSelectCoords={(newLat, newLng) => {
                setLat(newLat);
                setLng(newLng);
              }}
              markers={[{ id: "pin", name: hallName || "Selected Location", area, city, latitude: lat, longitude: lng }]}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-4">
            <div>
              <label className="text-xs font-semibold text-zinc-700">Seating Capacity</label>
              <input required type="number" min={10} value={seatingCap} onChange={(e) => setSeatingCap(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs font-semibold text-zinc-700">Floating Capacity</label>
              <input required type="number" min={10} value={floatingCap} onChange={(e) => setFloatingCap(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs font-semibold text-zinc-700">Parking Capacity</label>
              <input type="number" min={0} value={parkingCap} onChange={(e) => setParkingCap(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs font-semibold text-zinc-700">Area (sq.ft)</label>
              <input type="number" min={200} value={areaSqft} onChange={(e) => setAreaSqft(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm" />
            </div>
          </div>

          {/* Facilities */}
          <div>
            <label className="text-xs font-bold text-zinc-700">Facilities &amp; Amenities</label>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {facilities.map((f) => (
                <label key={f.id} className="flex items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedFacilityIds.includes(f.id)}
                    onChange={() =>
                      setSelectedFacilityIds((prev) =>
                        prev.includes(f.id) ? prev.filter((id) => id !== f.id) : [...prev, f.id]
                      )
                    }
                  />
                  {f.name}
                </label>
              ))}
            </div>
          </div>

          {/* Photos & Videos */}
          <div>
            <label className="text-xs font-bold text-zinc-700">Photos &amp; Videos (Max 10 MB each)</label>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              {uploadedMedia.map((m, idx) => (
                <div key={idx} className="relative h-24 w-32 overflow-hidden rounded-xl border border-zinc-200 bg-zinc-900">
                  {m.media_type === "video" ? (
                    <video src={m.url} className="h-full w-full object-cover" />
                  ) : (
                    <img src={m.url} alt={m.caption} className="h-full w-full object-cover" />
                  )}
                  <button
                    type="button"
                    onClick={() => setUploadedMedia((prev) => prev.filter((_, i) => i !== idx))}
                    className="absolute right-1 top-1 rounded-full bg-black/70 p-1 text-white hover:bg-rose-600"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
              <label className="flex h-24 w-36 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-zinc-300 bg-zinc-50 text-xs font-semibold text-zinc-600 hover:bg-zinc-100">
                <ImagePlus className="h-5 w-5 text-rose-600" />
                Upload Photo/Video
                <input type="file" accept="image/*,video/mp4,video/webm" onChange={handleUploadMedia} className="hidden" />
              </label>
            </div>
          </div>

          {/* Pricing Slots */}
          <div>
            <label className="text-xs font-bold text-zinc-700">Configurable Booking Slots &amp; Pricing (₹)</label>
            <div className="mt-2 space-y-2.5">
              {pricingRows.map((pr, idx) => (
                <div key={pr.slot_type} className="grid gap-2 rounded-2xl border border-zinc-200 bg-zinc-50 p-3 sm:grid-cols-6 items-center">
                  <div className="sm:col-span-2">
                    <p className="text-xs font-bold text-zinc-900">{pr.label}</p>
                    <label className="flex items-center gap-1.5 text-[11px] text-zinc-600 mt-1">
                      <input
                        type="checkbox"
                        checked={pr.is_active}
                        onChange={(e) => {
                          const copy = [...pricingRows];
                          copy[idx].is_active = e.target.checked;
                          setPricingRows(copy);
                        }}
                      />
                      Active slot
                    </label>
                  </div>
                  <div>
                    <label className="text-[10px] text-zinc-500">Duration (hrs)</label>
                    <input
                      type="number"
                      value={pr.duration_hours}
                      onChange={(e) => {
                        const copy = [...pricingRows];
                        copy[idx].duration_hours = Number(e.target.value);
                        setPricingRows(copy);
                      }}
                      className="w-full rounded-lg border border-zinc-200 bg-white px-2 py-1 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-zinc-500">Base Price (₹)</label>
                    <input
                      type="number"
                      value={pr.base_price}
                      onChange={(e) => {
                        const copy = [...pricingRows];
                        copy[idx].base_price = Number(e.target.value);
                        setPricingRows(copy);
                      }}
                      className="w-full rounded-lg border border-zinc-200 bg-white px-2 py-1 text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-zinc-500">Cleaning (₹)</label>
                    <input
                      type="number"
                      value={pr.cleaning_fee}
                      onChange={(e) => {
                        const copy = [...pricingRows];
                        copy[idx].cleaning_fee = Number(e.target.value);
                        setPricingRows(copy);
                      }}
                      className="w-full rounded-lg border border-zinc-200 bg-white px-2 py-1 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-zinc-500">Deposit (₹)</label>
                    <input
                      type="number"
                      value={pr.security_deposit}
                      onChange={(e) => {
                        const copy = [...pricingRows];
                        copy[idx].security_deposit = Number(e.target.value);
                        setPricingRows(copy);
                      }}
                      className="w-full rounded-lg border border-zinc-200 bg-white px-2 py-1 text-xs"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <button type="submit" className="rounded-xl bg-rose-600 px-6 py-3 text-sm font-bold text-white shadow hover:bg-rose-700">
            {editModeHallId ? "Save Changes" : "Submit Hall for Approval"}
          </button>
        </form>
      )}

      {/* AVAILABILITY CALENDAR */}
      {tab === "availability" && (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
              <label className="text-xs font-bold text-zinc-700">Select Hall</label>
              <select
                value={selectedHallId}
                onChange={(e) => setSelectedHallId(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm"
              >
                {halls.map((h) => (
                  <option key={h.id} value={h.id}>{h.name} ({h.city})</option>
                ))}
              </select>

              <form onSubmit={handleBlockDates} className="mt-5 space-y-3 border-t border-zinc-100 pt-4">
                <h3 className="text-sm font-bold text-zinc-900">Block Dates (Maintenance / Personal / Offline)</h3>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs text-zinc-600">From Date</label>
                    <input type="date" required value={blockStart} onChange={(e) => setBlockStart(e.target.value)} className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs" />
                  </div>
                  <div>
                    <label className="text-xs text-zinc-600">To Date</label>
                    <input type="date" required value={blockEnd} min={blockStart} onChange={(e) => setBlockEnd(e.target.value)} className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs" />
                  </div>
                </div>
                <div>
                  <label className="text-xs text-zinc-600">Block Type</label>
                  <select value={blockType} onChange={(e) => setBlockType(e.target.value as "maintenance" | "personal" | "offline_booking")} className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs">
                    <option value="maintenance">Maintenance / Renovation</option>
                    <option value="personal">Personal / Family Use</option>
                    <option value="offline_booking">Offline Walk-in Booking</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs text-zinc-600">Reason / Note</label>
                  <input type="text" value={blockReason} onChange={(e) => setBlockReason(e.target.value)} placeholder="e.g. Painting & AC servicing" className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs" />
                </div>
                <button type="submit" className="w-full rounded-xl bg-zinc-900 py-2.5 text-xs font-bold text-white hover:bg-zinc-800">
                  Block Selected Dates
                </button>
              </form>
            </div>

            <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
              <h3 className="text-sm font-bold text-zinc-900 mb-3">Active Blocked Dates</h3>
              <div className="space-y-2">
                {calendarSlots.filter((s) => s.kind === "blocked").length === 0 ? (
                  <p className="text-xs text-zinc-500">No dates manually blocked.</p>
                ) : (
                  calendarSlots
                    .filter((s) => s.kind === "blocked")
                    .map((b) => (
                      <div key={b.id} className="flex items-center justify-between rounded-xl bg-zinc-50 p-3 text-xs">
                        <div>
                          <p className="font-semibold text-zinc-900">{b.title}</p>
                          <p className="text-zinc-500">
                            {new Date(b.start_datetime).toLocaleDateString("en-IN")} → {new Date(b.end_datetime).toLocaleDateString("en-IN")}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveBlock(b.id)}
                          className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                          title="Unblock dates"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))
                )}
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <AvailabilityCalendar slots={calendarSlots} />
          </div>
        </div>
      )}

      {/* BOOKING REQUESTS */}
      {tab === "requests" && (
        <div className="mt-6 space-y-4">
          {pendingRequests.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-10 text-center text-sm text-zinc-500">
              No pending booking requests right now.
            </div>
          ) : (
            pendingRequests.map((b) => (
              <div key={b.id} className="flex flex-col gap-4 rounded-2xl border border-amber-200 bg-white p-5 shadow-sm md:flex-row md:items-center md:justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-zinc-500">{b.booking_code}</span>
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">PENDING APPROVAL</span>
                  </div>
                  <h3 className="mt-1 font-bold text-zinc-900">{b.hall_name} — {b.event_type}</h3>
                  <p className="text-xs text-zinc-600">
                    Customer: <strong>{b.customer_name}</strong> ({b.customer_mobile} • {b.customer_email}) • {b.guest_count} guests
                  </p>
                  <p className="mt-1 text-xs font-medium text-zinc-700">
                    {new Date(b.start_datetime).toLocaleString("en-IN")} → {new Date(b.end_datetime).toLocaleString("en-IN")}
                  </p>
                  {b.special_requests && <p className="mt-1 text-xs text-zinc-500">Notes: {b.special_requests}</p>}
                </div>

                <div className="flex flex-col items-start gap-2 md:items-end">
                  <p className="text-lg font-extrabold text-zinc-900">{formatINR(b.total_amount)}</p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleBookingAction(b.id, "confirm")}
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                    >
                      <Check className="h-3.5 w-3.5" /> Accept &amp; Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() => handleBookingAction(b.id, "reject")}
                      className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
                    >
                      <X className="h-3.5 w-3.5" /> Reject
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* CONFIRMED / COMPLETED / CANCELLED BOOKINGS */}
      {tab === "confirmed" && (
        <div className="mt-6 space-y-4">
          {activeConfirmed.map((b) => {
            const paid = (b.payments || [])
              .filter((p) => p.payment_status === "paid")
              .reduce((acc, p) => acc + Number(p.amount), 0);
            return (
              <div key={b.id} className="flex flex-col gap-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm md:flex-row md:items-center md:justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-zinc-500">{b.booking_code}</span>
                    <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11px] font-bold uppercase text-zinc-800">{b.status}</span>
                  </div>
                  <h3 className="mt-1 font-bold text-zinc-900">{b.hall_name} • {b.customer_name}</h3>
                  <p className="text-xs text-zinc-600">
                    {new Date(b.start_datetime).toLocaleString("en-IN")} → {new Date(b.end_datetime).toLocaleString("en-IN")} ({b.guest_count} guests)
                  </p>
                  <p className="mt-1 text-xs text-zinc-500">
                    Total: {formatINR(b.total_amount)} • Paid: <strong className="text-emerald-700">{formatINR(paid)}</strong> • Due: {formatINR(Math.max(0, b.total_amount - paid))}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {b.status === "confirmed" && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleRecordPayment(b)}
                        className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-50"
                      >
                        <CreditCard className="h-3.5 w-3.5" /> Record Payment
                      </button>
                      <button
                        type="button"
                        onClick={() => handleBookingAction(b.id, "complete")}
                        className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                      >
                        Mark Completed
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* REVENUE SUMMARY */}
      {tab === "revenue" && (
        <div className="mt-6 space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-semibold text-zinc-500">Confirmed &amp; Completed Booking Value</p>
              <p className="mt-1 text-2xl font-extrabold text-zinc-900">{formatINR(totalRevenue)}</p>
            </div>
            <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-semibold text-zinc-500">Collected Payments (Advance + Balance)</p>
              <p className="mt-1 text-2xl font-extrabold text-emerald-700">{formatINR(collectedRevenue)}</p>
            </div>
            <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-semibold text-zinc-500">Outstanding Balance &amp; Deposits</p>
              <p className="mt-1 text-2xl font-extrabold text-rose-700">{formatINR(Math.max(0, totalRevenue - collectedRevenue))}</p>
            </div>
          </div>
        </div>
      )}

      {/* CUSTOMER REVIEWS */}
      {tab === "reviews" && (
        <div className="mt-6 space-y-3">
          {reviews.length === 0 ? (
            <p className="text-sm text-zinc-500">No customer reviews yet.</p>
          ) : (
            reviews.map((r) => (
              <div key={r.id} className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-bold text-zinc-900">{r.hall_name}</span>
                    <span className="ml-2 text-xs text-zinc-500">by {r.customer_name}</span>
                  </div>
                  <span className="rounded-lg bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">{r.rating} ★</span>
                </div>
                <p className="mt-1.5 text-xs text-zinc-700">{r.comment}</p>
                {r.owner_reply ? (
                  <p className="mt-2 rounded-xl bg-rose-50 p-2.5 text-xs text-zinc-700">
                    <strong className="text-rose-700">Your Reply:</strong> {r.owner_reply}
                  </p>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleReplyReview(r.id)}
                    className="mt-2 text-xs font-semibold text-rose-600 hover:underline"
                  >
                    Reply to Review →
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* SETTINGS */}
      {tab === "settings" && (
        <form onSubmit={handleSaveSettings} className="mt-6 max-w-xl rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-zinc-900">Owner Business &amp; Contact Privacy Settings</h2>
          <div>
            <label className="text-xs font-semibold text-zinc-700">Business / Group Name</label>
            <input type="text" required value={bizName} onChange={(e) => setBizName(e.target.value)} className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="text-xs font-semibold text-zinc-700">GSTIN (Optional)</label>
            <input type="text" value={gstNumber} onChange={(e) => setGstNumber(e.target.value)} className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="text-xs font-semibold text-zinc-700">Phone Number Privacy Control</label>
            <select value={contactPrivacy} onChange={(e) => setContactPrivacy(e.target.value as "public" | "masked" | "after_booking")} className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm">
              <option value="after_booking">Show full phone only after confirmed booking (Recommended)</option>
              <option value="masked">Always mask phone number</option>
              <option value="public">Show phone number publicly on listing</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-zinc-700">About Business</label>
            <textarea rows={3} value={bio} onChange={(e) => setBio(e.target.value)} className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm" />
          </div>
          {settingsSaved && (
            <p className="text-xs font-semibold text-emerald-700">Settings saved successfully!</p>
          )}
          <button type="submit" className="rounded-xl bg-rose-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-rose-700">
            Save Settings
          </button>
        </form>
      )}
    </div>
  );
}
