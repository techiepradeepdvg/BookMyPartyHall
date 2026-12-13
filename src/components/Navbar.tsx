"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  Building2,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Shield,
  Sparkles,
  User,
  X,
} from "lucide-react";
import { useAuth } from "./AuthProvider";

export function Navbar() {
  const { user, notifications, unreadCount, markNotificationRead, logout } = useAuth();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const primaryDashboard = user?.roles.includes("admin")
    ? "/dashboard/admin"
    : user?.roles.includes("owner")
      ? "/dashboard/owner"
      : "/dashboard/customer";

  const navLinks = [
    { href: "/", label: "Home" },
    { href: "/halls", label: "Explore Halls" },
    { href: "/about", label: "About Us" },
    { href: "/contact", label: "Contact" },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-200 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-rose-600 to-amber-500 text-white shadow-sm">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <span className="text-lg font-extrabold tracking-tight text-zinc-900">
                Utsav<span className="text-rose-600">Space</span>
              </span>
              <p className="hidden sm:block text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                Party & Event Venues
              </p>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-1">
            {navLinks.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
                  pathname === l.href
                    ? "bg-rose-50 text-rose-700"
                    : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
                }`}
              >
                {l.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <Link
            href="/halls"
            className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-medium text-zinc-600 hover:border-zinc-300 hover:bg-zinc-100"
          >
            <Search className="h-3.5 w-3.5 text-rose-600" />
            Search venues...
          </Link>

          {!user ? (
            <div className="flex items-center gap-2">
              <Link
                href="/auth?mode=register&role=owner"
                className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
              >
                <Building2 className="h-3.5 w-3.5" />
                List Your Hall
              </Link>
              <Link
                href="/auth"
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-rose-700"
              >
                Sign In
              </Link>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              {/* Notifications Bell */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen((v) => !v);
                    setUserMenuOpen(false);
                  }}
                  aria-label="Notifications"
                  className="relative rounded-xl border border-zinc-200 p-2 text-zinc-600 hover:bg-zinc-100"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-zinc-200 bg-white p-3 shadow-xl">
                    <div className="flex items-center justify-between border-b border-zinc-100 pb-2">
                      <span className="text-xs font-bold text-zinc-900">Notifications</span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={() => markNotificationRead()}
                          className="text-[11px] font-semibold text-rose-600 hover:underline"
                        >
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div className="mt-2 max-h-72 space-y-1.5 overflow-y-auto">
                      {notifications.length === 0 ? (
                        <p className="py-6 text-center text-xs text-zinc-500">No notifications yet.</p>
                      ) : (
                        notifications.slice(0, 8).map((n) => (
                          <Link
                            key={n.id}
                            href={n.link || primaryDashboard}
                            onClick={() => {
                              if (!n.is_read) markNotificationRead(n.id);
                              setNotifOpen(false);
                            }}
                            className={`block rounded-xl p-2.5 text-xs transition ${
                              n.is_read ? "bg-white hover:bg-zinc-50" : "bg-rose-50/70 hover:bg-rose-50"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-zinc-900">{n.title}</span>
                              {!n.is_read && <span className="h-2 w-2 rounded-full bg-rose-600 shrink-0" />}
                            </div>
                            <p className="mt-0.5 text-zinc-600 line-clamp-2">{n.message}</p>
                          </Link>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* User Menu */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setUserMenuOpen((v) => !v);
                    setNotifOpen(false);
                  }}
                  className="flex items-center gap-2 rounded-xl border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-50"
                >
                  <div className="flex h-6 w-6 items-center justify-center rounded-full bg-rose-100 text-rose-700">
                    <User className="h-3.5 w-3.5" />
                  </div>
                  <span className="hidden sm:inline max-w-[120px] truncate">{user.name}</span>
                  <ChevronDown className="h-3.5 w-3.5 text-zinc-400" />
                </button>

                {userMenuOpen && (
                  <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-zinc-200 bg-white p-2 shadow-xl">
                    <div className="border-b border-zinc-100 px-3 py-2">
                      <p className="text-xs font-bold text-zinc-900 truncate">{user.name}</p>
                      <p className="text-[11px] text-zinc-500 truncate">{user.email}</p>
                      <span className="mt-1 inline-block rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-zinc-700">
                        {user.roles.join(" • ")}
                      </span>
                    </div>

                    <div className="mt-1 space-y-0.5">
                      <Link
                        href="/dashboard/customer"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100"
                      >
                        <LayoutDashboard className="h-3.5 w-3.5" />
                        Customer Dashboard
                      </Link>
                      {(user.roles.includes("owner") || user.roles.includes("admin")) && (
                        <Link
                          href="/dashboard/owner"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100"
                        >
                          <Building2 className="h-3.5 w-3.5" />
                          Owner Dashboard
                        </Link>
                      )}
                      {user.roles.includes("admin") && (
                        <Link
                          href="/dashboard/admin"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-rose-700 hover:bg-rose-50"
                        >
                          <Shield className="h-3.5 w-3.5" />
                          Admin Dashboard
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={logout}
                        className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium text-zinc-600 hover:bg-zinc-100"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        Sign Out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="rounded-lg p-2 text-zinc-600 hover:bg-zinc-100 md:hidden"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-zinc-200 bg-white px-4 py-3 md:hidden">
          <div className="flex flex-col space-y-1">
            {navLinks.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100"
              >
                {l.label}
              </Link>
            ))}
            {user && (
              <Link
                href={primaryDashboard}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700"
              >
                Go to My Dashboard
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
