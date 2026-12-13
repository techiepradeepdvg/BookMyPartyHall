import assert from "node:assert/strict";

const BASE = process.env.TEST_BASE_URL || "http://127.0.0.1:3000";

class CookieClient {
  constructor() {
    this.cookies = new Map();
  }

  async req(path, opts = {}) {
    const headers = { ...(opts.headers || {}) };
    if (this.cookies.size > 0) {
      headers.cookie = Array.from(this.cookies.entries())
        .map(([k, v]) => `${k}=${v}`)
        .join("; ");
    }
    if (opts.body && typeof opts.body === "object" && !(opts.body instanceof FormData)) {
      headers["Content-Type"] = "application/json";
      opts.body = JSON.stringify(opts.body);
    }

    const res = await fetch(`${BASE}${path}`, { ...opts, headers });
    const setCookie = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
    for (const c of setCookie) {
      const [pair] = c.split(";");
      const eq = pair.indexOf("=");
      if (eq > 0) {
        const k = pair.slice(0, eq).trim();
        const v = pair.slice(eq + 1).trim();
        if (v) this.cookies.set(k, v);
        else this.cookies.delete(k);
      }
    }
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      // non-json
    }
    return { status: res.status, json, text };
  }
}

async function run() {
  console.log("Running end-to-end workflow tests against", BASE);

  const guest = new CookieClient();
  const customer = new CookieClient();
  const owner = new CookieClient();
  const admin = new CookieClient();

  // 1. Health & Discovery
  const health = await guest.req("/api/health");
  assert.equal(health.status, 200);
  assert.equal(health.json.status, "ok");
  console.log("✓ Health check passed");

  const searchRes = await guest.req("/api/halls?city=Bengaluru&sortBy=price_asc");
  assert.equal(searchRes.status, 200);
  assert.ok(searchRes.json.halls.length >= 2, "Expected at least 2 approved Bengaluru halls");
  const targetHall = searchRes.json.halls[0];
  console.log(`✓ Search & sort returned ${searchRes.json.halls.length} Bengaluru halls (first: ${targetHall.name})`);

  // 2. Customer Registration & Login
  const uniqueEmail = `testcust.${Date.now()}@example.in`;
  const reg = await customer.req("/api/auth/register", {
    method: "POST",
    body: {
      name: "Test Customer",
      mobile: "9876501234",
      email: uniqueEmail,
      password: "Password@123",
      role: "customer",
    },
  });
  assert.equal(reg.status, 201, `Registration failed: ${reg.text}`);
  assert.ok(reg.json.user.roles.includes("customer"));
  console.log("✓ Customer registration & session cookie verified");

  // 3. Real-time Availability & Flexible Pricing Check
  const dayStart = new Date(Date.now() + 25 * 86400000);
  dayStart.setHours(10, 0, 0, 0);
  const dayEnd = new Date(dayStart.getTime() + 5 * 3600000);

  const avail = await customer.req(
    `/api/halls/${targetHall.id}/availability?start=${encodeURIComponent(dayStart.toISOString())}&end=${encodeURIComponent(dayEnd.toISOString())}&slotType=half_day`
  );
  assert.equal(avail.status, 200);
  assert.equal(avail.json.availability.available, true);
  assert.ok(avail.json.priceBreakdown.totalAmount > 0);
  console.log(`✓ Real-time availability & price calculation: ₹${avail.json.priceBreakdown.totalAmount}`);

  // 4. Customer Submits Booking Request
  const bkg1 = await customer.req("/api/bookings", {
    method: "POST",
    body: {
      hall_id: targetHall.id,
      slot_type: "half_day",
      start_datetime: dayStart.toISOString(),
      end_datetime: dayEnd.toISOString(),
      guest_count: 80,
      event_type: "Birthday Celebration",
    },
  });
  assert.equal(bkg1.status, 201, `Booking creation failed: ${bkg1.text}`);
  const bookingId = bkg1.json.id;
  console.log(`✓ Customer booking request created (${bkg1.json.booking_code})`);

  // 5. Owner Login & Confirm Booking
  const ownerLogin = await owner.req("/api/auth/login", {
    method: "POST",
    body: { email: "owner@utsavspace.in", password: "Owner@123" },
  });
  assert.equal(ownerLogin.status, 200);

  const confirmRes = await owner.req(`/api/bookings/${bookingId}`, {
    method: "PATCH",
    body: { action: "confirm" },
  });
  assert.equal(confirmRes.status, 200, `Confirm failed: ${confirmRes.text}`);
  assert.equal(confirmRes.json.status, "confirmed");
  console.log("✓ Owner confirmed booking request");

  // 6. Double-Booking Prevention Test (overlapping slot MUST fail with 409)
  const overlapStart = new Date(dayStart.getTime() + 2 * 3600000);
  const overlapEnd = new Date(dayEnd.getTime() + 2 * 3600000);
  const doubleBkg = await customer.req("/api/bookings", {
    method: "POST",
    body: {
      hall_id: targetHall.id,
      slot_type: "custom",
      start_datetime: overlapStart.toISOString(),
      end_datetime: overlapEnd.toISOString(),
      guest_count: 50,
      event_type: "Conflicting Event",
    },
  });
  assert.equal(doubleBkg.status, 409, "Expected 409 Conflict for overlapping double-booking");
  console.log("✓ Double-booking overlap prevented with 409 Conflict");

  // 7. Owner Blocks Dates & Unblocks Dates
  const blockStart = new Date(Date.now() + 35 * 86400000);
  blockStart.setHours(0, 0, 0, 0);
  const blockEnd = new Date(blockStart.getTime() + 86399000);
  const blkRes = await owner.req(`/api/halls/${targetHall.id}/availability`, {
    method: "POST",
    body: {
      start_datetime: blockStart.toISOString(),
      end_datetime: blockEnd.toISOString(),
      block_type: "maintenance",
      reason: "Automated workflow test maintenance",
    },
  });
  assert.equal(blkRes.status, 201);
  const blockId = blkRes.json.id;

  const blockedBkg = await customer.req("/api/bookings", {
    method: "POST",
    body: {
      hall_id: targetHall.id,
      slot_type: "half_day",
      start_datetime: new Date(blockStart.getTime() + 10 * 3600000).toISOString(),
      end_datetime: new Date(blockStart.getTime() + 15 * 3600000).toISOString(),
      guest_count: 40,
      event_type: "During Block",
    },
  });
  assert.equal(blockedBkg.status, 409, "Booking during owner-blocked window must return 409");

  const unblkRes = await owner.req(`/api/halls/${targetHall.id}/availability?blockId=${blockId}`, {
    method: "DELETE",
  });
  assert.equal(unblkRes.status, 200);
  console.log("✓ Owner date blocking & unblocking verified");

  // 8. Owner Records Payment, Completes Booking -> Customer Submits Verified Review -> Owner Replies
  const payRes = await owner.req(`/api/bookings/${bookingId}`, {
    method: "PATCH",
    body: {
      action: "record_payment",
      payment_type: "advance",
      payment_method: "upi_manual",
      amount: 5000,
      transaction_ref: "UPI-TEST-001",
    },
  });
  assert.equal(payRes.status, 200);

  // Ensure non-completed booking CANNOT be reviewed
  const prematureRev = await customer.req("/api/reviews", {
    method: "POST",
    body: { booking_id: bookingId, rating: 5, comment: "Premature review" },
  });
  assert.equal(prematureRev.status, 403, "Review before booking completion must be blocked");

  const compRes = await owner.req(`/api/bookings/${bookingId}`, {
    method: "PATCH",
    body: { action: "complete" },
  });
  assert.equal(compRes.status, 200);

  const revRes = await customer.req("/api/reviews", {
    method: "POST",
    body: {
      booking_id: bookingId,
      rating: 5,
      title: "Verified workflow review",
      comment: "Everything from booking to setup worked smoothly.",
    },
  });
  assert.equal(revRes.status, 201);

  const replyRes = await owner.req("/api/reviews", {
    method: "PATCH",
    body: { review_id: revRes.json.id, action: "reply", owner_reply: "Thank you for celebrating with us!" },
  });
  assert.equal(replyRes.status, 200);
  console.log("✓ Payment tracking, booking completion & review/reply workflow verified");

  // 9. Owner Creates New Hall -> Admin Approves -> Public Search Shows It
  const newHallName = `Test Pavilion ${Date.now()}`;
  const newHallRes = await owner.req("/api/halls", {
    method: "POST",
    body: {
      name: newHallName,
      hall_type: "party_hall",
      description: "Automated test venue created via API.",
      address_line: "MG Road",
      area: "MG Road",
      city: "Bengaluru",
      state: "Karnataka",
      pin_code: "560001",
      latitude: 12.9756,
      longitude: 77.6066,
      seating_capacity: 150,
      floating_capacity: 220,
    },
  });
  assert.equal(newHallRes.status, 201);
  assert.equal(newHallRes.json.approval_status, "pending");

  const adminLogin = await admin.req("/api/auth/login", {
    method: "POST",
    body: { email: "admin@utsavspace.in", password: "Admin@123" },
  });
  assert.equal(adminLogin.status, 200);

  const approveRes = await admin.req("/api/admin", {
    method: "PATCH",
    body: {
      action: "hall_status",
      hall_id: newHallRes.json.id,
      approval_status: "approved",
      is_verified: true,
    },
  });
  assert.equal(approveRes.status, 200);

  const verifySearch = await guest.req(`/api/halls?q=${encodeURIComponent(newHallName)}`);
  assert.equal(verifySearch.status, 200);
  assert.ok(verifySearch.json.halls.some((h) => h.id === newHallRes.json.id));
  console.log("✓ Owner hall submission -> Admin approval -> Live discovery verified");

  console.log("\nALL END-TO-END WORKFLOWS PASSED!");
}

run().catch((err) => {
  console.error("TEST FAILED:", err);
  process.exit(1);
});
