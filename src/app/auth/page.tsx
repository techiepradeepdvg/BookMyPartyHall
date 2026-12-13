"use client";

import React, { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Building2, KeyRound, Shield, Sparkles, User } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";

function AuthPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refreshUser } = useAuth();

  const initialMode = searchParams.get("mode") === "register" ? "register" : "login";
  const initialRole = searchParams.get("role") === "owner" ? "owner" : "customer";
  const nextUrl = searchParams.get("next");

  const [mode, setMode] = useState<"login" | "register">(initialMode);
  const [role, setRole] = useState<"customer" | "owner">(initialRole);
  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const redirectAfterLogin = (roles: string[]) => {
    if (nextUrl) {
      router.push(nextUrl);
      return;
    }
    if (roles.includes("admin")) router.push("/dashboard/admin");
    else if (roles.includes("owner")) router.push("/dashboard/owner");
    else router.push("/dashboard/customer");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        mode === "login"
          ? { email, password }
          : { name, mobile, email, password, role, businessName };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Authentication failed");
        return;
      }
      await refreshUser();
      redirectAfterLogin(data.user?.roles || []);
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async (demoEmail: string, demoPassword: string) => {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: demoEmail, password: demoPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Demo login failed");
        return;
      }
      await refreshUser();
      redirectAfterLogin(data.user?.roles || []);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
      <div className="grid gap-8 md:grid-cols-12 items-start">
        {/* Auth Card */}
        <div className="md:col-span-7 rounded-3xl border border-zinc-200 bg-white p-6 shadow-lg sm:p-8">
          <div className="flex items-center gap-2 text-rose-600 font-bold text-sm">
            <Sparkles className="h-4 w-4" /> UtsavSpace Account
          </div>
          <h1 className="mt-2 text-2xl font-extrabold text-zinc-900">
            {mode === "login" ? "Welcome back" : "Create your free account"}
          </h1>
          <p className="mt-1 text-xs text-zinc-500">
            {mode === "login"
              ? "Sign in as a Customer, Hall Owner, or Administrator."
              : "Register to book party halls or list your venue properties."}
          </p>

          <div className="mt-5 grid grid-cols-2 rounded-xl bg-zinc-100 p-1">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError(null);
              }}
              className={`rounded-lg py-2 text-xs font-bold transition ${
                mode === "login" ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-500"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setError(null);
              }}
              className={`rounded-lg py-2 text-xs font-bold transition ${
                mode === "register" ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-500"
              }`}
            >
              Register
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {mode === "register" && (
              <>
                <div>
                  <label className="text-xs font-bold text-zinc-700">Account Role</label>
                  <div className="mt-1.5 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setRole("customer")}
                      className={`flex items-center gap-2 rounded-xl border p-3 text-left text-xs font-semibold ${
                        role === "customer"
                          ? "border-rose-600 bg-rose-50 text-rose-800"
                          : "border-zinc-200 text-zinc-700"
                      }`}
                    >
                      <User className="h-4 w-4" />
                      <div>
                        <p>Customer</p>
                        <p className="text-[10px] font-normal text-zinc-500">Search &amp; book venues</p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setRole("owner")}
                      className={`flex items-center gap-2 rounded-xl border p-3 text-left text-xs font-semibold ${
                        role === "owner"
                          ? "border-rose-600 bg-rose-50 text-rose-800"
                          : "border-zinc-200 text-zinc-700"
                      }`}
                    >
                      <Building2 className="h-4 w-4" />
                      <div>
                        <p>Hall Owner</p>
                        <p className="text-[10px] font-normal text-zinc-500">List &amp; manage halls</p>
                      </div>
                    </button>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-xs font-semibold text-zinc-700">Full Name</label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Karthik Reddy"
                      className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-900"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-zinc-700">Mobile Number</label>
                    <input
                      type="tel"
                      required
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value)}
                      placeholder="e.g. 9876543210"
                      className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-900"
                    />
                  </div>
                </div>

                {role === "owner" && (
                  <div>
                    <label className="text-xs font-semibold text-zinc-700">Business / Hospitality Name</label>
                    <input
                      type="text"
                      required
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      placeholder="e.g. Lotus Grand Conventions"
                      className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-900"
                    />
                  </div>
                )}
              </>
            )}

            <div>
              <label className="text-xs font-semibold text-zinc-700">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-900"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-zinc-700">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-900"
              />
            </div>

            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-rose-600 py-3 text-sm font-bold text-white shadow-md transition hover:bg-rose-700 disabled:bg-zinc-300"
            >
              {loading ? "Please wait..." : mode === "login" ? "Sign In" : "Create Account"}
            </button>
          </form>
        </div>

        {/* Instant Demo Accounts for Testing */}
        <div className="md:col-span-5 rounded-3xl border border-zinc-200 bg-zinc-950 p-6 text-white shadow-lg">
          <div className="flex items-center gap-2 text-amber-400 text-xs font-bold uppercase tracking-wider">
            <KeyRound className="h-4 w-4" /> Sample Test Accounts
          </div>
          <h2 className="mt-2 text-lg font-bold">One-Click Role Testing</h2>
          <p className="mt-1 text-xs text-zinc-400">
            Test every customer, hall owner, and super admin workflow immediately using our pre-seeded sample accounts:
          </p>

          <div className="mt-5 space-y-3">
            <button
              type="button"
              onClick={() => handleDemoLogin("customer@utsavspace.in", "Customer@123")}
              disabled={loading}
              className="w-full rounded-2xl border border-zinc-800 bg-zinc-900 p-4 text-left transition hover:border-rose-500"
            >
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-sm font-bold text-white">
                  <User className="h-4 w-4 text-emerald-400" /> Customer Login
                </span>
                <span className="text-[11px] font-semibold text-rose-400">Sign In →</span>
              </div>
              <p className="mt-1 text-xs text-zinc-400">customer@utsavspace.in • Pass: Customer@123</p>
            </button>

            <button
              type="button"
              onClick={() => handleDemoLogin("owner@utsavspace.in", "Owner@123")}
              disabled={loading}
              className="w-full rounded-2xl border border-zinc-800 bg-zinc-900 p-4 text-left transition hover:border-rose-500"
            >
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-sm font-bold text-white">
                  <Building2 className="h-4 w-4 text-amber-400" /> Hall Owner Login
                </span>
                <span className="text-[11px] font-semibold text-rose-400">Sign In →</span>
              </div>
              <p className="mt-1 text-xs text-zinc-400">owner@utsavspace.in • Pass: Owner@123</p>
            </button>

            <button
              type="button"
              onClick={() => handleDemoLogin("admin@utsavspace.in", "Admin@123")}
              disabled={loading}
              className="w-full rounded-2xl border border-zinc-800 bg-zinc-900 p-4 text-left transition hover:border-rose-500"
            >
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-sm font-bold text-white">
                  <Shield className="h-4 w-4 text-rose-400" /> Super Admin Login
                </span>
                <span className="text-[11px] font-semibold text-rose-400">Sign In →</span>
              </div>
              <p className="mt-1 text-xs text-zinc-400">admin@utsavspace.in • Pass: Admin@123</p>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AuthPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-3xl px-4 py-12 text-sm text-zinc-500">Loading...</div>}>
      <AuthPageContent />
    </Suspense>
  );
}
