import mongoose, { Schema } from "mongoose";
const UserSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true, index: true },
    phone: { type: String, default: "" },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ["CLIENT", "ADMIN", "TICKET_STAFF"], default: "CLIENT" },
    active: { type: Boolean, default: true },
    city: { type: String, default: "Hyderabad" },
    preferredLanguage: { type: String, enum: ["en", "te"], default: "en" }
  },
  { timestamps: true }
);
const MovieSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    slug: { type: String, required: true, unique: true, index: true },
    tmdbId: { type: Number, sparse: true, unique: true },
    title: { type: String, required: true, index: "text" },
    teluguTitle: { type: String, default: "" },
    synopsis: { type: String, default: "" },
    originalLanguage: { type: String, index: true },
    genres: [{ type: String, index: true }],
    durationMinutes: { type: Number, default: 140 },
    certification: { type: String, default: "UA" },
    releaseDate: { type: String, default: "" },
    releaseDateConfirmed: { type: Boolean, default: true },
    status: { type: String, enum: ["NOW_SHOWING", "COMING_SOON", "ARCHIVED"], index: true },
    formats: [String],
    rating: { type: Number, default: null },
    ratingSource: { type: String, default: "TMDB" },
    posterUrl: { type: String, default: "" },
    backdropUrl: { type: String, default: "" },
    trailerYoutubeKey: { type: String, default: "" },
    cast: [{ name: String, role: String }],
    director: { type: String, default: "" },
    featured: { type: Boolean, default: false }
  },
  { timestamps: true }
);
const TheatreSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    address: { type: String, required: true },
    city: { type: String, required: true, index: true },
    state: { type: String, default: "Telangana" },
    pincode: { type: String, default: "" },
    coordinates: { lat: Number, lng: Number },
    facilities: [String],
    contactPhone: { type: String, default: "" },
    active: { type: Boolean, default: true }
  },
  { timestamps: true }
);
const ScreenSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    theatreId: { type: String, required: true, index: true },
    name: { type: String, required: true },
    screenNumber: { type: Number, required: true },
    rows: { type: Number, required: true },
    columns: { type: Number, required: true },
    layoutPreset: { type: String, enum: ["DIAMOND", "RECTANGULAR"], default: "DIAMOND" },
    categories: { type: Schema.Types.Mixed, required: true },
    cleaningBufferMinutes: { type: Number, default: 20 },
    seats: { type: [Schema.Types.Mixed], default: [] },
    active: { type: Boolean, default: true }
  },
  { timestamps: true }
);
const ShowSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    movieId: { type: String, required: true, index: true },
    theatreId: { type: String, required: true, index: true },
    screenId: { type: String, required: true, index: true },
    date: { type: String, required: true, index: true },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    language: { type: String, required: true },
    format: { type: String, required: true },
    pricing: { type: Schema.Types.Mixed, required: true },
    active: { type: Boolean, default: true },
    cancelled: { type: Boolean, default: false }
  },
  { timestamps: true }
);
ShowSchema.index({ screenId: 1, date: 1, startTime: 1 });
const SeatLockSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    showId: { type: String, required: true },
    seatId: { type: String, required: true },
    userId: { type: String, required: true },
    sessionId: { type: String, required: true },
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } }
  },
  { timestamps: true }
);
SeatLockSchema.index({ showId: 1, seatId: 1 }, { unique: true });
const BookingSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    bookingRef: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    showId: { type: String, required: true, index: true },
    movieId: { type: String, required: true },
    theatreId: { type: String, required: true },
    screenId: { type: String, required: true },
    seats: { type: [Schema.Types.Mixed], required: true },
    pricing: { type: Schema.Types.Mixed, required: true },
    status: { type: String, required: true, index: true },
    paymentId: String,
    ticketId: String,
    lockExpiresAt: Date
  },
  { timestamps: true }
);
const PaymentSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    bookingId: { type: String, required: true, index: true },
    userId: { type: String, required: true, index: true },
    provider: { type: String, required: true },
    providerOrderId: { type: String, required: true, unique: true },
    providerPaymentId: String,
    amount: { type: Number, required: true },
    currency: { type: String, default: "INR" },
    status: { type: String, enum: ["CREATED", "PENDING", "SUCCESS", "FAILED", "REFUNDED"], index: true },
    idempotencyKey: { type: String, required: true, unique: true },
    verifiedAt: Date
  },
  { timestamps: true }
);
const RefundSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    bookingId: { type: String, required: true, index: true },
    paymentId: { type: String, required: true },
    userId: { type: String, required: true },
    amount: { type: Number, required: true },
    cancellationFee: { type: Number, default: 0 },
    reason: String,
    status: { type: String, enum: ["PENDING", "COMPLETED", "FAILED"], default: "PENDING" },
    providerRefundRef: String,
    completedAt: Date
  },
  { timestamps: true }
);
const TicketSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    bookingId: { type: String, required: true, unique: true },
    bookingRef: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    showId: { type: String, required: true },
    movieId: { type: String, required: true },
    theatreId: { type: String, required: true },
    screenId: { type: String, required: true },
    seats: [String],
    customerName: String,
    qrPayload: { type: String, required: true, unique: true },
    status: { type: String, enum: ["ACTIVE", "USED", "CANCELLED", "REFUNDED"], default: "ACTIVE" },
    usedAt: Date,
    verifiedBy: String
  },
  { timestamps: true }
);
const CouponSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    code: { type: String, required: true, unique: true, uppercase: true },
    description: String,
    discountType: { type: String, enum: ["FLAT", "PERCENT"], required: true },
    value: { type: Number, required: true },
    maxDiscount: { type: Number, default: 250 },
    minAmount: { type: Number, default: 0 },
    validFrom: String,
    validUntil: String,
    totalLimit: { type: Number, default: 1e3 },
    usedCount: { type: Number, default: 0 },
    perUserLimit: { type: Number, default: 2 },
    active: { type: Boolean, default: true }
  },
  { timestamps: true }
);
const NotificationSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    userId: { type: String, required: true, index: true },
    type: String,
    title: String,
    message: String,
    read: { type: Boolean, default: false },
    link: String
  },
  { timestamps: true }
);
const FavouriteSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    userId: { type: String, required: true },
    movieId: { type: String, required: true },
    notifyOnRelease: { type: Boolean, default: false }
  },
  { timestamps: true }
);
FavouriteSchema.index({ userId: 1, movieId: 1 }, { unique: true });
const SettingsSchema = new Schema(
  {
    key: { type: String, default: "global", unique: true },
    data: { type: Schema.Types.Mixed, required: true }
  },
  { timestamps: true }
);
const AuditLogSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    actorId: String,
    actorEmail: String,
    actorRole: String,
    action: String,
    entityType: String,
    entityId: String,
    details: String
  },
  { timestamps: true }
);
const MongoModels = {
  User: mongoose.models.User || mongoose.model("User", UserSchema),
  Movie: mongoose.models.Movie || mongoose.model("Movie", MovieSchema),
  Theatre: mongoose.models.Theatre || mongoose.model("Theatre", TheatreSchema),
  Screen: mongoose.models.Screen || mongoose.model("Screen", ScreenSchema),
  Show: mongoose.models.Show || mongoose.model("Show", ShowSchema),
  SeatLock: mongoose.models.SeatLock || mongoose.model("SeatLock", SeatLockSchema),
  Booking: mongoose.models.Booking || mongoose.model("Booking", BookingSchema),
  Payment: mongoose.models.Payment || mongoose.model("Payment", PaymentSchema),
  Refund: mongoose.models.Refund || mongoose.model("Refund", RefundSchema),
  Ticket: mongoose.models.Ticket || mongoose.model("Ticket", TicketSchema),
  Coupon: mongoose.models.Coupon || mongoose.model("Coupon", CouponSchema),
  Notification: mongoose.models.Notification || mongoose.model("Notification", NotificationSchema),
  Favourite: mongoose.models.Favourite || mongoose.model("Favourite", FavouriteSchema),
  Settings: mongoose.models.Settings || mongoose.model("Settings", SettingsSchema),
  AuditLog: mongoose.models.AuditLog || mongoose.model("AuditLog", AuditLogSchema)
};
export {
  MongoModels
};
