import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Camera,
  CameraOff,
  CheckCircle2,
  QrCode,
  Upload,
  XCircle
} from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { api } from "../../services/api";
function getBarcodeDetector() {
  const Ctor = window.BarcodeDetector;
  if (!Ctor) return null;
  try {
    return new Ctor({ formats: ["qr_code"] });
  } catch {
    return null;
  }
}
function VerificationPage() {
  const { user } = useAuth();
  const [code, setCode] = useState("");
  const [theatreId, setTheatreId] = useState("");
  const [theatres, setTheatres] = useState([]);
  const [result, setResult] = useState(null);
  const [logs, setLogs] = useState([]);
  const [busy, setBusy] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const scanTimerRef = useRef(null);
  const lastScannedRef = useRef("");
  const fileInputRef = useRef(null);
  const loadLogs = useCallback(async () => {
    try {
      const l = await api.get("/admin/scan-logs");
      setLogs(l || []);
    } catch {
    }
  }, []);
  const stopCamera = useCallback(() => {
    if (scanTimerRef.current) {
      window.clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) track.stop();
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setScanning(false);
  }, []);
  useEffect(() => {
    api.get("/theatres").then((res) => setTheatres(res || [])).catch(() => {
    });
    if (user && (user.role === "ADMIN" || user.role === "TICKET_STAFF")) {
      void loadLogs();
    }
    return () => stopCamera();
  }, [user, loadLogs, stopCamera]);
  const verifyCode = useCallback(
    async (rawCode) => {
      const trimmed = rawCode.trim();
      if (!trimmed) return;
      setBusy(true);
      try {
        const res = await api.post("/tickets/verify", {
          code: trimmed,
          theatreId: theatreId || void 0
        });
        setResult(res);
        setCode("");
        void loadLogs();
      } catch (err) {
        setResult({ allowed: false, reason: err.message });
      } finally {
        setBusy(false);
      }
    },
    [theatreId, loadLogs]
  );
  const startCamera = async () => {
    setCameraError("");
    const detector = getBarcodeDetector();
    if (!detector) {
      setCameraError(
        "Live camera QR scanning is unavailable in this browser. Upload a QR image or paste the QR payload / booking reference below."
      );
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Camera access is not supported in this browser.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" }
      });
      streamRef.current = stream;
      setScanning(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      });
      scanTimerRef.current = window.setInterval(async () => {
        if (!videoRef.current || videoRef.current.readyState < 2) return;
        try {
          const codes = await detector.detect(videoRef.current);
          const hit = codes[0]?.rawValue?.trim();
          if (hit && hit !== lastScannedRef.current) {
            lastScannedRef.current = hit;
            stopCamera();
            setCode(hit);
            await verifyCode(hit);
            window.setTimeout(() => {
              lastScannedRef.current = "";
            }, 3e3);
          }
        } catch {
        }
      }, 450);
    } catch {
      stopCamera();
      setCameraError("Camera permission denied. Use Upload QR Image or paste the ticket code manually.");
    }
  };
  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setCameraError("");
    const detector = getBarcodeDetector();
    if (!detector) {
      setCameraError("Image QR decoding requires a Chromium-based browser. Paste the ticket code below.");
      return;
    }
    try {
      const bitmap = await createImageBitmap(file);
      const codes = await detector.detect(bitmap);
      bitmap.close();
      const hit = codes[0]?.rawValue?.trim();
      if (!hit) {
        setCameraError("No QR code detected in that image. Try a clearer image or paste the reference.");
        return;
      }
      setCode(hit);
      await verifyCode(hit);
    } catch {
      setCameraError("Could not read that image. Please try another QR image.");
    }
  };
  if (!user || user.role !== "ADMIN" && user.role !== "TICKET_STAFF") {
    return <div className="min-h-screen bg-[#050505] pt-28 text-center px-4">
        <h1 className="font-display font-bold text-2xl text-white">Staff verification access required</h1>
        <Link to="/admin/login" className="btn-brand inline-block mt-5 px-6 py-2.5 rounded-lg text-sm font-semibold">
          Sign In
        </Link>
      </div>;
  }
  const handleVerify = async (e) => {
    e.preventDefault();
    await verifyCode(code);
  };
  return <div className="min-h-screen bg-[#050505] pt-16 pb-16 px-4 max-w-4xl mx-auto space-y-8">
      <div className="flex items-center justify-between">
        <Link to="/admin/dashboard" className="inline-flex items-center gap-2 text-xs text-white/65 hover:text-white">
          <ArrowLeft className="w-4 h-4" /> Back to Console
        </Link>
        <span className="text-xs text-white/50">{user.email}</span>
      </div>

      <div className="rounded-2xl bg-[#111115] border border-white/15 p-6 md:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#FF1A1A]/15 border border-[#FF1A1A]/40 flex items-center justify-center">
              <QrCode className="w-5 h-5 text-[#FF1A1A]" />
            </div>
            <div>
              <h1 className="font-display font-bold text-2xl text-white">Gate Ticket Verification</h1>
              <p className="text-xs text-white/55">
                Scan signed QR pass via camera/image or enter booking reference (e.g. IMV-XXXXXXX). Already-used tickets are automatically rejected.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
    type="button"
    onClick={() => scanning ? stopCamera() : void startCamera()}
    className="px-4 py-2 rounded-lg border border-white/20 text-xs font-semibold text-white hover:border-[#FF1A1A] inline-flex items-center gap-1.5"
  >
              {scanning ? <CameraOff className="w-4 h-4 text-[#FF1A1A]" /> : <Camera className="w-4 h-4 text-[#FF1A1A]" />}
              {scanning ? "Stop Camera" : "Scan QR Camera"}
            </button>
            <button
    type="button"
    onClick={() => fileInputRef.current?.click()}
    className="px-4 py-2 rounded-lg border border-white/20 text-xs font-semibold text-white hover:border-[#FF1A1A] inline-flex items-center gap-1.5"
  >
              <Upload className="w-4 h-4 text-[#FF1A1A]" />
              Upload QR
            </button>
            <input
    ref={fileInputRef}
    type="file"
    accept="image/*"
    onChange={(e) => void handleImageUpload(e)}
    className="hidden"
  />
          </div>
        </div>

        {scanning && <div className="relative rounded-xl overflow-hidden bg-black border border-[#FF1A1A]/50 max-w-sm mx-auto">
            <video ref={videoRef} muted playsInline className="w-full h-64 object-cover" />
            <div className="absolute inset-0 border-2 border-[#FF1A1A]/60 m-8 rounded-lg pointer-events-none" />
            <p className="absolute bottom-2 inset-x-0 text-center text-[11px] text-white/80 bg-black/60 py-1">
              Point camera at the IMOVIES QR ticket
            </p>
          </div>}

        {cameraError && <div className="rounded-lg bg-amber-500/10 border border-amber-500/40 px-4 py-2.5 text-xs text-amber-200">
            {cameraError}
          </div>}

        <form onSubmit={(e) => void handleVerify(e)} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-[1fr_220px] gap-3">
            <input
    type="text"
    value={code}
    onChange={(e) => setCode(e.target.value)}
    placeholder="Paste QR payload or type IMV-XXXXXXX"
    className="px-4 py-3 rounded-lg bg-[#050505] border border-white/15 text-sm font-mono-tabular text-white focus:border-[#FF1A1A] focus:outline-none"
  />
            <select
    value={theatreId}
    onChange={(e) => setTheatreId(e.target.value)}
    className="px-3 py-3 rounded-lg bg-[#050505] border border-white/15 text-xs text-white focus:border-[#FF1A1A] focus:outline-none"
  >
              <option value="">Any theatre</option>
              {theatres.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>
          <button type="submit" disabled={busy || !code.trim()} className="btn-brand w-full md:w-auto px-8 py-3 rounded-lg text-sm font-semibold">
            {busy ? "Verifying…" : "Verify & Mark Used"}
          </button>
        </form>

        {result && <div
    className={`rounded-xl p-5 border flex items-start gap-3 ${result.allowed ? "bg-emerald-500/10 border-emerald-500/60" : "bg-[#C90000]/15 border-[#FF1A1A]"}`}
  >
            {result.allowed ? <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0" /> : <XCircle className="w-6 h-6 text-[#FF1A1A] shrink-0" />}
            <div className="space-y-1">
              <p className="font-display font-bold text-white text-base">
                {result.allowed ? "ENTRY GRANTED — TICKET CHECKED IN" : result.alreadyUsed ? "ALREADY USED — DUPLICATE ENTRY REJECTED" : "ENTRY REJECTED"}
              </p>
              <p className="text-sm text-white/80">{result.reason}</p>
              {result.ticket && <p className="text-xs font-mono-tabular text-white/85 pt-1">
                  {result.ticket.movieTitle} · {result.ticket.seats.join(", ")} · {result.ticket.customerName} · {result.ticket.showDate} {result.ticket.showTime}
                </p>}
              {result.previousScan && <p className="text-xs font-mono-tabular text-[#ff8a8a] pt-1">
                  Ref {result.previousScan.bookingRef} · Seats {result.previousScan.seats.join(", ")} · Prior check-in by {result.previousScan.verifiedBy}
                </p>}
            </div>
          </div>}
      </div>

      <div className="rounded-xl bg-[#111115] border border-white/10 overflow-x-auto">
        <div className="px-5 py-3.5 border-b border-white/10 font-display font-semibold text-sm text-white">
          Recent Gate Scans
        </div>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-white/10 text-white/50">
            <tr>
              <th className="px-4 py-3">Time</th>
              <th className="px-4 py-3">Reference</th>
              <th className="px-4 py-3">Outcome</th>
              <th className="px-4 py-3">Reason</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {logs.length === 0 ? <tr><td colSpan={4} className="px-4 py-8 text-center text-white/45">No ticket scans recorded yet.</td></tr> : logs.map((l) => <tr key={String(l.id)}>
                  <td className="px-4 py-3 font-mono-tabular text-white/55">{new Date(String(l.createdAt)).toLocaleTimeString()}</td>
                  <td className="px-4 py-3 font-mono-tabular text-white">{String(l.ticketRef)}</td>
                  <td className={`px-4 py-3 font-semibold ${String(l.outcome) === "ALLOWED" ? "text-emerald-400" : "text-[#FF1A1A]"}`}>
                    {String(l.outcome)}
                  </td>
                  <td className="px-4 py-3 text-white/70">{String(l.reason)}</td>
                </tr>)}
          </tbody>
        </table>
      </div>
    </div>;
}
export {
  VerificationPage
};
