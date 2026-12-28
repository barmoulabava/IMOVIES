import { useEffect, useState } from "react";
import { Eye, EyeOff, Loader2, Shield } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { api, ApiError } from "../../services/api";
import { BrandLogo } from "../../components/common/BrandLogo";
function PasswordInput({
  value,
  onChange,
  placeholder,
  autoComplete,
  id
}) {
  const [visible, setVisible] = useState(false);
  return <div className="relative">
      <input
    id={id}
    type={visible ? "text" : "password"}
    required
    autoComplete={autoComplete}
    placeholder={placeholder}
    value={value}
    onChange={(e) => onChange(e.target.value)}
    className="w-full pl-3.5 pr-11 py-2.5 rounded-lg bg-[#050505] border border-white/15 text-sm text-white placeholder:text-white/35 focus:border-[#FF1A1A] focus:outline-none"
  />
      <button
    type="button"
    aria-label={visible ? "Hide password" : "Show password"}
    onClick={() => setVisible((v) => !v)}
    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-white/55 hover:text-white transition-colors"
  >
        {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
      </button>
    </div>;
}
function LoginPage() {
  const { loginSuccess } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get("next") || "/";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [forgotSent, setForgotSent] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setForgotSent("");
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (!password) {
      setError("Please enter your password.");
      return;
    }
    setBusy(true);
    try {
      const res = await api.post("/auth/login", {
        email: trimmedEmail,
        password
      });
      loginSuccess(res.accessToken, res.user);
      navigate(next.startsWith("/") ? next : "/");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Server unavailable. Please try again.");
    } finally {
      setBusy(false);
    }
  };
  const handleForgot = async () => {
    setError("");
    if (!email.trim()) {
      setError("Enter your email first to request a reset link.");
      return;
    }
    try {
      const res = await api.post("/auth/forgot-password", {
        email: email.trim()
      });
      setForgotSent(res?.message || "If an account matches that email, a reset link has been queued.");
    } catch {
      setError("Server unavailable. Please try again later.");
    }
  };
  return <div className="min-h-screen bg-[#000000] pt-24 pb-16 px-4 flex items-center justify-center">
      <div className="w-full max-w-md rounded-2xl bg-[#000000] border border-white/15 p-8 space-y-6">
        <div className="text-center space-y-2">
          <Link to="/" className="inline-block focus:outline-none">
            <BrandLogo size="lg" className="justify-center" />
          </Link>
          <h1 className="font-display font-bold text-2xl text-white">Welcome back</h1>
          <p className="text-xs text-white/55">Sign in to lock seats, manage bookings, and access QR tickets.</p>
        </div>

        {error && <div role="alert" className="p-3 rounded-lg bg-[#C90000]/20 border border-[#FF1A1A]/60 text-xs text-white">
            {error}
          </div>}
        {forgotSent && <div className="p-3 rounded-lg bg-white/5 border border-white/15 text-xs text-white/80">
            {forgotSent}
          </div>}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4" noValidate>
          <div>
            <label htmlFor="login-email" className="block text-xs text-white/70 mb-1.5">
              Email
            </label>
            <input
    id="login-email"
    type="email"
    required
    autoComplete="email"
    placeholder="you@example.com"
    value={email}
    onChange={(e) => setEmail(e.target.value)}
    className="w-full px-3.5 py-2.5 rounded-lg bg-[#050505] border border-white/15 text-sm text-white placeholder:text-white/35 focus:border-[#FF1A1A] focus:outline-none"
  />
          </div>
          <div>
            <label htmlFor="login-password" className="block text-xs text-white/70 mb-1.5">
              Password
            </label>
            <PasswordInput
    id="login-password"
    value={password}
    onChange={setPassword}
    autoComplete="current-password"
    placeholder="Enter your password"
  />
          </div>

          <div className="flex justify-end">
            <button type="button" onClick={() => void handleForgot()} className="text-xs text-[#FF1A1A] hover:underline">
              Forgot password?
            </button>
          </div>

          <button
    type="submit"
    disabled={busy}
    className="btn-brand w-full py-3 rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-2"
  >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{busy ? "Signing in…" : "Sign In"}</span>
          </button>
        </form>

        <p className="text-xs text-center text-white/55">
          New to IMOVIES?{" "}
          <Link to="/register" className="text-[#FF1A1A] hover:underline font-medium">
            Create an account
          </Link>
        </p>
      </div>
    </div>;
}
function RegisterPage() {
  const { loginSuccess } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    const cleanName = name.trim();
    const cleanEmail = email.trim();
    const cleanPhone = phone.trim();
    if (cleanName.length < 2) {
      setError("Full name must be at least 2 characters.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (cleanPhone && !/^[+\d\s()-]{7,20}$/.test(cleanPhone)) {
      setError("Enter a valid phone number (7–20 digits) or leave blank.");
      return;
    }
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      setError("Password must be at least 8 characters and include a letter and a number.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const res = await api.post("/auth/register", {
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        password
      });
      loginSuccess(res.accessToken, res.user);
      navigate("/");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Server unavailable. Please try again.");
    } finally {
      setBusy(false);
    }
  };
  return <div className="min-h-screen bg-[#000000] pt-24 pb-16 px-4 flex items-center justify-center">
      <div className="w-full max-w-md rounded-2xl bg-[#000000] border border-white/15 p-8 space-y-6">
        <div className="text-center space-y-2">
          <Link to="/" className="inline-block focus:outline-none">
            <BrandLogo size="lg" className="justify-center" />
          </Link>
          <h1 className="font-display font-bold text-2xl text-white">Create account</h1>
          <p className="text-xs text-white/55">All public signups receive a standard customer account.</p>
        </div>

        {error && <div role="alert" className="p-3 rounded-lg bg-[#C90000]/20 border border-[#FF1A1A]/60 text-xs text-white">
            {error}
          </div>}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4" noValidate>
          <div>
            <label htmlFor="reg-name" className="block text-xs text-white/70 mb-1.5">
              Full Name
            </label>
            <input
    id="reg-name"
    type="text"
    required
    autoComplete="name"
    placeholder="Your full name"
    value={name}
    onChange={(e) => setName(e.target.value)}
    className="w-full px-3.5 py-2.5 rounded-lg bg-[#050505] border border-white/15 text-sm text-white placeholder:text-white/35 focus:border-[#FF1A1A] focus:outline-none"
  />
          </div>
          <div>
            <label htmlFor="reg-email" className="block text-xs text-white/70 mb-1.5">
              Email
            </label>
            <input
    id="reg-email"
    type="email"
    required
    autoComplete="email"
    placeholder="you@example.com"
    value={email}
    onChange={(e) => setEmail(e.target.value)}
    className="w-full px-3.5 py-2.5 rounded-lg bg-[#050505] border border-white/15 text-sm text-white placeholder:text-white/35 focus:border-[#FF1A1A] focus:outline-none"
  />
          </div>
          <div>
            <label htmlFor="reg-phone" className="block text-xs text-white/70 mb-1.5">
              Phone Number <span className="text-white/40">(optional)</span>
            </label>
            <input
    id="reg-phone"
    type="tel"
    autoComplete="tel"
    placeholder="+91 98765 43210"
    value={phone}
    onChange={(e) => setPhone(e.target.value)}
    className="w-full px-3.5 py-2.5 rounded-lg bg-[#050505] border border-white/15 text-sm text-white placeholder:text-white/35 focus:border-[#FF1A1A] focus:outline-none"
  />
          </div>
          <div>
            <label htmlFor="reg-password" className="block text-xs text-white/70 mb-1.5">
              Password <span className="text-white/40">(8+ chars, letter &amp; number)</span>
            </label>
            <PasswordInput
    id="reg-password"
    value={password}
    onChange={setPassword}
    autoComplete="new-password"
    placeholder="Create a strong password"
  />
          </div>
          <div>
            <label htmlFor="reg-confirm" className="block text-xs text-white/70 mb-1.5">
              Confirm Password
            </label>
            <PasswordInput
    id="reg-confirm"
    value={confirmPassword}
    onChange={setConfirmPassword}
    autoComplete="new-password"
    placeholder="Re-enter your password"
  />
          </div>

          <button
    type="submit"
    disabled={busy}
    className="btn-brand w-full py-3 rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-2"
  >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{busy ? "Creating account…" : "Create Account"}</span>
          </button>
        </form>

        <p className="text-xs text-center text-white/55">
          Already registered?{" "}
          <Link to="/login" className="text-[#FF1A1A] hover:underline font-medium">
            Sign in
          </Link>
        </p>
      </div>
    </div>;
}
function AdminLoginPage() {
  const { loginSuccess } = useAuth();
  const navigate = useNavigate();
  const [needsSetup, setNeedsSetup] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    api.get("/auth/admin-status").then((res) => setNeedsSetup(res.needsSetup)).catch(() => {
    });
  }, []);
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const endpoint = needsSetup ? "/auth/admin-setup" : "/auth/admin-login";
      const body = needsSetup ? { name, email, password } : { email, password };
      const res = await api.post(endpoint, body);
      loginSuccess(res.accessToken, res.user);
      navigate("/admin/dashboard");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Server unavailable. Please try again.");
    } finally {
      setBusy(false);
    }
  };
  return <div className="min-h-screen bg-[#050505] pt-24 pb-16 px-4 flex items-center justify-center">
      <div className="w-full max-w-md rounded-2xl bg-[#111115] border border-white/15 p-8 space-y-6">
        <div className="text-center space-y-2">
          <div className="w-11 h-11 rounded-xl bg-[#FF1A1A]/15 border border-[#FF1A1A]/40 flex items-center justify-center mx-auto">
            <Shield className="w-5 h-5 text-[#FF1A1A]" />
          </div>
          <h1 className="font-display font-bold text-2xl text-white">
            {needsSetup ? "Initialize First Admin" : "Admin & Staff Sign In"}
          </h1>
          <p className="text-xs text-white/55">
            {needsSetup ? "One-time secure setup. Create your administrator account — this screen locks automatically once claimed." : "Restricted access for IMOVIES administrators and gate verification staff."}
          </p>
        </div>

        {error && <div role="alert" className="p-3 rounded-lg bg-[#C90000]/20 border border-[#FF1A1A]/60 text-xs text-white">
            {error}
          </div>}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {needsSetup && <div>
              <label htmlFor="adm-name" className="block text-xs text-white/70 mb-1.5">
                Admin Full Name
              </label>
              <input
    id="adm-name"
    type="text"
    required
    value={name}
    onChange={(e) => setName(e.target.value)}
    className="w-full px-3.5 py-2.5 rounded-lg bg-[#050505] border border-white/15 text-sm text-white focus:border-[#FF1A1A] focus:outline-none"
  />
            </div>}
          <div>
            <label htmlFor="adm-email" className="block text-xs text-white/70 mb-1.5">
              Email
            </label>
            <input
    id="adm-email"
    type="email"
    required
    value={email}
    onChange={(e) => setEmail(e.target.value)}
    className="w-full px-3.5 py-2.5 rounded-lg bg-[#050505] border border-white/15 text-sm text-white focus:border-[#FF1A1A] focus:outline-none"
  />
          </div>
          <div>
            <label htmlFor="adm-password" className="block text-xs text-white/70 mb-1.5">
              Password
            </label>
            <PasswordInput
    id="adm-password"
    value={password}
    onChange={setPassword}
    autoComplete="current-password"
    placeholder="Enter password"
  />
          </div>
          <button
    type="submit"
    disabled={busy}
    className="btn-brand w-full py-3 rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-2"
  >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{busy ? "Please wait…" : needsSetup ? "Claim Admin Account" : "Sign In to Console"}</span>
          </button>
        </form>

        <p className="text-xs text-center text-white/50">
          Looking for movie tickets?{" "}
          <Link to="/login" className="text-white hover:text-[#FF1A1A]">
            Customer sign in
          </Link>
        </p>
      </div>
    </div>;
}
export {
  AdminLoginPage,
  LoginPage,
  RegisterPage
};
