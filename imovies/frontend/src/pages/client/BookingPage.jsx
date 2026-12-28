import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Box,
  Check,
  Clock,
  Download,
  Eye,
  Grid,
  RotateCcw,
  Star,
  Ticket as TicketIcon,
  TrendingDown,
  TrendingUp,
  Users,
  X
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import { useAuth } from "../../context/AuthContext";
import { api } from "../../services/api";
import { SeatSelection3D } from "../../components/three/SeatSelection3D";
import { TheatreHall3D } from "../../components/three/TheatreHall3D";
import { BrandLogo } from "../../components/common/BrandLogo";
function BookingPage() {
  const { showId } = useParams();
  const { user, socket } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [viewMode, setViewMode] = useState("2D");
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [focusSeatId, setFocusSeatId] = useState(null);
  const [resetSignal, setResetSignal] = useState(0);
  const [locking, setLocking] = useState(false);
  const [activeBooking, setActiveBooking] = useState(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [countdownSec, setCountdownSec] = useState(0);
  const [viewerCount, setViewerCount] = useState(1);
  const [liveNotice, setLiveNotice] = useState("");
  const [couponInput, setCouponInput] = useState("");
  const [couponMsg, setCouponMsg] = useState("");
  const [paying, setPaying] = useState(false);
  const [paymentMode, setPaymentMode] = useState("UPI");
  const [confirmedTicket, setConfirmedTicket] = useState(null);
  const [ticketFlipped, setTicketFlipped] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(null);
  const loadSeatMap = useCallback(async () => {
    if (!showId) return;
    try {
      const res = await api.get(`/shows/${showId}/seatmap`);
      setData(res);
      if (typeof res.viewerCount === "number" && res.viewerCount > 0) {
        setViewerCount(res.viewerCount);
      }
      if (res.activeBooking && new Date(res.activeBooking.lockExpiresAt).getTime() > Date.now()) {
        setActiveBooking((prev) => prev || res.activeBooking);
        setSelectedSeats((prev) => prev.length > 0 ? prev : res.activeBooking.seats.map((s) => s.seatId));
      }
      setError("");
    } catch (err) {
      setError(err.message || "Could not load seat map.");
    } finally {
      setLoading(false);
    }
  }, [showId]);
  useEffect(() => {
    setLoading(true);
    setSelectedSeats([]);
    setActiveBooking(null);
    setCheckoutOpen(false);
    setConfirmedTicket(null);
    void loadSeatMap();
  }, [loadSeatMap]);
  useEffect(() => {
    if (!socket || !showId) return;
    const joinRoom = () => socket.emit("show:join", showId);
    joinRoom();
    const onSeatsUpdated = (payload) => {
      if (payload.showId !== showId) return;
      if (payload.reason === "seat-locked" && payload.seats?.length) {
        setLiveNotice(`Seats ${payload.seats.join(", ")} were just locked`);
      } else if (payload.reason === "seat-released") {
        setLiveNotice("Held seats were just released");
      } else if (payload.reason === "seat-booked") {
        setLiveNotice("New booking confirmed — seat map refreshed");
      } else if (payload.reason === "lock-expired") {
        setLiveNotice("Expired seat holds were just released");
      }
      void loadSeatMap();
    };
    const onViewerCount = (payload) => {
      if (payload.showId === showId && Number.isFinite(payload.count)) {
        setViewerCount(Math.max(1, payload.count));
      }
    };
    const onReconnect = () => {
      joinRoom();
      void loadSeatMap();
    };
    socket.on("show:seats-updated", onSeatsUpdated);
    socket.on("show:viewer-count", onViewerCount);
    socket.on("connect", onReconnect);
    return () => {
      socket.emit("show:leave", showId);
      socket.off("show:seats-updated", onSeatsUpdated);
      socket.off("show:viewer-count", onViewerCount);
      socket.off("connect", onReconnect);
    };
  }, [socket, showId, loadSeatMap]);
  useEffect(() => {
    if (!liveNotice) return;
    const t = window.setTimeout(() => setLiveNotice(""), 3500);
    return () => window.clearTimeout(t);
  }, [liveNotice]);
  useEffect(() => {
    if (!activeBooking || confirmedTicket) return;
    const update = () => {
      const rem = Math.max(0, Math.floor((new Date(activeBooking.lockExpiresAt).getTime() - Date.now()) / 1e3));
      setCountdownSec(rem);
      if (rem === 0) {
        setActiveBooking(null);
        setCheckoutOpen(false);
        setError("Your 5-minute seat lock expired. Please confirm your seats again.");
        void loadSeatMap();
      }
    };
    update();
    const timer = window.setInterval(update, 1e3);
    return () => window.clearInterval(timer);
  }, [activeBooking, confirmedTicket, loadSeatMap]);
  const bookedSet = useMemo(() => new Set(data?.bookedSeats || []), [data]);
  const lockedByOthers = useMemo(() => {
    const s = /* @__PURE__ */ new Set();
    if (!data) return s;
    for (const [seatId, info] of Object.entries(data.lockedSeats)) {
      if (!info.byMe) s.add(seatId);
    }
    return s;
  }, [data]);
  const lockedByMe = useMemo(() => {
    const s = /* @__PURE__ */ new Set();
    if (!data) return s;
    for (const [seatId, info] of Object.entries(data.lockedSeats)) {
      if (info.byMe) s.add(seatId);
    }
    return s;
  }, [data]);
  const rowsGrouped = useMemo(() => {
    if (!data) return [];
    const map = /* @__PURE__ */ new Map();
    for (const seat of data.screen.seats) {
      if (!map.has(seat.gridRow)) map.set(seat.gridRow, []);
      map.get(seat.gridRow).push(seat);
    }
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]).map(([, list]) => ({
      rowLabel: list[0].row,
      isPremiumPlusBand: list.some((s) => s.isPremiumPlus),
      seats: [...list].sort((a, b) => a.gridCol - b.gridCol)
    }));
  }, [data]);
  const estimatedTotal = useMemo(() => {
    if (!data) return 0;
    const seatMap = new Map(data.screen.seats.map((s) => [s.seatId, s]));
    const sub = selectedSeats.reduce((sum, id) => {
      const cat = seatMap.get(id)?.category || "REGULAR";
      return sum + (data.show.pricing[cat] || 220);
    }, 0);
    const fee = selectedSeats.length * data.convenienceFeePerTicket;
    const tax = Math.round((sub + fee) * data.taxPercent / 100);
    return sub + fee + tax;
  }, [data, selectedSeats]);
  const toggleSeat = (seatId) => {
    if (!data) return;
    if (bookedSet.has(seatId) || lockedByOthers.has(seatId)) return;
    setError("");
    setSelectedSeats((prev) => {
      if (prev.includes(seatId)) return prev.filter((id) => id !== seatId);
      if (prev.length >= data.maxSeatsPerBooking) {
        setError(`You can select up to ${data.maxSeatsPerBooking} seats per booking.`);
        return prev;
      }
      return [...prev, seatId];
    });
  };
  const handleLockSelection = async () => {
    if (!user) {
      navigate(`/login?next=${encodeURIComponent(`/book/${showId}`)}`);
      return;
    }
    if (!showId || selectedSeats.length === 0) {
      setError("Select at least one available seat first.");
      return;
    }
    setLocking(true);
    setError("");
    setCouponMsg("");
    try {
      const res = await api.post("/bookings/lock", {
        showId,
        seatIds: selectedSeats,
        couponCode: couponInput.trim() || void 0
      });
      setActiveBooking(res.booking);
      setCheckoutOpen(true);
      if (res.couponError) setCouponMsg(res.couponError);
      void loadSeatMap();
    } catch (err) {
      setError(err.message || "Could not lock seats.");
      void loadSeatMap();
    } finally {
      setLocking(false);
    }
  };
  const handleApplyCoupon = async () => {
    if (!activeBooking) return;
    setCouponMsg("");
    try {
      const updated = await api.post(`/bookings/${activeBooking.id}/apply-coupon`, {
        couponCode: couponInput.trim()
      });
      setActiveBooking(updated);
      setCouponMsg(couponInput.trim() ? `Applied ${updated.pricing.couponCode} (-₹${updated.pricing.discountAmount})` : "Coupon cleared.");
    } catch (err) {
      setCouponMsg(err.message || "Coupon invalid.");
    }
  };
  const handleReleaseLock = async () => {
    if (!activeBooking) return;
    await api.post(`/bookings/${activeBooking.id}/release`).catch(() => {
    });
    setActiveBooking(null);
    setCheckoutOpen(false);
    void loadSeatMap();
  };
  const handlePay = async (simulate) => {
    if (!activeBooking) return;
    setPaying(true);
    setError("");
    try {
      const order = await api.post("/payments/create-order", { bookingId: activeBooking.id });
      const verifyRes = await api.post("/payments/verify", {
        orderId: order.orderId,
        simulatedResult: simulate,
        method: `${paymentMode} (Razorpay Test Mode)`
      });
      if (verifyRes.autoRefunded) {
        setActiveBooking(null);
        setError("Your lock expired just before payment settled and those seats were taken. An automatic full refund has been issued.");
        return;
      }
      if (verifyRes.ticket) {
        const fullTicket = await api.get(`/tickets/${verifyRes.ticket.id}`);
        setConfirmedTicket(fullTicket);
        setTimeout(() => setTicketFlipped(true), 250);
      }
    } catch (err) {
      setError(err.message || "Payment verification failed.");
    } finally {
      setPaying(false);
    }
  };
  if (confirmedTicket) {
    return <div className="relative min-h-screen bg-[#050505] overflow-hidden pt-16">
        <div className="fixed inset-0 opacity-65">
          <TheatreHall3D
      mode="ambient"
      backdropUrl={data?.movie?.backdropUrl}
      movieTitle={data?.movie?.title}
    />
        </div>
        <div className="relative z-10 min-h-[calc(100vh-4rem)] flex flex-col items-center justify-center px-4 py-12">
          <div className="perspective-1200 w-full max-w-md">
            <motion.div
      initial={{ rotateY: 180, opacity: 0, y: 24 }}
      animate={{ rotateY: ticketFlipped ? 0 : 180, opacity: 1, y: 0 }}
      transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
      className="rounded-2xl bg-[#111115]/95 border border-[#FF1A1A]/50 shadow-[0_0_60px_rgba(255,26,26,0.22)] overflow-hidden"
    >
              <div className="bg-[#050505] px-6 py-4 border-b border-white/10 flex items-center justify-between">
                <BrandLogo size="sm" />
                <span className="text-xs font-semibold text-[#FF1A1A] inline-flex items-center gap-1">
                  <Check className="w-3.5 h-3.5" /> Confirmed
                </span>
              </div>

              <div className="p-6 space-y-5">
                <div>
                  <p className="text-xs text-white/55 font-mono-tabular">REF {confirmedTicket.bookingRef}</p>
                  <h1 className="font-display font-bold text-2xl text-white mt-1">
                    {data?.movie?.title}
                  </h1>
                  <p className="text-xs text-white/65 mt-1">
                    {data?.theatre?.name} · {data?.screen.name}
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-3 py-3 border-y border-white/10 text-xs">
                  <div>
                    <p className="text-white/45">Date</p>
                    <p className="font-mono-tabular text-white font-semibold mt-0.5">{data?.show.date}</p>
                  </div>
                  <div>
                    <p className="text-white/45">Time</p>
                    <p className="font-mono-tabular text-white font-semibold mt-0.5">{data?.show.startTime}</p>
                  </div>
                  <div>
                    <p className="text-white/45">Seats</p>
                    <p className="font-mono-tabular text-[#FF1A1A] font-semibold mt-0.5">
                      {confirmedTicket.seats.join(", ")}
                    </p>
                  </div>
                </div>

                <div className="flex flex-col items-center">
                  <div className="p-3 bg-white rounded-xl">
                    <img
      src={confirmedTicket.qrDataUrl}
      alt={`QR code for ${confirmedTicket.bookingRef}`}
      className="w-40 h-40"
    />
                  </div>
                  <p className="text-[11px] text-white/50 mt-2.5 text-center">
                    Signed single-use QR pass. Present at the auditorium entrance.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <button
      type="button"
      onClick={() => void api.download(`/tickets/${confirmedTicket.id}/pdf`, `IMOVIES-${confirmedTicket.bookingRef}.pdf`)}
      className="btn-brand py-2.5 px-4 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5"
    >
                    <Download className="w-3.5 h-3.5" /> Download PDF
                  </button>
                  <Link
      to="/dashboard"
      className="py-2.5 px-4 rounded-lg border border-white/20 text-xs font-semibold text-white text-center hover:border-white/50"
    >
                    My Bookings
                  </Link>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </div>;
  }
  if (loading) {
    return <div className="min-h-screen bg-[#050505] pt-28 max-w-6xl mx-auto px-4">
        <div className="h-[520px] rounded-2xl skeleton" />
      </div>;
  }
  if (!data) {
    return <div className="min-h-screen bg-[#050505] pt-28 text-center px-4">
        <h1 className="font-display font-bold text-2xl text-white">Show unavailable</h1>
        <p className="text-sm text-white/55 mt-2">{error}</p>
        <Link to="/movies" className="btn-brand inline-block mt-6 px-6 py-2.5 rounded-lg text-xs font-semibold">
          Back to Movies
        </Link>
      </div>;
  }
  const alternateDates = Array.from(new Set(data.alternateShows.map((s) => s.date)));
  const sameDateShows = data.alternateShows.filter((s) => s.date === data.show.date);
  return <div
    className="min-h-screen bg-[#050505] pt-20 pb-20 relative overflow-hidden"
    style={{
      backgroundImage: "radial-gradient(circle at 50% 0%, rgba(201,0,0,0.16), transparent 48%), radial-gradient(circle at 12% 55%, rgba(255,26,26,0.08), transparent 36%), radial-gradient(circle at 88% 55%, rgba(255,26,26,0.08), transparent 36%)"
    }}
  >
      <div className="max-w-6xl mx-auto px-4 md:px-6 kiosk-stage">
        {
    /* Futuristic Tilted Glass Kiosk Panel matching Reference Image 3 */
  }
        <div className="kiosk-panel rounded-2xl bg-[#111115]/92 border border-white/15 shadow-[0_30px_90px_rgba(0,0,0,0.85),0_0_40px_rgba(255,26,26,0.12)] overflow-hidden">
          {
    /* Kiosk Header */
  }
          <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 border-b border-white/10 bg-[#050505]/70">
            <div className="flex items-center gap-3 min-w-0">
              <button
    type="button"
    aria-label="Go back"
    onClick={() => navigate(-1)}
    className="w-9 h-9 rounded-lg border border-white/15 flex items-center justify-center text-white/80 hover:text-white hover:border-[#FF1A1A] shrink-0"
  >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div className="min-w-0">
                <h1 className="font-display font-bold text-white text-lg truncate">
                  {data.movie?.title}
                </h1>
                <p className="text-xs text-white/55 truncate flex items-center gap-2 flex-wrap">
                  <span>
                    {data.theatre.name} · {data.screen.name} · {data.show.date} · {data.show.startTime} · {data.show.format}
                  </span>
                  <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                    <Users className="w-3 h-3" /> {viewerCount} viewing live
                  </span>
                </p>
              </div>
            </div>

            {
    /* Always-available 2D / 3D Switch */
  }
            <div className="flex items-center gap-2 shrink-0">
              {activeBooking && countdownSec > 0 && <button
    type="button"
    onClick={() => setCheckoutOpen(true)}
    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FF1A1A]/15 border border-[#FF1A1A] text-xs font-mono-tabular font-bold text-[#FF1A1A] hover:bg-[#FF1A1A]/25"
  >
                  <Clock className="w-3.5 h-3.5" />
                  Hold {String(Math.floor(countdownSec / 60)).padStart(2, "0")}:
                  {String(countdownSec % 60).padStart(2, "0")} · Resume
                </button>}
              <div className="flex items-center p-1 rounded-lg bg-[#050505] border border-white/10">
                <button
    type="button"
    onClick={() => setViewMode("2D")}
    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${viewMode === "2D" ? "bg-[#FF1A1A] text-white" : "text-white/65 hover:text-white"}`}
  >
                  <Grid className="w-3.5 h-3.5" /> 2D Kiosk
                </button>
                <button
    type="button"
    onClick={() => setViewMode("3D")}
    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${viewMode === "3D" ? "bg-[#FF1A1A] text-white" : "text-white/65 hover:text-white"}`}
  >
                  <Box className="w-3.5 h-3.5" /> 3D Hall
                </button>
              </div>

              {viewMode === "3D" && <>
                  <button
    type="button"
    disabled={selectedSeats.length === 0}
    onClick={() => setFocusSeatId(selectedSeats[0] || null)}
    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-white/15 text-xs text-white hover:border-[#FF1A1A] disabled:opacity-40"
    title="Preview view from selected seat"
  >
                    <Eye className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">View from seat</span>
                  </button>
                  <button
    type="button"
    aria-label="Reset 3D camera"
    onClick={() => {
      setFocusSeatId(null);
      setResetSignal((n) => n + 1);
    }}
    className="p-2 rounded-lg border border-white/15 text-white/80 hover:border-[#FF1A1A]"
  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </>}
            </div>
          </div>

          {
    /* Dynamic Pricing & Live Seat Activity Bar */
  }
          {(data.dynamicPricing || liveNotice) && <div className="px-5 py-2.5 bg-[#0a0a0d] border-b border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
              {data.dynamicPricing && <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 text-white/75 font-medium">
                    {data.dynamicPricing.isDiscount ? <TrendingDown className="w-3.5 h-3.5 text-emerald-400" /> : <TrendingUp className="w-3.5 h-3.5 text-[#FF1A1A]" />}
                    Dynamic Pricing · {data.dynamicPricing.occupancyPercent}% occupied
                  </span>
                  {data.dynamicPricing.factors.length === 0 ? <span className="text-white/50">Standard base fare</span> : data.dynamicPricing.factors.map((f, i) => <span
    key={`${f.type}-${i}`}
    className={`px-2 py-0.5 rounded border text-[11px] font-mono-tabular ${f.deltaPercent < 0 ? "bg-emerald-500/10 border-emerald-500/35 text-emerald-300" : "bg-[#FF1A1A]/10 border-[#FF1A1A]/35 text-[#ff8a8a]"}`}
  >
                        {f.label} ({f.deltaPercent > 0 ? `+${f.deltaPercent}` : f.deltaPercent}%)
                      </span>)}
                </div>}
              {liveNotice && <span className="text-amber-300 font-medium">{liveNotice}</span>}
            </div>}

          {error && <div className="mx-5 mt-4 px-4 py-2.5 rounded-lg bg-[#C90000]/20 border border-[#FF1A1A]/50 text-xs text-white">
              {error}
            </div>}

          {
    /* Main Seat Canvas */
  }
          <div className="p-5 md:p-8">
            {viewMode === "3D" ? <SeatSelection3D
    seats={data.screen.seats}
    rows={data.screen.rows}
    columns={data.screen.columns}
    selectedSeatIds={selectedSeats}
    bookedSeats={bookedSet}
    lockedByOthers={lockedByOthers}
    lockedByMe={lockedByMe}
    backdropUrl={data.movie?.backdropUrl}
    movieTitle={data.movie?.title || "IMOVIES"}
    onToggleSeat={toggleSeat}
    focusSeatId={focusSeatId}
    resetSignal={resetSignal}
  /> : <div className="space-y-4 overflow-x-auto pb-2">
                {
    /* Curved Screen Arc */
  }
                <div className="max-w-lg mx-auto text-center mb-6">
                  <div className="h-2 w-full rounded-full bg-gradient-to-r from-transparent via-[#FF1A1A] to-transparent shadow-[0_0_24px_rgba(255,26,26,0.55)]" />
                  <p className="text-[11px] tracking-[0.26em] text-white/50 mt-2 uppercase">Screen This Way</p>
                </div>

                {
    /* Diamond or Rectangular Row Matrix */
  }
                <div className="flex flex-col items-center gap-2.5 min-w-[540px]">
                  {rowsGrouped.map((row, idx) => {
    const showBandHeader = row.isPremiumPlusBand && (idx === 0 || !rowsGrouped[idx - 1].isPremiumPlusBand);
    return <div key={row.rowLabel} className="w-full flex flex-col items-center gap-2">
                        {showBandHeader && <div className="w-full max-w-2xl py-1 my-1 border-y border-[#FF1A1A]/40 bg-[#C90000]/15 text-center">
                            <span className="text-[10px] font-semibold tracking-[0.3em] text-white/90">
                              PREMIUM PLUS · ₹{data.show.pricing.PREMIUM}
                            </span>
                          </div>}

                        <div className="flex items-center justify-center gap-1.5">
                          <span className="w-6 text-right text-[11px] font-mono-tabular text-white/45 mr-2">
                            {row.rowLabel}
                          </span>

                          {row.seats.map((seat) => {
      const isBooked = bookedSet.has(seat.seatId);
      const isLockedOther = lockedByOthers.has(seat.seatId);
      const isSelected = selectedSeats.includes(seat.seatId);
      const isPremium = seat.category === "PREMIUM" || seat.category === "RECLINER";
      let seatClass = "bg-white/10 border-white/25 text-white/80 hover:border-[#FF1A1A] hover:text-white";
      if (seat.disabled) {
        seatClass = "opacity-15 pointer-events-none border-transparent";
      } else if (isBooked) {
        seatClass = "bg-white/5 border-white/10 text-white/25 cursor-not-allowed";
      } else if (isLockedOther) {
        seatClass = "bg-amber-500/15 border-amber-500/60 text-amber-300 cursor-not-allowed";
      } else if (isSelected) {
        seatClass = "bg-[#FF1A1A] border-[#FF1A1A] text-white shadow-[0_0_16px_rgba(255,26,26,0.65)] scale-105";
      } else if (isPremium) {
        seatClass = "bg-[#C90000]/45 border-[#C90000] text-white/90 hover:bg-[#C90000]/75";
      }
      return <button
        key={seat.seatId}
        type="button"
        disabled={seat.disabled || isBooked || isLockedOther}
        onClick={() => toggleSeat(seat.seatId)}
        aria-label={`Seat ${seat.seatId}, ${seat.category}, ₹${data.show.pricing[seat.category]}, ${isBooked ? "booked" : isLockedOther ? "locked" : isSelected ? "selected" : "available"}`}
        title={`${seat.seatId} · ${seat.category} · ₹${data.show.pricing[seat.category]}`}
        className={`w-8 h-8 rounded-md border flex items-center justify-center text-[10px] font-mono-tabular transition-all ${seatClass}`}
      >
                                {isSelected ? <Check className="w-3.5 h-3.5" /> : isBooked ? <X className="w-3 h-3" /> : isLockedOther ? <Clock className="w-3 h-3" /> : isPremium ? <Star className="w-2.5 h-2.5 fill-current" /> : seat.number}
                              </button>;
    })}

                          <span className="w-6 text-left text-[11px] font-mono-tabular text-white/45 ml-2">
                            {row.rowLabel}
                          </span>
                        </div>
                      </div>;
  })}
                </div>
              </div>}

            {
    /* Legend (never rely on colour alone) */
  }
            <div className="mt-6 pt-5 border-t border-white/10 flex flex-wrap items-center justify-center gap-5 text-xs text-white/70">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-4 h-4 rounded border border-white/25 bg-white/10 inline-flex items-center justify-center text-[8px]">1</span>
                Available (₹{data.show.pricing.REGULAR}–₹{data.show.pricing.EXECUTIVE})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-4 h-4 rounded border border-[#C90000] bg-[#C90000]/45 inline-flex items-center justify-center">
                  <Star className="w-2.5 h-2.5 fill-white text-white" />
                </span>
                Premium / Recliner (₹{data.show.pricing.PREMIUM}–₹{data.show.pricing.RECLINER})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-4 h-4 rounded bg-[#FF1A1A] inline-flex items-center justify-center">
                  <Check className="w-2.5 h-2.5 text-white" />
                </span>
                Selected
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-4 h-4 rounded border border-amber-500/60 bg-amber-500/15 inline-flex items-center justify-center">
                  <Clock className="w-2.5 h-2.5 text-amber-300" />
                </span>
                Locked
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-4 h-4 rounded border border-white/10 bg-white/5 inline-flex items-center justify-center">
                  <X className="w-2.5 h-2.5 text-white/35" />
                </span>
                Booked
              </span>
            </div>
          </div>

          {
    /* Kiosk Bottom Controls matching Reference Image 3 */
  }
          <div className="px-5 py-4 bg-[#050505]/85 border-t border-white/10 flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <button
    type="button"
    onClick={() => setShowTimePicker(showTimePicker === "time" ? null : "time")}
    className="px-3.5 py-2 rounded-lg border border-white/15 text-white/80 hover:border-white/40 whitespace-nowrap"
  >
                Change Time
              </button>
              <button
    type="button"
    onClick={() => setShowTimePicker(showTimePicker === "date" ? null : "date")}
    className="px-3.5 py-2 rounded-lg border border-white/15 text-white/80 hover:border-white/40 whitespace-nowrap"
  >
                Change Date
              </button>
              <Link
    to="/movies"
    className="px-3.5 py-2 rounded-lg border border-white/15 text-white/80 hover:border-white/40 whitespace-nowrap"
  >
                Back to Movies
              </Link>
            </div>

            <div className="flex items-center gap-4 w-full md:w-auto justify-between md:justify-end">
              <div className="text-left md:text-right">
                <p className="text-xs text-white/55">
                  {selectedSeats.length > 0 ? selectedSeats.join(", ") : "No seats selected"}
                </p>
                <p className="font-mono-tabular font-bold text-white text-base">
                  {selectedSeats.length > 0 ? `Est. ₹${estimatedTotal}` : `Max ${data.maxSeatsPerBooking} seats`}
                </p>
              </div>
              <button
    type="button"
    disabled={selectedSeats.length === 0 || locking}
    onClick={() => void handleLockSelection()}
    className="btn-brand px-6 py-3 rounded-lg text-sm font-semibold whitespace-nowrap inline-flex items-center gap-2"
  >
                <TicketIcon className="w-4 h-4" />
                {locking ? "Locking…" : "Confirm Selection"}
              </button>
            </div>
          </div>

          {showTimePicker && <div className="px-5 py-3 bg-[#0a0a0d] border-t border-white/10 flex flex-wrap gap-2">
              {showTimePicker === "time" ? sameDateShows.map((s) => <button
    key={s.id}
    type="button"
    onClick={() => {
      setShowTimePicker(null);
      navigate(`/book/${s.id}`);
    }}
    className={`px-3.5 py-1.5 rounded-lg text-xs font-mono-tabular border ${s.id === data.show.id ? "bg-[#FF1A1A] border-[#FF1A1A] text-white" : "border-white/15 text-white/80 hover:border-[#FF1A1A]"}`}
  >
                      {s.startTime} · {s.format}
                    </button>) : alternateDates.map((d) => {
    const target = data.alternateShows.find((s) => s.date === d);
    return <button
      key={d}
      type="button"
      onClick={() => {
        setShowTimePicker(null);
        if (target) navigate(`/book/${target.id}`);
      }}
      className={`px-3.5 py-1.5 rounded-lg text-xs font-mono-tabular border ${d === data.show.date ? "bg-[#FF1A1A] border-[#FF1A1A] text-white" : "border-white/15 text-white/80 hover:border-[#FF1A1A]"}`}
    >
                        {d}
                      </button>;
  })}
            </div>}
        </div>
      </div>

      {
    /* Atomic Lock & Checkout Modal */
  }
      {activeBooking && checkoutOpen && <div className="fixed inset-0 z-[80] bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-[#111115] border border-white/15 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-[#050505]">
              <div>
                <h2 className="font-display font-bold text-white text-lg">Confirm & Pay</h2>
                <p className="text-xs text-white/55 font-mono-tabular">Ref {activeBooking.bookingRef}</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-mono-tabular text-sm font-bold text-[#FF1A1A] inline-flex items-center gap-1">
                  <Clock className="w-4 h-4" />
                  {String(Math.floor(countdownSec / 60)).padStart(2, "0")}:
                  {String(countdownSec % 60).padStart(2, "0")}
                </span>
                <button
    type="button"
    aria-label="Minimize checkout while keeping hold"
    title="Keep 5-min hold and view seat map"
    onClick={() => setCheckoutOpen(false)}
    className="text-xs text-white/55 hover:text-white px-2 py-1 rounded border border-white/15"
  >
                  Keep Hold
                </button>
                <button
    type="button"
    aria-label="Release seats and close"
    onClick={() => void handleReleaseLock()}
    className="text-white/60 hover:text-white"
  >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-6 space-y-5">
              <div className="text-sm space-y-1">
                <p className="font-display font-bold text-white">{data.movie?.title}</p>
                <p className="text-xs text-white/60">
                  {data.theatre.name} · {data.show.date} at {data.show.startTime}
                </p>
                <p className="text-xs text-white/80 font-mono-tabular">
                  Seats: {activeBooking.seats.map((s) => `${s.seatId} (${s.category})`).join(", ")}
                </p>
              </div>

              {
    /* Coupon validation */
  }
              <div className="space-y-1.5">
                <div className="flex gap-2">
                  <input
    type="text"
    value={couponInput}
    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
    placeholder="Coupon code (e.g. TELUGU100)"
    className="flex-1 px-3 py-2 rounded-lg bg-[#050505] border border-white/15 text-xs font-mono-tabular text-white focus:border-[#FF1A1A] focus:outline-none"
  />
                  <button
    type="button"
    onClick={() => void handleApplyCoupon()}
    className="px-4 py-2 rounded-lg border border-white/20 text-xs font-semibold text-white hover:border-[#FF1A1A]"
  >
                    Apply
                  </button>
                </div>
                {couponMsg && <p className="text-xs text-[#FF1A1A]">{couponMsg}</p>}
              </div>

              {
    /* Server-calculated price breakdown with dynamic factors */
  }
              <div className="space-y-2 py-3 border-y border-white/10 text-xs">
                {typeof activeBooking.pricing.baseTicketSubtotal === "number" && activeBooking.pricing.dynamicAdjustment ? <>
                    <div className="flex justify-between text-white/70">
                      <span>Base tickets ({activeBooking.pricing.seatCount})</span>
                      <span className="font-mono-tabular">₹{activeBooking.pricing.baseTicketSubtotal}</span>
                    </div>
                    <div
    className={`flex justify-between items-start gap-3 ${activeBooking.pricing.dynamicAdjustment < 0 ? "text-emerald-300" : "text-[#ff8a8a]"}`}
  >
                      <span>
                        Dynamic pricing{" "}
                        {activeBooking.pricing.dynamicFactors && activeBooking.pricing.dynamicFactors.length > 0 && <span className="text-[11px] opacity-80 block">
                            {activeBooking.pricing.dynamicFactors.map((f) => `${f.label} ${f.deltaPercent > 0 ? `+${f.deltaPercent}` : f.deltaPercent}%`).join(" · ")}
                          </span>}
                      </span>
                      <span className="font-mono-tabular shrink-0">
                        {activeBooking.pricing.dynamicAdjustment > 0 ? "+" : ""}₹
                        {activeBooking.pricing.dynamicAdjustment}
                      </span>
                    </div>
                    <div className="flex justify-between text-white/80 font-medium">
                      <span>Ticket subtotal</span>
                      <span className="font-mono-tabular">₹{activeBooking.pricing.ticketSubtotal}</span>
                    </div>
                  </> : <div className="flex justify-between text-white/70">
                    <span>Tickets ({activeBooking.pricing.seatCount})</span>
                    <span className="font-mono-tabular">₹{activeBooking.pricing.ticketSubtotal}</span>
                  </div>}
                <div className="flex justify-between text-white/70">
                  <span>Convenience fee</span>
                  <span className="font-mono-tabular">₹{activeBooking.pricing.convenienceFee}</span>
                </div>
                <div className="flex justify-between text-white/70">
                  <span>Taxes (GST)</span>
                  <span className="font-mono-tabular">₹{activeBooking.pricing.taxAmount}</span>
                </div>
                {activeBooking.pricing.discountAmount > 0 && <div className="flex justify-between text-[#FF1A1A]">
                    <span>Discount ({activeBooking.pricing.couponCode})</span>
                    <span className="font-mono-tabular">-₹{activeBooking.pricing.discountAmount}</span>
                  </div>}
                <div className="flex justify-between text-white font-bold text-base pt-2 border-t border-white/10">
                  <span>Total Payable</span>
                  <span className="font-mono-tabular">₹{activeBooking.pricing.grandTotal}</span>
                </div>
              </div>

              {
    /* Payment method */
  }
              <div className="space-y-2">
                <p className="text-xs text-white/55">Razorpay Test Mode Payment Method</p>
                <div className="grid grid-cols-3 gap-2">
                  {["UPI", "CARD", "NETBANKING"].map((m) => <button
    key={m}
    type="button"
    onClick={() => setPaymentMode(m)}
    className={`py-2 rounded-lg border text-xs font-semibold transition-colors ${paymentMode === m ? "bg-[#FF1A1A]/15 border-[#FF1A1A] text-white" : "bg-[#050505] border-white/10 text-white/60 hover:text-white"}`}
  >
                      {m}
                    </button>)}
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <button
    type="button"
    disabled={paying}
    onClick={() => void handlePay("SUCCESS")}
    className="btn-brand w-full py-3 rounded-lg text-sm font-semibold"
  >
                  {paying ? "Verifying Payment…" : `Pay ₹${activeBooking.pricing.grandTotal} (Test Mode)`}
                </button>
                <div className="flex gap-2">
                  <button
    type="button"
    disabled={paying}
    onClick={() => void handlePay("FAILED")}
    className="flex-1 py-2 rounded-lg border border-white/15 text-xs text-white/60 hover:text-white"
  >
                    Simulate Decline
                  </button>
                  <button
    type="button"
    onClick={() => void handleReleaseLock()}
    className="flex-1 py-2 rounded-lg border border-white/15 text-xs text-white/60 hover:text-white"
  >
                    Release Seats
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>}
    </div>;
}
export {
  BookingPage
};
