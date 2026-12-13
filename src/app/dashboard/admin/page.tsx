"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  Ban,
  Building2,
  Calendar,
  Check,
  Flag,
  MapPin,
  Shield,
  Tag,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { formatINR, HALL_TYPE_LABELS } from "@/lib/pricing";
import type { HallSummary } from "@/lib/types";

type AdminTab = "halls" | "users" | "bookings" | "reviews" | "taxonomy" | "logs";

interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  mobile: string;
  status: "active" | "suspended";
  roles_csv: string;
  created_at: string;
}

interface AdminBookingRow {
  id: string;
  booking_code: string;
  hall_name: string;
  hall_city: string;
  customer_name: string;
  customer_email: string;
  start_datetime: string;
  total_amount: number;
  status: string;
}

interface AdminReviewRow {
  id: string;
  hall_name: string;
  customer_name: string;
  rating: number;
  comment: string;
  is_reported: number;
  report_reason: string | null;
  moderation_status: string;
}

export default function AdminDashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const [tab, setTab] = useState<AdminTab>("halls");
  const [loading, setLoading] = useState(true);

  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [halls, setHalls] = useState<HallSummary[]>([]);
  const [bookings, setBookings] = useState<AdminBookingRow[]>([]);
  const [reviews, setReviews] = useState<AdminReviewRow[]>([]);
  const [categories, setCategories] = useState<{ id: string; name: string; slug: string }[]>([]);
  const [locations, setLocations] = useState<{ id: string; city: string; state: string; popular_areas_json: string }[]>([]);
  const [logs, setLogs] = useState<{ id: string; actor_name: string | null; action: string; entity_type: string; entity_id: string; created_at: string }[]>([]);
  const [stats, setStats] = useState<{ total_bookings: number; gmv: number; confirmed_count: number; pending_count: number; completed_count: number; cancelled_count: number } | null>(null);

  // Taxonomy inputs
  const [newCatName, setNewCatName] = useState("");
  const [newCity, setNewCity] = useState("");
  const [newState, setNewState] = useState("");
  const [newAreas, setNewAreas] = useState("");

  const loadAdmin = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin", { cache: "no-store" });
      if (!res.ok) return;
      const d = await res.json();
      setUsers(d.users || []);
      setHalls(d.halls || []);
      setBookings(d.bookings || []);
      setReviews(d.reviews || []);
      setCategories(d.categories || []);
      setLocations(d.locations || []);
      setLogs(d.logs || []);
      setStats(d.revenueStats || null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.roles.includes("admin")) {
      loadAdmin();
    }
  }, [user, loadAdmin]);

  const adminPatch = async (payload: Record<string, unknown>) => {
    const res = await fetch("/api/admin", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      await loadAdmin();
    } else {
      const d = await res.json();
      alert(d.error || "Action failed");
    }
  };

  if (authLoading) {
    return <div className="mx-auto max-w-7xl px-4 py-12 text-sm text-zinc-500">Loading admin console...</div>;
  }

  if (!user || !user.roles.includes("admin")) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <Shield className="mx-auto h-10 w-10 text-rose-600 mb-3" />
        <h1 className="text-2xl font-bold text-zinc-900">Super Admin Access Required</h1>
        <p className="mt-2 text-sm text-zinc-500">Sign in with an Admin account to manage the platform.</p>
        <Link href="/auth?next=/dashboard/admin" className="mt-4 inline-block rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-bold text-white">
          Sign In as Admin →
        </Link>
      </div>
    );
  }

  const pendingHalls = halls.filter((h) => h.approval_status === "pending");

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="border-b border-zinc-200 pb-6">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-rose-600">
          <Shield className="h-4 w-4" /> Super Admin Console
        </div>
        <h1 className="mt-1 text-2xl font-extrabold text-zinc-900">Platform Operations &amp; Governance</h1>
      </div>

      {/* KPIs */}
      {stats && (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-semibold text-zinc-500 flex items-center gap-1.5">
              <TrendingUp className="h-4 w-4 text-rose-600" /> Confirmed + Completed GMV
            </p>
            <p className="mt-1 text-2xl font-extrabold text-zinc-900">{formatINR(stats.gmv || 0)}</p>
          </div>
          <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-semibold text-zinc-500 flex items-center gap-1.5">
              <Calendar className="h-4 w-4 text-blue-600" /> Total Platform Bookings
            </p>
            <p className="mt-1 text-2xl font-extrabold text-zinc-900">{stats.total_bookings}</p>
            <p className="text-[11px] text-zinc-500">
              {stats.confirmed_count} confirmed • {stats.pending_count} pending • {stats.completed_count} completed
            </p>
          </div>
          <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-semibold text-zinc-500 flex items-center gap-1.5">
              <Building2 className="h-4 w-4 text-emerald-600" /> Registered Venues
            </p>
            <p className="mt-1 text-2xl font-extrabold text-zinc-900">{halls.length}</p>
            <p className="text-[11px] text-amber-700 font-semibold">{pendingHalls.length} pending approval</p>
          </div>
          <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-semibold text-zinc-500 flex items-center gap-1.5">
              <Users className="h-4 w-4 text-purple-600" /> Registered Accounts
            </p>
            <p className="mt-1 text-2xl font-extrabold text-zinc-900">{users.length}</p>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="mt-6 flex flex-wrap gap-2">
        {[
          { id: "halls", label: `Halls & Approvals (${halls.length})`, icon: Building2 },
          { id: "users", label: `Users & Owners (${users.length})`, icon: Users },
          { id: "bookings", label: `All Bookings (${bookings.length})`, icon: Calendar },
          { id: "reviews", label: `Reviews Moderation (${reviews.length})`, icon: Flag },
          { id: "taxonomy", label: "Categories & Locations", icon: Tag },
          { id: "logs", label: "Activity Logs", icon: Activity },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as AdminTab)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                tab === t.id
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

      {loading ? (
        <p className="mt-6 text-sm text-zinc-500">Loading platform records...</p>
      ) : (
        <>
          {/* HALLS & APPROVALS */}
          {tab === "halls" && (
            <div className="mt-6 space-y-3">
              {halls.map((h) => (
                <div key={h.id} className="flex flex-col gap-4 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm md:flex-row md:items-center md:justify-between">
                  <div className="flex gap-3">
                    <img src={h.cover_photo} alt={h.name} className="h-16 w-24 rounded-xl object-cover bg-zinc-900 shrink-0" />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Link href={`/halls/${h.slug}`} className="font-bold text-zinc-900 hover:text-rose-700">
                          {h.name}
                        </Link>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            h.approval_status === "approved"
                              ? "bg-emerald-100 text-emerald-800"
                              : h.approval_status === "pending"
                                ? "bg-amber-100 text-amber-800"
                                : "bg-rose-100 text-rose-800"
                          }`}
                        >
                          {h.approval_status}
                        </span>
                        {h.is_verified && (
                          <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-blue-800">VERIFIED</span>
                        )}
                      </div>
                      <p className="text-xs text-zinc-500">
                        {HALL_TYPE_LABELS[h.hall_type]} • {h.area}, {h.city} • Owner: {h.owner_business_name}
                      </p>
                      <p className="text-xs text-zinc-600 mt-0.5">
                        Capacity: {h.seating_capacity}/{h.floating_capacity} • Starts {formatINR(h.min_price)}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {h.approval_status !== "approved" && (
                      <button
                        type="button"
                        onClick={() => adminPatch({ action: "hall_status", hall_id: h.id, approval_status: "approved", is_verified: true })}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                      >
                        <Check className="h-3.5 w-3.5" /> Approve &amp; Verify
                      </button>
                    )}
                    {h.approval_status === "pending" && (
                      <button
                        type="button"
                        onClick={() => adminPatch({ action: "hall_status", hall_id: h.id, approval_status: "rejected", rejection_reason: "Incomplete verification info" })}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700"
                      >
                        <X className="h-3.5 w-3.5" /> Reject
                      </button>
                    )}
                    {h.approval_status === "approved" && (
                      <button
                        type="button"
                        onClick={() => adminPatch({ action: "hall_status", hall_id: h.id, approval_status: "suspended" })}
                        className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
                      >
                        <Ban className="h-3.5 w-3.5" /> Suspend
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* USERS */}
          {tab === "users" && (
            <div className="mt-6 overflow-x-auto rounded-2xl border border-zinc-200 bg-white shadow-sm">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-zinc-200 bg-zinc-50 text-zinc-600">
                  <tr>
                    <th className="p-3.5">Name</th>
                    <th className="p-3.5">Email</th>
                    <th className="p-3.5">Mobile</th>
                    <th className="p-3.5">Roles</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td className="p-3.5 font-semibold text-zinc-900">{u.name}</td>
                      <td className="p-3.5 text-zinc-600">{u.email}</td>
                      <td className="p-3.5 text-zinc-600">{u.mobile}</td>
                      <td className="p-3.5 uppercase font-semibold text-zinc-700">{u.roles_csv}</td>
                      <td className="p-3.5">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${u.status === "active" ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"}`}>
                          {u.status}
                        </span>
                      </td>
                      <td className="p-3.5">
                        {u.id !== user.id && (
                          <button
                            type="button"
                            onClick={() =>
                              adminPatch({
                                action: "user_status",
                                user_id: u.id,
                                status: u.status === "active" ? "suspended" : "active",
                              })
                            }
                            className="rounded-lg border border-zinc-200 px-2.5 py-1 font-semibold hover:bg-zinc-50"
                          >
                            {u.status === "active" ? "Suspend" : "Activate"}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* ALL BOOKINGS */}
          {tab === "bookings" && (
            <div className="mt-6 overflow-x-auto rounded-2xl border border-zinc-200 bg-white shadow-sm">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-zinc-200 bg-zinc-50 text-zinc-600">
                  <tr>
                    <th className="p-3.5">Code</th>
                    <th className="p-3.5">Hall</th>
                    <th className="p-3.5">Customer</th>
                    <th className="p-3.5">Event Date</th>
                    <th className="p-3.5">Amount</th>
                    <th className="p-3.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {bookings.map((b) => (
                    <tr key={b.id}>
                      <td className="p-3.5 font-mono font-bold text-zinc-700">{b.booking_code}</td>
                      <td className="p-3.5 font-semibold text-zinc-900">{b.hall_name} ({b.hall_city})</td>
                      <td className="p-3.5 text-zinc-600">{b.customer_name}</td>
                      <td className="p-3.5 text-zinc-600">{new Date(b.start_datetime).toLocaleDateString("en-IN")}</td>
                      <td className="p-3.5 font-bold text-zinc-900">{formatINR(b.total_amount)}</td>
                      <td className="p-3.5 uppercase font-bold">{b.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* REVIEWS MODERATION */}
          {tab === "reviews" && (
            <div className="mt-6 space-y-3">
              {reviews.map((r) => (
                <div key={r.id} className="flex flex-col gap-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-zinc-900">{r.hall_name}</span>
                      <span className="text-xs text-zinc-500">by {r.customer_name} • {r.rating}★</span>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${r.moderation_status === "published" ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"}`}>
                        {r.moderation_status}
                      </span>
                      {Boolean(r.is_reported) && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                          REPORTED: {r.report_reason}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-zinc-700">{r.comment}</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => adminPatch({ action: "review_moderation", review_id: r.id, moderation_status: "published" })}
                      className="rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-semibold hover:bg-zinc-50"
                    >
                      Approve / Restore
                    </button>
                    <button
                      type="button"
                      onClick={() => adminPatch({ action: "review_moderation", review_id: r.id, moderation_status: "removed" })}
                      className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* CATEGORIES & LOCATIONS */}
          {tab === "taxonomy" && (
            <div className="mt-6 grid gap-6 md:grid-cols-2">
              <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
                <h2 className="text-base font-bold text-zinc-900 flex items-center gap-2">
                  <Tag className="h-4 w-4 text-rose-600" /> Hall Categories
                </h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  {categories.map((c) => (
                    <span key={c.id} className="rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 text-xs font-semibold text-zinc-800">
                      {c.name}
                    </span>
                  ))}
                </div>
                <div className="mt-4 flex gap-2">
                  <input
                    type="text"
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    placeholder="New category name..."
                    className="flex-1 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newCatName.trim()) return;
                      adminPatch({ action: "add_category", name: newCatName });
                      setNewCatName("");
                    }}
                    className="rounded-xl bg-zinc-900 px-4 py-2 text-xs font-bold text-white"
                  >
                    Add
                  </button>
                </div>
              </div>

              <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
                <h2 className="text-base font-bold text-zinc-900 flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-rose-600" /> Supported Cities &amp; Areas
                </h2>
                <div className="mt-3 space-y-1.5 text-xs">
                  {locations.map((l) => (
                    <div key={l.id} className="rounded-xl bg-zinc-50 px-3 py-2">
                      <strong>{l.city}</strong>, {l.state}
                    </div>
                  ))}
                </div>
                <div className="mt-4 grid gap-2 sm:grid-cols-3">
                  <input type="text" value={newCity} onChange={(e) => setNewCity(e.target.value)} placeholder="City" className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs" />
                  <input type="text" value={newState} onChange={(e) => setNewState(e.target.value)} placeholder="State" className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs" />
                  <input type="text" value={newAreas} onChange={(e) => setNewAreas(e.target.value)} placeholder="Areas (comma-sep)" className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs" />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (!newCity.trim() || !newState.trim()) return;
                    adminPatch({ action: "add_location", city: newCity, state: newState, areas: newAreas });
                    setNewCity("");
                    setNewState("");
                    setNewAreas("");
                  }}
                  className="mt-2 rounded-xl bg-zinc-900 px-4 py-2 text-xs font-bold text-white"
                >
                  Add City
                </button>
              </div>
            </div>
          )}

          {/* PLATFORM ACTIVITY LOGS */}
          {tab === "logs" && (
            <div className="mt-6 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
              <h2 className="text-base font-bold text-zinc-900 mb-3">Recent Platform Audit Trail</h2>
              <div className="space-y-2 text-xs">
                {logs.map((l) => (
                  <div key={l.id} className="flex items-center justify-between rounded-xl bg-zinc-50 px-3 py-2">
                    <div>
                      <span className="font-bold text-zinc-900">{l.action}</span>
                      <span className="ml-2 text-zinc-500">
                        ({l.entity_type}: {l.entity_id}) by {l.actor_name || "System"}
                      </span>
                    </div>
                    <span className="text-zinc-400">{new Date(l.created_at).toLocaleString("en-IN")}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
