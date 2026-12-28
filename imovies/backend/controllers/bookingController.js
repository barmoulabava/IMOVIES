import crypto from "crypto";
import PDFDocument from "pdfkit";
import QRCode from "qrcode";
import { z } from "zod";
import { env, hasRazorpayKeys } from "../config/env.js";
import { store } from "../config/store.js";
import { calculateCancellationRefund, calculateShowPricing, computeDynamicPricing } from "../services/pricing.js";
import { emitAdminAnalyticsUpdate, emitSeatUpdate, emitUserNotification } from "../services/socketService.js";
import { pushNotification } from "../utils/notifications.js";
import {
  createBookingRef,
  signQrReference,
  verifyQrReference,
  verifyRazorpaySignature,
  verifyWebhookSignature
} from "../utils/security.js";

const lockSeatsSchema = z.object({
  showId: z.string().min(1),
  seatIds: z.array(z.string().min(2).max(6)).min(1),
  couponCode: z.string().max(24).optional()
});

export async function lockSeats(req, res) {
  const parsed = lockSeatsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, message: "Please select at least one valid seat." });
    return;
  }
  const uniqueSeats = Array.from(new Set(parsed.data.seatIds.map((s) => s.toUpperCase())));
  const outcome = await store.mutate((db) => {
    const show = db.shows.find((s) => s.id === parsed.data.showId && s.active && !s.cancelled);
    if (!show) return { status: 404, message: "This show is no longer available." };
    const screen = db.screens.find((s) => s.id === show.screenId);
    if (!screen) return { status: 404, message: "Screen not found." };
    if (uniqueSeats.length > db.settings.maxSeatsPerBooking) {
      return {
        status: 400,
        message: `You can book up to ${db.settings.maxSeatsPerBooking} seats per transaction.`
      };
    }
    const seatMap = new Map(screen.seats.map((s) => [s.seatId, s]));
    const categoryMap = /* @__PURE__ */ new Map();
    for (const seatId of uniqueSeats) {
      const def = seatMap.get(seatId);
      if (!def || def.disabled) {
        return { status: 400, message: `Seat ${seatId} is unavailable.` };
      }
      categoryMap.set(seatId, def.category);
    }
    const booked = /* @__PURE__ */ new Set();
    for (const b of db.bookings) {
      if (b.showId === show.id && b.status === "CONFIRMED") {
        for (const s of b.seats) booked.add(s.seatId);
      }
    }
    const alreadyBooked = uniqueSeats.find((s) => booked.has(s));
    if (alreadyBooked) {
      return { status: 409, message: `Seat ${alreadyBooked} has already been booked.` };
    }
    const now = Date.now();
    const conflictLock = db.seatLocks.find(
      (l) => l.showId === show.id && uniqueSeats.includes(l.seatId) && l.userId !== req.user.id && new Date(l.expiresAt).getTime() > now
    );
    if (conflictLock) {
      return {
        status: 409,
        message: `Seat ${conflictLock.seatId} is currently locked by another guest. Please choose a different seat.`
      };
    }
    db.seatLocks = db.seatLocks.filter((l) => !(l.showId === show.id && l.userId === req.user.id));
    for (const prevBooking of db.bookings) {
      if (prevBooking.showId === show.id && prevBooking.userId === req.user.id && (prevBooking.status === "LOCKED" || prevBooking.status === "PENDING_PAYMENT")) {
        prevBooking.status = "EXPIRED";
        prevBooking.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
      }
    }
    const expiresAt = new Date(now + db.settings.seatLockMinutes * 60 * 1e3).toISOString();
    const sessionId = crypto.randomUUID();
    for (const seatId of uniqueSeats) {
      db.seatLocks.push({
        id: `lck_${crypto.randomUUID().slice(0, 8)}`,
        showId: show.id,
        seatId,
        userId: req.user.id,
        sessionId,
        expiresAt,
        createdAt: new Date(now).toISOString()
      });
    }
    const coupon = parsed.data.couponCode ? db.coupons.find((c) => c.code === parsed.data.couponCode.trim().toUpperCase()) : null;
    const userCouponUsage = coupon ? db.bookings.filter(
      (b) => b.userId === req.user.id && b.status === "CONFIRMED" && b.pricing.couponCode === coupon.code
    ).length : 0;
    const activeOtherLocks = db.seatLocks.filter(
      (l) => l.showId === show.id && l.userId !== req.user.id && new Date(l.expiresAt).getTime() > now
    ).length;
    const dynamicPricing = computeDynamicPricing({
      show,
      bookedCount: booked.size,
      lockedCount: activeOtherLocks + uniqueSeats.length,
      totalSeats: screen.seats.length
    });
    const { pricing, couponError } = calculateShowPricing({
      show,
      seatIds: uniqueSeats,
      seatCategoryMap: categoryMap,
      settings: db.settings,
      coupon,
      userCouponUsage,
      dynamicPricing
    });
    const booking = {
      id: `bkg_${crypto.randomUUID().slice(0, 8)}`,
      bookingRef: createBookingRef(),
      userId: req.user.id,
      showId: show.id,
      movieId: show.movieId,
      theatreId: show.theatreId,
      screenId: show.screenId,
      seats: pricing.seatDetails,
      pricing,
      status: "LOCKED",
      lockExpiresAt: expiresAt,
      createdAt: new Date(now).toISOString(),
      updatedAt: new Date(now).toISOString()
    };
    db.bookings.unshift(booking);
    return { status: 201, booking, couponError };
  });
  if ("message" in outcome) {
    res.status(outcome.status).json({ success: false, message: outcome.message });
    return;
  }
  emitSeatUpdate(outcome.booking.showId, { reason: "seat-locked", seats: uniqueSeats });
  res.status(201).json({
    success: true,
    data: { booking: outcome.booking, couponError: outcome.couponError }
  });
}

export async function applyCoupon(req, res) {
  const bookingId = String(req.params.id);
  const code = String(req.body?.couponCode || "").trim().toUpperCase();
  const out = await store.mutate((db) => {
    const booking = db.bookings.find((b) => b.id === bookingId && b.userId === req.user.id);
    if (!booking) return { status: 404, message: "Booking not found." };
    if (booking.status !== "LOCKED" && booking.status !== "PENDING_PAYMENT") {
      return { status: 400, message: "Coupon can only be applied before payment." };
    }
    const show = db.shows.find((s) => s.id === booking.showId);
    if (!show) return { status: 404, message: "Show not found." };
    const coupon = code ? db.coupons.find((c) => c.code === code) : null;
    if (code && !coupon) {
      return { status: 404, message: `Coupon "${code}" was not found.` };
    }
    const userCouponUsage = coupon ? db.bookings.filter(
      (b) => b.userId === req.user.id && b.status === "CONFIRMED" && b.pricing.couponCode === coupon.code
    ).length : 0;
    const screenForPricing = db.screens.find((s) => s.id === show.screenId);
    const bookedForPricing = db.bookings.filter((b) => b.showId === show.id && b.status === "CONFIRMED").reduce((acc, b) => acc + b.seats.length, 0);
    const lockedForPricing = db.seatLocks.filter(
      (l) => l.showId === show.id && new Date(l.expiresAt).getTime() > Date.now()
    ).length;
    const dynamicPricing = computeDynamicPricing({
      show,
      bookedCount: bookedForPricing,
      lockedCount: lockedForPricing,
      totalSeats: screenForPricing?.seats.length || 1
    });
    const categoryMap = new Map(booking.seats.map((s) => [s.seatId, s.category]));
    const { pricing, couponError } = calculateShowPricing({
      show,
      seatIds: booking.seats.map((s) => s.seatId),
      seatCategoryMap: categoryMap,
      settings: db.settings,
      coupon,
      userCouponUsage,
      dynamicPricing
    });
    if (couponError) {
      return { status: 400, message: couponError };
    }
    booking.pricing = pricing;
    booking.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    return { status: 200, booking };
  });
  if ("message" in out) {
    res.status(out.status).json({ success: false, message: out.message });
    return;
  }
  res.json({ success: true, data: out.booking });
}

export async function releaseBooking(req, res) {
  const bookingId = String(req.params.id);
  const released = await store.mutate((db) => {
    const booking = db.bookings.find((b) => b.id === bookingId && b.userId === req.user.id);
    if (!booking || booking.status !== "LOCKED" && booking.status !== "PENDING_PAYMENT") return null;
    booking.status = "EXPIRED";
    booking.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    const seats = booking.seats.map((s) => s.seatId);
    const seatSet = new Set(seats);
    db.seatLocks = db.seatLocks.filter(
      (l) => !(l.showId === booking.showId && l.userId === req.user.id && seatSet.has(l.seatId))
    );
    return { showId: booking.showId, seats };
  });
  if (released) emitSeatUpdate(released.showId, { reason: "seat-released", seats: released.seats });
  res.json({ success: true });
}

export function getMyBookings(req, res) {
  const db = store.read();
  const movieMap = new Map(db.movies.map((m) => [m.id, m]));
  const theatreMap = new Map(db.theatres.map((t) => [t.id, t]));
  const screenMap = new Map(db.screens.map((s) => [s.id, s]));
  const showMap = new Map(db.shows.map((s) => [s.id, s]));
  const rows = db.bookings.filter((b) => b.userId === req.user.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((b) => {
    const show = showMap.get(b.showId);
    const payment = db.payments.find((p) => p.bookingId === b.id);
    const refund = db.refunds.find((r) => r.bookingId === b.id);
    const cancellation = show && b.status === "CONFIRMED" ? calculateCancellationRefund({ booking: b, show, settings: db.settings }) : { eligible: false, refundAmount: 0, fee: 0, minutesUntilShow: 0 };
    return {
      ...b,
      movie: movieMap.get(b.movieId),
      theatre: theatreMap.get(b.theatreId),
      screenName: screenMap.get(b.screenId)?.name || "",
      show,
      payment,
      refund,
      cancellation
    };
  });
  res.json({ success: true, data: rows });
}

export async function cancelBooking(req, res) {
  const bookingId = String(req.params.id);
  const outcome = await store.mutate((db) => {
    const booking = db.bookings.find((b) => b.id === bookingId);
    if (!booking) return { status: 404, message: "Booking not found." };
    if (booking.userId !== req.user.id && req.user.role !== "ADMIN") {
      return { status: 403, message: "Not authorized to cancel this booking." };
    }
    const show = db.shows.find((s) => s.id === booking.showId);
    if (!show) return { status: 404, message: "Show not found." };
    const eligibility = calculateCancellationRefund({ booking, show, settings: db.settings });
    if (!eligibility.eligible) {
      return { status: 400, message: eligibility.reason || "This booking is not eligible for cancellation." };
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    booking.status = "REFUNDED";
    booking.cancelledAt = now;
    booking.cancellationReason = String(req.body?.reason || "Cancelled by customer");
    booking.updatedAt = now;
    const payment = db.payments.find((p) => p.bookingId === booking.id);
    if (payment) {
      payment.status = "REFUNDED";
      payment.updatedAt = now;
    }
    const refund = {
      id: `ref_${crypto.randomUUID().slice(0, 8)}`,
      bookingId: booking.id,
      paymentId: payment?.id || "",
      userId: booking.userId,
      amount: eligibility.refundAmount,
      cancellationFee: eligibility.fee,
      reason: booking.cancellationReason,
      status: "COMPLETED",
      providerRefundRef: `rfnd_${crypto.randomBytes(6).toString("hex")}`,
      createdAt: now,
      completedAt: now
    };
    db.refunds.unshift(refund);
    const ticket = db.tickets.find((t) => t.bookingId === booking.id);
    if (ticket) ticket.status = "REFUNDED";
    const notice = pushNotification(
      db,
      booking.userId,
      "REFUND",
      "Booking cancelled & refund processed",
      `₹${refund.amount} will reflect for booking ${booking.bookingRef} (Ref: ${refund.providerRefundRef}).`,
      "/dashboard"
    );
    return { status: 200, booking, refund, notice };
  });
  if ("message" in outcome) {
    res.status(outcome.status).json({ success: false, message: outcome.message });
    return;
  }
  emitSeatUpdate(outcome.booking.showId, { reason: "booking-cancelled" });
  emitUserNotification(outcome.booking.userId, { notification: outcome.notice });
  emitAdminAnalyticsUpdate();
  res.json({ success: true, data: { booking: outcome.booking, refund: outcome.refund } });
}

export async function createPaymentOrder(req, res) {
  const bookingId = String(req.body?.bookingId || "");
  const outcome = await store.mutate(async (db) => {
    const booking = db.bookings.find((b) => b.id === bookingId && b.userId === req.user.id);
    if (!booking) return { status: 404, message: "Booking not found." };
    if (booking.status !== "LOCKED" && booking.status !== "PENDING_PAYMENT") {
      return { status: 400, message: "This booking is not awaiting payment." };
    }
    if (new Date(booking.lockExpiresAt).getTime() <= Date.now()) {
      booking.status = "EXPIRED";
      return { status: 409, message: "Your seat lock expired. Please re-select your seats." };
    }
    const amount = booking.pricing.grandTotal;
    const providerOrderId = `order_${crypto.randomBytes(8).toString("hex")}`;
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const idempotencyKey = `${booking.id}:${amount}`;
    let payment = db.payments.find((p) => p.bookingId === booking.id && p.status === "CREATED");
    if (!payment) {
      payment = {
        id: `pay_${crypto.randomUUID().slice(0, 8)}`,
        bookingId: booking.id,
        userId: req.user.id,
        provider: hasRazorpayKeys() ? "RAZORPAY" : "RAZORPAY_TEST_SIMULATED",
        providerOrderId,
        amount,
        currency: "INR",
        status: "CREATED",
        idempotencyKey,
        createdAt: now,
        updatedAt: now
      };
      db.payments.unshift(payment);
    }
    booking.status = "PENDING_PAYMENT";
    booking.paymentId = payment.id;
    booking.updatedAt = now;
    return {
      status: 200,
      payment,
      booking,
      razorpayKeyId: env.razorpayKeyId || null,
      mode: payment.provider
    };
  });
  if ("message" in outcome) {
    res.status(outcome.status).json({ success: false, message: outcome.message });
    return;
  }
  res.json({
    success: true,
    data: {
      paymentId: outcome.payment.id,
      orderId: outcome.payment.providerOrderId,
      amount: outcome.payment.amount,
      amountPaise: outcome.payment.amount * 100,
      currency: "INR",
      razorpayKeyId: outcome.razorpayKeyId,
      mode: outcome.mode,
      bookingRef: outcome.booking.bookingRef
    }
  });
}

function confirmBookingAtomically(db, booking, payment, providerPaymentId, method, actorUser) {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const showBookedByOthers = db.bookings.some(
    (other) => other.id !== booking.id && other.showId === booking.showId && other.status === "CONFIRMED" && other.seats.some((os) => booking.seats.some((bs) => bs.seatId === os.seatId))
  );
  if (showBookedByOthers) {
    payment.status = "REFUNDED";
    payment.providerPaymentId = providerPaymentId;
    payment.updatedAt = now;
    booking.status = "REFUNDED";
    booking.updatedAt = now;
    db.refunds.unshift({
      id: `ref_${crypto.randomUUID().slice(0, 8)}`,
      bookingId: booking.id,
      paymentId: payment.id,
      userId: booking.userId,
      amount: payment.amount,
      cancellationFee: 0,
      reason: "Automatic refund — seat lock expired before payment arrived and seats were sold.",
      status: "COMPLETED",
      providerRefundRef: `rfnd_${crypto.randomBytes(6).toString("hex")}`,
      createdAt: now,
      completedAt: now
    });
    const notice2 = pushNotification(
      db,
      booking.userId,
      "REFUND",
      "Seats sold after lock expiry — refunded",
      `Your payment for ${booking.bookingRef} was automatically refunded because the selected seats were booked after your timer expired.`,
      "/dashboard"
    );
    return { autoRefunded: true, notice: notice2 };
  }
  payment.status = "SUCCESS";
  payment.providerPaymentId = providerPaymentId;
  payment.method = method;
  payment.verifiedAt = now;
  payment.updatedAt = now;
  booking.status = "CONFIRMED";
  booking.updatedAt = now;
  const seatSet = new Set(booking.seats.map((s) => s.seatId));
  db.seatLocks = db.seatLocks.filter((l) => !(l.showId === booking.showId && seatSet.has(l.seatId)));
  if (booking.pricing.couponCode) {
    const coupon = db.coupons.find((c) => c.code === booking.pricing.couponCode);
    if (coupon) coupon.usedCount += 1;
  }
  const ticket = {
    id: `tkt_${crypto.randomUUID().slice(0, 8)}`,
    bookingId: booking.id,
    bookingRef: booking.bookingRef,
    userId: booking.userId,
    showId: booking.showId,
    movieId: booking.movieId,
    theatreId: booking.theatreId,
    screenId: booking.screenId,
    seats: booking.seats.map((s) => s.seatId),
    customerName: actorUser?.name || db.users.find((u) => u.id === booking.userId)?.name || "Guest",
    qrPayload: signQrReference(booking.bookingRef),
    status: "ACTIVE",
    createdAt: now
  };
  db.tickets.unshift(ticket);
  booking.ticketId = ticket.id;
  const movie = db.movies.find((m) => m.id === booking.movieId);
  const notice = pushNotification(
    db,
    booking.userId,
    "BOOKING",
    "Booking confirmed",
    `${movie?.title || "Movie"} · Seats ${ticket.seats.join(", ")} · Ref ${booking.bookingRef}. Your digital QR ticket is ready.`,
    `/tickets/${ticket.id}`
  );
  return { autoRefunded: false, ticket, notice };
}

export async function verifyPayment(req, res) {
  const { orderId, paymentId, signature, simulatedResult, method } = req.body;
  if (!orderId) {
    res.status(400).json({ success: false, message: "Order ID is required." });
    return;
  }
  const outcome = await store.mutate((db) => {
    const payment = db.payments.find((p) => p.providerOrderId === orderId && p.userId === req.user.id);
    if (!payment) return { status: 404, message: "Payment order not found." };
    if (payment.status === "SUCCESS") {
      const booking2 = db.bookings.find((b) => b.id === payment.bookingId);
      const ticket = db.tickets.find((t) => t.bookingId === payment.bookingId);
      return { status: 200, alreadyProcessed: true, booking: booking2, ticket, payment };
    }
    const booking = db.bookings.find((b) => b.id === payment.bookingId);
    if (!booking) return { status: 404, message: "Associated booking not found." };
    if (payment.provider === "RAZORPAY") {
      if (!paymentId || !signature || !verifyRazorpaySignature(orderId, paymentId, signature)) {
        payment.status = "FAILED";
        payment.failureReason = "Payment signature verification failed.";
        payment.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
        return { status: 400, message: "Payment signature could not be verified." };
      }
      const resConfirm2 = confirmBookingAtomically(db, booking, payment, paymentId, method || "Razorpay", req.user);
      return { status: 200, booking, payment, ...resConfirm2 };
    }
    if (simulatedResult === "FAILED") {
      payment.status = "FAILED";
      payment.failureReason = "Test payment declined by user.";
      payment.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
      const notice = pushNotification(
        db,
        booking.userId,
        "PAYMENT",
        "Payment failed",
        `Test payment for booking ${booking.bookingRef} did not complete. Your lock remains active until expiry.`
      );
      return { status: 402, message: "Test payment declined.", notice };
    }
    const testPayId = `pay_test_${crypto.randomBytes(6).toString("hex")}`;
    const resConfirm = confirmBookingAtomically(
      db,
      booking,
      payment,
      testPayId,
      method || "UPI / Card (Test Mode)",
      req.user
    );
    return { status: 200, booking, payment, ...resConfirm };
  });
  if ("message" in outcome) {
    if ("notice" in outcome && outcome.notice) {
      emitUserNotification(req.user.id, { notification: outcome.notice });
    }
    res.status(outcome.status).json({ success: false, message: outcome.message });
    return;
  }
  emitSeatUpdate(outcome.booking.showId, { reason: "booking-confirmed" });
  if ("notice" in outcome && outcome.notice) {
    emitUserNotification(req.user.id, { notification: outcome.notice });
  }
  emitAdminAnalyticsUpdate();
  res.json({
    success: true,
    data: {
      booking: outcome.booking,
      payment: outcome.payment,
      ticket: "ticket" in outcome ? outcome.ticket : void 0,
      autoRefunded: "autoRefunded" in outcome ? outcome.autoRefunded : false
    }
  });
}

export async function handlePaymentWebhook(req, res) {
  const sig = String(req.headers["x-razorpay-signature"] || "");
  const rawBody = req.rawBody;
  if (!rawBody || !verifyWebhookSignature(rawBody, sig)) {
    res.status(400).json({ success: false, message: "Invalid webhook signature." });
    return;
  }
  const event = JSON.parse(rawBody.toString("utf-8"));
  const entity = event.payload?.payment?.entity;
  if (!entity?.order_id) {
    res.json({ received: true });
    return;
  }
  const eventId = `${event.event}:${entity.id}`;
  await store.mutate((db) => {
    if (db.webhookEvents.some((e) => e.eventId === eventId)) return;
    db.webhookEvents.push({ eventId, processedAt: (/* @__PURE__ */ new Date()).toISOString() });
    const payment = db.payments.find((p) => p.providerOrderId === entity.order_id);
    const booking = payment ? db.bookings.find((b) => b.id === payment.bookingId) : void 0;
    if (payment && booking && payment.status !== "SUCCESS" && event.event === "payment.captured") {
      confirmBookingAtomically(db, booking, payment, entity.id, entity.method || "Razorpay", void 0);
    }
  });
  res.json({ received: true });
}

export function getMyPayments(req, res) {
  const db = store.read();
  const bMap = new Map(db.bookings.map((b) => [b.id, b.bookingRef]));
  const list = db.payments.filter((p) => p.userId === req.user.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((p) => ({ ...p, bookingRef: bMap.get(p.bookingId) || "" }));
  res.json({ success: true, data: list });
}

export async function getMyTickets(req, res) {
  const db = store.read();
  const movieMap = new Map(db.movies.map((m) => [m.id, m]));
  const theatreMap = new Map(db.theatres.map((t) => [t.id, t]));
  const screenMap = new Map(db.screens.map((s) => [s.id, s]));
  const showMap = new Map(db.shows.map((s) => [s.id, s]));
  const list = await Promise.all(
    db.tickets.filter((t) => t.userId === req.user.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(async (t) => ({
      ...t,
      qrDataUrl: await QRCode.toDataURL(t.qrPayload, {
        margin: 1,
        width: 240,
        color: { dark: "#050505", light: "#FFFFFF" }
      }),
      movie: movieMap.get(t.movieId),
      theatre: theatreMap.get(t.theatreId),
      screenName: screenMap.get(t.screenId)?.name || "",
      show: showMap.get(t.showId),
      paymentStatus: db.payments.find((p) => p.bookingId === t.bookingId)?.status || "SUCCESS"
    }))
  );
  res.json({ success: true, data: list });
}

export async function getTicketById(req, res) {
  const id = String(req.params.id);
  const db = store.read();
  const ticket = db.tickets.find((t) => t.id === id || t.bookingRef === id);
  if (!ticket) {
    res.status(404).json({ success: false, message: "Ticket not found." });
    return;
  }
  if (ticket.userId !== req.user.id && req.user.role !== "ADMIN" && req.user.role !== "TICKET_STAFF") {
    res.status(403).json({ success: false, message: "You cannot view another user’s ticket." });
    return;
  }
  const qrDataUrl = await QRCode.toDataURL(ticket.qrPayload, {
    margin: 1,
    width: 280,
    color: { dark: "#050505", light: "#FFFFFF" }
  });
  res.json({
    success: true,
    data: {
      ...ticket,
      qrDataUrl,
      movie: db.movies.find((m) => m.id === ticket.movieId),
      theatre: db.theatres.find((t) => t.id === ticket.theatreId),
      screenName: db.screens.find((s) => s.id === ticket.screenId)?.name || "",
      show: db.shows.find((s) => s.id === ticket.showId),
      booking: db.bookings.find((b) => b.id === ticket.bookingId),
      paymentStatus: db.payments.find((p) => p.bookingId === ticket.bookingId)?.status || "SUCCESS"
    }
  });
}

export async function downloadTicketPdf(req, res) {
  const id = String(req.params.id);
  const db = store.read();
  const ticket = db.tickets.find((t) => t.id === id);
  if (!ticket) {
    res.status(404).json({ success: false, message: "Ticket not found." });
    return;
  }
  if (ticket.userId !== req.user.id && req.user.role !== "ADMIN") {
    res.status(403).json({ success: false, message: "Forbidden." });
    return;
  }
  const movie = db.movies.find((m) => m.id === ticket.movieId);
  const theatre = db.theatres.find((t) => t.id === ticket.theatreId);
  const show = db.shows.find((s) => s.id === ticket.showId);
  const screen = db.screens.find((s) => s.id === ticket.screenId);
  const qrBuffer = await QRCode.toBuffer(ticket.qrPayload, { width: 220, margin: 1 });
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="IMOVIES-${ticket.bookingRef}.pdf"`);
  const doc = new PDFDocument({ size: "A5", margin: 36 });
  doc.pipe(res);
  doc.rect(0, 0, doc.page.width, 72).fill("#050505");
  doc.fillColor("#FF1A1A").fontSize(22).text("IMOVIES", 36, 26);
  doc.fillColor("#FFFFFF").fontSize(10).text("DIGITAL ADMIT PASS", 36, 52);
  doc.fillColor("#111115").fontSize(16).text(movie?.title || "Movie", 36, 98);
  doc.fontSize(10).fillColor("#444444");
  doc.text(`Booking Reference: ${ticket.bookingRef}`, 36, 126);
  doc.text(`Guest: ${ticket.customerName}`, 36, 144);
  doc.text(`Theatre: ${theatre?.name || ""}`, 36, 162);
  doc.text(`Screen: ${screen?.name || ""}`, 36, 180);
  doc.text(`Show: ${show?.date || ""} at ${show?.startTime || ""} (${show?.format || ""})`, 36, 198);
  doc.text(`Seats: ${ticket.seats.join(", ")}`, 36, 216);
  doc.text(`Status: ${ticket.status}`, 36, 234);
  doc.image(qrBuffer, 36, 268, { width: 150 });
  doc.fontSize(8).fillColor("#666666").text("Present this signed QR code once at the auditorium gate.", 36, 430);
  doc.end();
}

export async function verifyTicketQr(req, res) {
  const code = String(req.body?.code || "").trim();
  const expectedTheatreId = req.body?.theatreId ? String(req.body.theatreId) : "";
  if (!code) {
    res.status(400).json({ success: false, message: "Enter or scan a QR payload or booking reference." });
    return;
  }
  const parsed = verifyQrReference(code);
  const result = await store.mutate((db) => {
    const log = (outcome, reason, ref) => {
      db.scanLogs.unshift({
        id: `scn_${crypto.randomUUID().slice(0, 8)}`,
        ticketRef: ref,
        staffId: req.user.id,
        staffEmail: req.user.email,
        outcome,
        reason,
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      });
    };
    if (!parsed.valid || !parsed.bookingRef) {
      log("REJECTED", "Invalid or tampered QR signature.", code.slice(0, 32));
      return { allowed: false, reason: "Invalid or tampered QR signature." };
    }
    const ticket = db.tickets.find((t) => t.bookingRef === parsed.bookingRef);
    if (!ticket) {
      log("REJECTED", "Ticket not found in database.", parsed.bookingRef);
      return { allowed: false, reason: "No ticket found for this reference." };
    }
    const payment = db.payments.find((p) => p.bookingId === ticket.bookingId);
    if (!payment || payment.status !== "SUCCESS") {
      log("REJECTED", `Payment status is ${payment?.status || "UNPAID"}.`, ticket.bookingRef);
      return { allowed: false, reason: `Ticket unpaid or refunded (${payment?.status || "UNPAID"}).` };
    }
    if (ticket.status === "USED") {
      log("REJECTED", `Already redeemed at ${ticket.usedAt}.`, ticket.bookingRef);
      return {
        allowed: false,
        reason: `Ticket already used on ${new Date(ticket.usedAt).toLocaleString()}${ticket.verifiedBy ? ` (verified by ${ticket.verifiedBy})` : ""}. Duplicate entry rejected.`,
        alreadyUsed: true,
        previousScan: {
          bookingRef: ticket.bookingRef,
          usedAt: ticket.usedAt,
          verifiedBy: ticket.verifiedBy || "Staff",
          seats: ticket.seats
        }
      };
    }
    if (ticket.status === "CANCELLED" || ticket.status === "REFUNDED") {
      log("REJECTED", `Ticket status is ${ticket.status}.`, ticket.bookingRef);
      return { allowed: false, reason: `Ticket has been ${ticket.status.toLowerCase()}.` };
    }
    if (expectedTheatreId && ticket.theatreId !== expectedTheatreId) {
      log("REJECTED", "Wrong theatre gate.", ticket.bookingRef);
      return { allowed: false, reason: "Wrong theatre — this ticket belongs to a different location." };
    }
    ticket.status = "USED";
    ticket.usedAt = (/* @__PURE__ */ new Date()).toISOString();
    ticket.verifiedBy = req.user.email;
    const movie = db.movies.find((m) => m.id === ticket.movieId);
    const theatre = db.theatres.find((t) => t.id === ticket.theatreId);
    const show = db.shows.find((s) => s.id === ticket.showId);
    log("ALLOWED", `Verified ${ticket.seats.join(", ")} for ${movie?.title || "Movie"}.`, ticket.bookingRef);
    return {
      allowed: true,
      reason: "Valid ticket — entry granted.",
      ticket: {
        bookingRef: ticket.bookingRef,
        customerName: ticket.customerName,
        movieTitle: movie?.title || "",
        theatreName: theatre?.name || "",
        showDate: show?.date || "",
        showTime: show?.startTime || "",
        seats: ticket.seats,
        usedAt: ticket.usedAt
      }
    };
  });
  if (result.allowed) {
    emitAdminAnalyticsUpdate();
  }
  res.json({ success: true, data: result });
}
