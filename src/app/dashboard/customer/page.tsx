"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Bell,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  History,
  MessageSquarePlus,
  Star,
  Upload,
  User,
  XCircle,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { formatINR } from "@/lib/pricing";
import type { BookingRecord, ReviewRecord } from "@/lib/types";

type Tab = "bookings" | "upcoming" | "history" | "cancelled" | "reviews" | "notifications" | "profile";

function CustomerDashboardContent() {
  const { user, loading: authLoading, notifications, markNotificationRead, refreshUser } = useAuth();
  const searchParams = useSearchParams();
  const initialTab = (searchParams.get("tab") as Tab) || "bookings";

  const [tab, setTab] = useState<Tab>(initialTab);
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [eligibleBookings, setEligibleBookings] = useState<
    { id: string; booking_code: string; hall_id: string; hall_name: string; start_datetime: string }[]
  >([]);
  const [loading, setLoading] = useState(true);

  // Review form state
  const [reviewBookingId, setReviewBookingId] = useState("");
  const [rating, setRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState("");
  const [reviewComment, setReviewComment] = useState("");
  const [reviewPhotos, setReviewPhotos] = useState<string[]>([]);
  const [reviewFeedback, setReviewFeedback] = useState<string | null>(null);

  // Profile form state
  const [profileName, setProfileName] = useState("");
  const [profileMobile, setProfileMobile] = useState("");
  const [profileSaved, setProfileSaved] = useState(false);

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [bRes, rRes] = await Promise.all([
        fetch("/api/bookings?scope=customer", { cache: "no-store" }),
        fetch("/api/reviews?mine=true", { cache: "no-store" }),
      ]);
      const bData = await bRes.json();
      const rData = await rRes.json();
      setBookings(bData.bookings || []);
      setReviews(rData.reviews || []);
      setEligibleBookings(rData.eligibleBookings || []);
      if (rData.eligibleBookings?.[0]?.id) {
        setReviewBookingId((prev) => prev || rData.eligibleBookings[0].id);
      }
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      setProfileName(user.name);
      setProfileMobile(user.mobile);
      loadData();
    }
  }, [user, loadData]);

  const handleCancelBooking = async (bookingId: string) => {
    const reason = prompt("Please enter your cancellation reason:");
    if (!reason) return;
    const res = await fetch(`/api/bookings/${bookingId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "cancel", cancellation_reason: reason }),
    });
    if (res.ok) {
      await loadData();
    } else {
      const d = await res.json();
      alert(d.error || "Could not cancel booking");
    }
  };

  const handleUploadReviewPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/upload", { method: "POST", body: fd });
    const data = await res.json();
    if (res.ok && data.url) {
      setReviewPhotos((prev) => [...prev, data.url]);
    } else {
      alert(data.error || "Upload failed");
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewFeedback(null);
    const res = await fetch("/api/reviews", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        booking_id: reviewBookingId,
        rating,
        title: reviewTitle,
        comment: reviewComment,
        photos: reviewPhotos,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setReviewFeedback(data.error || "Failed to submit review");
      return;
    }
    setReviewTitle("");
    setReviewComment("");
    setReviewPhotos([]);
    setReviewFeedback("Review published! Thank you for sharing your experience.");
    await loadData();
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSaved(false);
    const res = await fetch("/api/auth/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: profileName, mobile: profileMobile }),
    });
    if (res.ok) {
      setProfileSaved(true);
      await refreshUser();
    }
  };

  if (authLoading) {
    return <div className="mx-auto max-w-7xl px-4 py-12 text-sm text-zinc-500">Loading dashboard...</div>;
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-zinc-900">Sign In Required</h1>
        <p className="mt-2 text-sm text-zinc-500">Please sign in to access your Customer Dashboard.</p>
        <Link href="/auth?next=/dashboard/customer" className="mt-4 inline-block rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-bold text-white">
          Sign In →
        </Link>
      </div>
    );
  }

  const upcoming = bookings.filter((b) => ["pending", "confirmed"].includes(b.status));
  const history = bookings.filter((b) => b.status === "completed");
  const cancelled = bookings.filter((b) => ["cancelled", "rejected"].includes(b.status));

  const displayedBookings =
    tab === "upcoming"
      ? upcoming
      : tab === "history"
        ? history
        : tab === "cancelled"
          ? cancelled
          : bookings;

  const statusBadge = (status: string) => {
    const map: Record<string, string> = {
      pending: "bg-amber-100 text-amber-800 border-amber-200",
      confirmed: "bg-emerald-100 text-emerald-800 border-emerald-200",
      completed: "bg-blue-100 text-blue-800 border-blue-200",
      cancelled: "bg-zinc-200 text-zinc-700 border-zinc-300",
      rejected: "bg-rose-100 text-rose-800 border-rose-200",
    };
    return map[status] || "bg-zinc-100 text-zinc-700";
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-zinc-200 pb-6 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold text-zinc-900">Customer Dashboard</h1>
          <p className="text-sm text-zinc-500">Welcome, {user.name} • Track venue bookings, payments &amp; reviews</p>
        </div>
        <Link href="/halls" className="rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-rose-700 self-start">
          + Book Another Venue
        </Link>
      </div>

      {/* Tabs */}
      <div className="mt-6 flex flex-wrap gap-2">
        {[
          { id: "bookings", label: `All Bookings (${bookings.length})`, icon: Calendar },
          { id: "upcoming", label: `Upcoming (${upcoming.length})`, icon: Clock },
          { id: "history", label: `History (${history.length})`, icon: History },
          { id: "cancelled", label: `Cancelled (${cancelled.length})`, icon: XCircle },
          { id: "reviews", label: `My Reviews (${reviews.length})`, icon: Star },
          { id: "notifications", label: `Notifications (${notifications.length})`, icon: Bell },
          { id: "profile", label: "My Profile", icon: User },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as Tab)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                tab === item.id
                  ? "bg-zinc-900 text-white"
                  : "border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Bookings List Tabs */}
      {["bookings", "upcoming", "history", "cancelled"].includes(tab) && (
        <div className="mt-6 space-y-4">
          {loading ? (
            <p className="text-sm text-zinc-500">Loading your bookings...</p>
          ) : displayedBookings.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-10 text-center">
              <p className="font-bold text-zinc-900">No bookings in this view</p>
              <Link href="/halls" className="mt-3 inline-block text-xs font-semibold text-rose-600 hover:underline">
                Discover Party Halls →
              </Link>
            </div>
          ) : (
            displayedBookings.map((b) => {
              const paidTotal = (b.payments || [])
                .filter((p) => p.payment_status === "paid")
                .reduce((acc, p) => acc + Number(p.amount), 0);
              return (
                <div
                  key={b.id}
                  className="flex flex-col gap-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm md:flex-row md:items-center md:justify-between"
                >
                  <div className="flex gap-4">
                    <img
                      src={b.hall_cover || "/images/venues/venue-ballroom.svg"}
                      alt={b.hall_name || "Hall"}
                      className="h-24 w-28 shrink-0 rounded-xl object-cover bg-zinc-900"
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-mono font-bold text-zinc-500">{b.booking_code}</span>
                        <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase ${statusBadge(b.status)}`}>
                          {b.status}
                        </span>
                      </div>
                      <Link href={`/halls/${b.hall_slug}`} className="mt-1 block text-base font-bold text-zinc-900 hover:text-rose-700">
                        {b.hall_name}
                      </Link>
                      <p className="text-xs text-zinc-500">
                        {b.hall_area}, {b.hall_city} • {b.event_type} ({b.guest_count} guests)
                      </p>
                      <p className="mt-1 text-xs font-medium text-zinc-700">
                        {new Date(b.start_datetime).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                        {" → "}
                        {new Date(b.end_datetime).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                      </p>
                      {b.cancellation_reason && (
                        <p className="mt-1 text-xs text-rose-700">Reason: {b.cancellation_reason}</p>
                      )}
                      {b.owner_notes && (
                        <p className="mt-1 text-xs text-zinc-600">Owner note: {b.owner_notes}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col items-start gap-2 border-t border-zinc-100 pt-3 md:items-end md:border-t-0 md:pt-0">
                    <div className="text-left md:text-right">
                      <p className="text-xs text-zinc-500">Total Amount (incl. GST &amp; Deposit)</p>
                      <p className="text-lg font-extrabold text-zinc-900">{formatINR(b.total_amount)}</p>
                      <p className="text-[11px] text-zinc-500 flex items-center gap-1 md:justify-end">
                        <CreditCard className="h-3 w-3" />
                        Paid: <strong className="text-emerald-700">{formatINR(paidTotal)}</strong> • Remaining:{" "}
                        {formatINR(Math.max(0, b.total_amount - paidTotal))}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {["pending", "confirmed"].includes(b.status) && (
                        <button
                          type="button"
                          onClick={() => handleCancelBooking(b.id)}
                          className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                        >
                          Cancel Booking
                        </button>
                      )}
                      {b.status === "completed" && (
                        <button
                          type="button"
                          onClick={() => {
                            setReviewBookingId(b.id);
                            setTab("reviews");
                          }}
                          className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-600"
                        >
                          Rate &amp; Review
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* My Reviews Tab */}
      {tab === "reviews" && (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
            <h2 className="flex items-center gap-2 text-base font-bold text-zinc-900">
              <MessageSquarePlus className="h-4 w-4 text-rose-600" />
              Submit Review (Completed Events Only)
            </h2>
            {eligibleBookings.length === 0 ? (
              <p className="mt-3 text-xs text-zinc-500">
                You have no unreviewed completed bookings right now. Once an owner marks your confirmed event as completed, you can submit your rating &amp; photos here.
              </p>
            ) : (
              <form onSubmit={handleSubmitReview} className="mt-4 space-y-3">
                <div>
                  <label className="text-xs font-semibold text-zinc-700">Select Completed Booking</label>
                  <select
                    value={reviewBookingId}
                    onChange={(e) => setReviewBookingId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-900"
                  >
                    {eligibleBookings.map((eb) => (
                      <option key={eb.id} value={eb.id}>
                        {eb.hall_name} ({eb.booking_code})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-zinc-700">Star Rating</label>
                  <div className="mt-1 flex gap-1.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRating(star)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-bold border ${
                          star <= rating
                            ? "border-amber-400 bg-amber-50 text-amber-700"
                            : "border-zinc-200 text-zinc-400"
                        }`}
                      >
                        {star} ★
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-zinc-700">Review Title</label>
                  <input
                    type="text"
                    value={reviewTitle}
                    onChange={(e) => setReviewTitle(e.target.value)}
                    placeholder="e.g. Memorable evening & great hospitality"
                    className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-900"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-zinc-700">Your Feedback</label>
                  <textarea
                    required
                    rows={3}
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="Share details about cleanliness, sound, parking, and staff..."
                    className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-900"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-zinc-700">Add Event Photos (Optional)</label>
                  <label className="mt-1 flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-300 bg-zinc-50 py-2.5 text-xs font-medium text-zinc-600 hover:bg-zinc-100">
                    <Upload className="h-3.5 w-3.5" /> Upload Photo
                    <input type="file" accept="image/*" onChange={handleUploadReviewPhoto} className="hidden" />
                  </label>
                  {reviewPhotos.length > 0 && (
                    <div className="mt-2 flex gap-2">
                      {reviewPhotos.map((u, i) => (
                        <img key={i} src={u} alt="Preview" className="h-12 w-14 rounded-lg object-cover border" />
                      ))}
                    </div>
                  )}
                </div>

                {reviewFeedback && (
                  <p className="rounded-xl bg-emerald-50 p-2.5 text-xs font-medium text-emerald-700">
                    {reviewFeedback}
                  </p>
                )}

                <button
                  type="submit"
                  className="w-full rounded-xl bg-rose-600 py-2.5 text-xs font-bold text-white hover:bg-rose-700"
                >
                  Publish Review
                </button>
              </form>
            )}
          </div>

          <div className="lg:col-span-7 space-y-3">
            <h2 className="text-base font-bold text-zinc-900">Reviews You Have Written</h2>
            {reviews.length === 0 ? (
              <p className="text-sm text-zinc-500">You haven&apos;t submitted any reviews yet.</p>
            ) : (
              reviews.map((r) => (
                <div key={r.id} className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm">
                  <div className="flex items-center justify-between">
                    <Link href={`/halls/${r.hall_slug}`} className="font-bold text-zinc-900 hover:text-rose-700">
                      {r.hall_name}
                    </Link>
                    <span className="rounded-lg bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">
                      {r.rating} ★
                    </span>
                  </div>
                  {r.title && <p className="mt-1 text-xs font-semibold text-zinc-800">{r.title}</p>}
                  <p className="mt-1 text-xs text-zinc-600">{r.comment}</p>
                  {r.owner_reply && (
                    <div className="mt-2 rounded-xl bg-rose-50 p-2.5 text-xs text-zinc-700">
                      <strong className="text-rose-700">Owner Reply:</strong> {r.owner_reply}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Notifications Tab */}
      {tab === "notifications" && (
        <div className="mt-6 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
            <h2 className="text-base font-bold text-zinc-900">In-App &amp; Email Notifications</h2>
            <button
              type="button"
              onClick={() => markNotificationRead()}
              className="text-xs font-semibold text-rose-600 hover:underline"
            >
              Mark all as read
            </button>
          </div>
          <div className="mt-3 space-y-2">
            {notifications.map((n) => (
              <div
                key={n.id}
                onClick={() => !n.is_read && markNotificationRead(n.id)}
                className={`cursor-pointer rounded-xl border p-3.5 text-xs ${
                  n.is_read ? "border-zinc-100 bg-white" : "border-rose-200 bg-rose-50/50"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-zinc-900">{n.title}</span>
                  <span className="text-[10px] text-zinc-400">
                    {new Date(n.created_at).toLocaleString("en-IN")}
                  </span>
                </div>
                <p className="mt-1 text-zinc-600">{n.message}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Profile Tab */}
      {tab === "profile" && (
        <form onSubmit={handleProfileSave} className="mt-6 max-w-xl rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-zinc-900">My Profile</h2>
          <div>
            <label className="text-xs font-semibold text-zinc-700">Full Name</label>
            <input
              type="text"
              required
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-zinc-700">Email (Read-only)</label>
            <input
              type="email"
              disabled
              value={user.email}
              className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-100 px-3.5 py-2 text-sm text-zinc-500"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-zinc-700">Mobile Number</label>
            <input
              type="tel"
              required
              value={profileMobile}
              onChange={(e) => setProfileMobile(e.target.value)}
              className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-sm"
            />
          </div>
          {profileSaved && (
            <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="h-4 w-4" /> Profile updated!
            </p>
          )}
          <button type="submit" className="rounded-xl bg-rose-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-rose-700">
            Save Changes
          </button>
        </form>
      )}
    </div>
  );
}

export default function CustomerDashboardPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-12 text-sm text-zinc-500">Loading...</div>}>
      <CustomerDashboardContent />
    </Suspense>
  );
}
