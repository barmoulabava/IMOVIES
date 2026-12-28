const CATEGORIES = ["REGULAR", "EXECUTIVE", "PREMIUM", "RECLINER"];
function roundToNearest5(value) {
  return Math.max(50, Math.round(value / 5) * 5);
}
function computeDynamicPricing(params) {
  const { show, bookedCount, lockedCount = 0, totalSeats } = params;
  const factors = [];
  const showDateObj = /* @__PURE__ */ new Date(`${show.date}T12:00:00Z`);
  const dayOfWeek = Number.isNaN(showDateObj.getTime()) ? -1 : showDateObj.getUTCDay();
  const hour = Number((show.startTime || "12:00").split(":")[0] || 12);
  if (dayOfWeek === 0 || dayOfWeek === 6) {
    factors.push({ type: "weekend", label: "Weekend Show", deltaPercent: 15 });
  } else if (dayOfWeek === 5 && hour >= 17) {
    factors.push({ type: "weekend", label: "Friday Evening", deltaPercent: 10 });
  }
  if (hour < 12) {
    factors.push({ type: "time", label: "Matinee Discount", deltaPercent: -10 });
  } else if (hour >= 18 && hour < 22) {
    factors.push({ type: "time", label: "Prime Time", deltaPercent: 10 });
  } else if (hour >= 22) {
    factors.push({ type: "time", label: "Late Show", deltaPercent: 5 });
  }
  const safeTotal = Math.max(1, totalSeats);
  const occupied = Math.min(safeTotal, Math.max(0, bookedCount + lockedCount));
  const occupancyPercent = Math.round(occupied / safeTotal * 100);
  if (occupancyPercent >= 80) {
    factors.push({ type: "occupancy", label: `High Demand (${occupancyPercent}% full)`, deltaPercent: 20 });
  } else if (occupancyPercent >= 50) {
    factors.push({ type: "occupancy", label: `Filling Fast (${occupancyPercent}% full)`, deltaPercent: 10 });
  }
  const rawDelta = factors.reduce((sum, f) => sum + f.deltaPercent, 0);
  const clampedDelta = Math.max(-15, Math.min(45, rawDelta));
  const multiplier = Number((1 + clampedDelta / 100).toFixed(2));
  const basePricing = {
    REGULAR: Number(show.pricing.REGULAR ?? 200),
    EXECUTIVE: Number(show.pricing.EXECUTIVE ?? 260),
    PREMIUM: Number(show.pricing.PREMIUM ?? 340),
    RECLINER: Number(show.pricing.RECLINER ?? 480)
  };
  const effectivePricing = { ...basePricing };
  for (const cat of CATEGORIES) {
    effectivePricing[cat] = clampedDelta === 0 ? basePricing[cat] : roundToNearest5(basePricing[cat] * multiplier);
  }
  return {
    basePricing,
    effectivePricing,
    multiplier,
    totalDeltaPercent: clampedDelta,
    occupancyPercent,
    factors,
    isSurge: clampedDelta > 0,
    isDiscount: clampedDelta < 0
  };
}
function calculateShowPricing(params) {
  const {
    show,
    seatIds,
    seatCategoryMap,
    settings,
    coupon,
    userCouponUsage = 0,
    dynamicPricing
  } = params;
  const seatDetails = seatIds.map((seatId) => {
    const category = seatCategoryMap.get(seatId) || "REGULAR";
    const basePrice = Number(show.pricing[category] ?? show.pricing.REGULAR ?? 200);
    const price = dynamicPricing ? Number(dynamicPricing.effectivePricing[category] ?? basePrice) : basePrice;
    return { seatId, category, price, basePrice };
  });
  const baseTicketSubtotal = seatDetails.reduce((sum, s) => sum + s.basePrice, 0);
  const ticketSubtotal = seatDetails.reduce((sum, s) => sum + s.price, 0);
  const dynamicAdjustment = ticketSubtotal - baseTicketSubtotal;
  const convenienceFee = seatDetails.length * settings.convenienceFeePerTicket;
  const taxAmount = Math.round((ticketSubtotal + convenienceFee) * settings.taxPercent / 100);
  let discountAmount = 0;
  let couponCode;
  let couponError;
  if (coupon) {
    const now = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    if (!coupon.active) {
      couponError = "This coupon is no longer active.";
    } else if (now < coupon.validFrom || now > coupon.validUntil) {
      couponError = "This coupon is outside its validity window.";
    } else if (coupon.usedCount >= coupon.totalLimit) {
      couponError = "This coupon has reached its redemption limit.";
    } else if (userCouponUsage >= coupon.perUserLimit) {
      couponError = "You have already reached the usage limit for this coupon.";
    } else if (ticketSubtotal < coupon.minAmount) {
      couponError = `Minimum ticket subtotal of ₹${coupon.minAmount} required for ${coupon.code}.`;
    } else if (coupon.applicableMovieIds.length > 0 && !coupon.applicableMovieIds.includes(show.movieId)) {
      couponError = "This coupon does not apply to the selected movie.";
    } else if (coupon.applicableTheatreIds.length > 0 && !coupon.applicableTheatreIds.includes(show.theatreId)) {
      couponError = "This coupon does not apply to the selected theatre.";
    } else {
      if (coupon.discountType === "FLAT") {
        discountAmount = Math.min(coupon.value, coupon.maxDiscount || coupon.value, ticketSubtotal);
      } else {
        const pct = Math.round(ticketSubtotal * coupon.value / 100);
        discountAmount = Math.min(pct, coupon.maxDiscount, ticketSubtotal);
      }
      couponCode = coupon.code;
    }
  }
  const grandTotal = Math.max(0, ticketSubtotal + convenienceFee + taxAmount - discountAmount);
  return {
    pricing: {
      ticketSubtotal,
      baseTicketSubtotal,
      dynamicAdjustment,
      dynamicFactors: dynamicPricing?.factors || [],
      dynamicMultiplier: dynamicPricing?.multiplier ?? 1,
      occupancyPercent: dynamicPricing?.occupancyPercent ?? 0,
      convenienceFee,
      taxAmount,
      discountAmount,
      couponCode,
      grandTotal,
      seatCount: seatDetails.length,
      seatDetails
    },
    couponError
  };
}
function calculateCancellationRefund(params) {
  const { booking, show, settings } = params;
  if (booking.status !== "CONFIRMED") {
    return {
      eligible: false,
      reason: "Only confirmed bookings can be cancelled for a refund.",
      refundAmount: 0,
      fee: 0,
      minutesUntilShow: 0
    };
  }
  const showDateTime = /* @__PURE__ */ new Date(`${show.date}T${show.startTime}:00`);
  const diffMs = showDateTime.getTime() - Date.now();
  const minutesUntilShow = Math.floor(diffMs / 6e4);
  if (minutesUntilShow < settings.cancellationCutoffMinutes) {
    return {
      eligible: false,
      reason: `Cancellations close ${settings.cancellationCutoffMinutes} minutes before showtime.`,
      refundAmount: 0,
      fee: 0,
      minutesUntilShow
    };
  }
  const refundableBase = Math.max(0, booking.pricing.ticketSubtotal - booking.pricing.discountAmount);
  const fee = Math.round(refundableBase * settings.cancellationFeePercent / 100);
  const refundAmount = Math.max(0, refundableBase - fee);
  return {
    eligible: true,
    refundAmount,
    fee,
    minutesUntilShow
  };
}
export {
  calculateCancellationRefund,
  calculateShowPricing,
  computeDynamicPricing
};
