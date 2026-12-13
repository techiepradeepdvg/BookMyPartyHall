import type { PriceBreakdown, PricingPlan, SlotType } from "./types";

export const HALL_TYPE_LABELS: Record<string, string> = {
  party_hall: "Party Hall",
  convention_hall: "Convention Hall",
  marriage_hall: "Marriage Hall",
  banquet_hall: "Banquet Hall",
  rooftop_venue: "Rooftop Venue",
  resort_lawn: "Resort Lawn",
};

export const SLOT_TYPE_DEFAULTS: Record<
  SlotType,
  { label: string; defaultHours: number; description: string }
> = {
  half_day: {
    label: "Half Day",
    defaultHours: 5,
    description: "Ideal for birthdays, engagements & intimate gatherings (4–6 hrs)",
  },
  full_day: {
    label: "Full Day",
    defaultHours: 12,
    description: "Complete day access for weddings, corporate events & galas",
  },
  one_and_half_day: {
    label: "1.5 Days",
    defaultHours: 36,
    description: "Includes evening setup / sangeet + full wedding day",
  },
  two_days: {
    label: "Two Full Days",
    defaultHours: 48,
    description: "Multi-day conventions, destination weddings & exhibitions",
  },
  custom: {
    label: "Custom Duration",
    defaultHours: 6,
    description: "Choose your exact start and end date & time",
  },
};

export function formatINR(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

export function calculatePriceBreakdown(params: {
  plans: PricingPlan[];
  slotType: SlotType;
  startDatetime: string;
  endDatetime: string;
}): PriceBreakdown {
  const { plans, slotType, startDatetime, endDatetime } = params;
  const activePlans = plans.filter((p) => p.is_active);

  const startMs = new Date(startDatetime).getTime();
  const endMs = new Date(endDatetime).getTime();
  const rawHours = Math.max(1, (endMs - startMs) / (1000 * 60 * 60));
  const durationHours = Math.round(rawHours * 10) / 10;

  let plan = activePlans.find((p) => p.slot_type === slotType);

  if (!plan && slotType === "custom") {
    // Pick best matching plan based on duration
    plan =
      activePlans.find((p) => p.slot_type === "half_day") ||
      activePlans.find((p) => p.slot_type === "full_day") ||
      activePlans[0];
  }

  if (!plan) {
    plan = activePlans[0] || {
      id: "fallback",
      hall_id: "",
      slot_type: slotType,
      label: SLOT_TYPE_DEFAULTS[slotType].label,
      duration_hours: SLOT_TYPE_DEFAULTS[slotType].defaultHours,
      base_price: 15000,
      extra_hour_price: 2000,
      cleaning_fee: 1500,
      security_deposit: 5000,
      tax_percent: 18,
      advance_percent: 30,
      is_active: true,
    };
  }

  let baseAmount = Number(plan.base_price);
  let extraHours = 0;
  let extraHourAmount = 0;

  if (slotType === "custom") {
    // Scale cleanly if custom duration exceeds or spans multiple days
    const fullDayPlan = activePlans.find((p) => p.slot_type === "full_day");
    const halfDayPlan = activePlans.find((p) => p.slot_type === "half_day");
    if (durationHours <= (halfDayPlan?.duration_hours ?? 6) && halfDayPlan) {
      baseAmount = Number(halfDayPlan.base_price);
      if (durationHours > halfDayPlan.duration_hours) {
        extraHours = Math.ceil(durationHours - halfDayPlan.duration_hours);
        extraHourAmount = extraHours * Number(halfDayPlan.extra_hour_price || 0);
      }
    } else if (durationHours <= (fullDayPlan?.duration_hours ?? 12) && fullDayPlan) {
      baseAmount = Number(fullDayPlan.base_price);
    } else if (fullDayPlan) {
      const days = Math.floor(durationHours / 24);
      const remHours = durationHours - days * 24;
      if (days >= 1) {
        baseAmount = days * Number(fullDayPlan.base_price);
        extraHours = Math.ceil(remHours);
        extraHourAmount = extraHours * Number(fullDayPlan.extra_hour_price || Math.round(fullDayPlan.base_price / 10));
      } else {
        baseAmount = Number(fullDayPlan.base_price);
        extraHours = Math.max(0, Math.ceil(durationHours - fullDayPlan.duration_hours));
        extraHourAmount = extraHours * Number(fullDayPlan.extra_hour_price || 0);
      }
    } else {
      extraHours = Math.max(0, Math.ceil(durationHours - plan.duration_hours));
      extraHourAmount = extraHours * Number(plan.extra_hour_price || 0);
    }
  } else if (durationHours > plan.duration_hours + 0.25) {
    extraHours = Math.ceil(durationHours - plan.duration_hours);
    extraHourAmount = extraHours * Number(plan.extra_hour_price || 0);
  }

  const cleaningFee = Number(plan.cleaning_fee || 0);
  const additionalCharges = cleaningFee + extraHourAmount;
  const taxableSubtotal = baseAmount + additionalCharges;
  const taxPercent = Number(plan.tax_percent ?? 18);
  const taxAmount = Math.round((taxableSubtotal * taxPercent) / 100);
  const securityDeposit = Number(plan.security_deposit || 0);
  const totalAmount = Math.round(taxableSubtotal + taxAmount + securityDeposit);

  const advancePercent = Number(plan.advance_percent ?? 30);
  const advanceAmount = Math.round(((taxableSubtotal + taxAmount) * advancePercent) / 100);
  const balanceAmount = Math.max(0, totalAmount - advanceAmount);

  return {
    slotType,
    label: slotType === "custom" ? `Custom (${durationHours} hrs)` : plan.label,
    durationHours,
    baseAmount,
    extraHours,
    extraHourAmount,
    cleaningFee,
    additionalCharges,
    securityDeposit,
    taxPercent,
    taxAmount,
    totalAmount,
    advancePercent,
    advanceAmount,
    balanceAmount,
  };
}
