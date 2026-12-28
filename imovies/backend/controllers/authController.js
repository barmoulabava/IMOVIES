import crypto from "crypto";
import { z } from "zod";
import { env } from "../config/env.js";
import { store } from "../config/store.js";
import { emitAdminAnalyticsUpdate, emitUserNotification } from "../services/socketService.js";
import { pushNotification } from "../utils/notifications.js";
import {
  hashPassword,
  sanitizeUser,
  sha256,
  signAccessToken,
  signRefreshToken,
  verifyPassword,
  verifyRefreshToken
} from "../utils/security.js";

const REFRESH_COOKIE = "imovies_rt";

function isSecureRequest(req) {
  const proto = String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim();
  if (proto) return proto === "https";
  return req.secure;
}
function setRefreshCookie(req, res, token) {
  const maxAge = 7 * 24 * 60 * 60 * 1e3;
  const attrs = isSecureRequest(req) ? "HttpOnly; Secure; SameSite=None; Partitioned" : "HttpOnly; SameSite=Lax";
  res.append(
    "Set-Cookie",
    `${REFRESH_COOKIE}=${encodeURIComponent(token)}; ${attrs}; Path=/api/v1/auth; Max-Age=${Math.floor(maxAge / 1e3)}`
  );
}
function clearRefreshCookie(req, res) {
  const attrs = isSecureRequest(req) ? "HttpOnly; Secure; SameSite=None; Partitioned" : "HttpOnly; SameSite=Lax";
  res.append(
    "Set-Cookie",
    `${REFRESH_COOKIE}=; ${attrs}; Path=/api/v1/auth; Max-Age=0`
  );
}

const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(80),
  email: z.string().trim().email("Please enter a valid email address."),
  phone: z.string().trim().refine(
    (v) => v === "" || /^[+\d\s()-]{7,20}$/.test(v),
    "Enter a valid phone number (7–20 digits) or leave blank."
  ).optional().default(""),
  password: z.string().min(8, "Password must be at least 8 characters.").regex(/[A-Za-z]/, "Password must include a letter.").regex(/[0-9]/, "Password must include a number."),
  city: z.string().max(60).optional().default("Hyderabad")
});

export async function register(req, res) {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, message: parsed.error.issues[0]?.message || "Invalid registration data." });
    return;
  }
  const email = parsed.data.email.trim().toLowerCase();
  const passwordHash = await hashPassword(parsed.data.password);
  const created = await store.mutate((db) => {
    if (db.users.some((u) => u.email.toLowerCase() === email)) return null;
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const user = {
      id: `usr_${crypto.randomUUID().slice(0, 8)}`,
      name: parsed.data.name.trim(),
      email,
      phone: parsed.data.phone.trim(),
      passwordHash,
      role: "CLIENT",
      // Always CLIENT on public signup
      active: true,
      city: parsed.data.city || "Hyderabad",
      preferredLanguage: "en",
      createdAt: now,
      updatedAt: now
    };
    db.users.push(user);
    const n = pushNotification(
      db,
      user.id,
      "ACCOUNT",
      "Welcome to IMOVIES",
      "Your cinema account is active. Explore movies in English, Hindi, Telugu, Tamil, Malayalam & Kannada.",
      "/movies"
    );
    return { user, notification: n };
  });
  if (!created) {
    res.status(409).json({ success: false, message: "Email already registered" });
    return;
  }
  await store.syncUserToMongo(created.user);
  const accessToken = signAccessToken(created.user);
  const refreshToken = signRefreshToken(created.user);
  setRefreshCookie(req, res, refreshToken);
  emitUserNotification(created.user.id, { notification: created.notification });
  emitAdminAnalyticsUpdate();
  res.status(201).json({
    success: true,
    data: { accessToken, user: sanitizeUser(created.user) }
  });
}

const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  password: z.string().min(1, "Please enter your password.")
});

export async function login(req, res) {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, message: parsed.error.issues[0]?.message || "Please enter a valid email and password." });
    return;
  }
  const email = parsed.data.email.trim().toLowerCase();
  const user = store.read().users.find((u) => u.email.toLowerCase() === email);
  if (!user || !await verifyPassword(parsed.data.password, user.passwordHash)) {
    res.status(401).json({ success: false, message: "Wrong email or password" });
    return;
  }
  if (!user.active) {
    res.status(403).json({ success: false, message: "This account has been deactivated." });
    return;
  }
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  setRefreshCookie(req, res, refreshToken);
  res.json({ success: true, data: { accessToken, user: sanitizeUser(user) } });
}

export function getAdminStatus(_req, res) {
  const db = store.read();
  const hasAdmin = db.users.some((u) => u.role === "ADMIN");
  const envConfigured = Boolean(env.adminSeedEmail && env.adminSeedPassword);
  res.json({
    success: true,
    data: {
      needsSetup: !hasAdmin && !envConfigured,
      hasAdmin
    }
  });
}

const adminSetupSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email(),
  password: z.string().min(8, "Password must be at least 8 characters.").regex(/[A-Za-z]/, "Include at least one letter.").regex(/[0-9]/, "Include at least one number.")
});

export async function adminSetup(req, res) {
  if (env.adminSeedEmail && env.adminSeedPassword) {
    res.status(403).json({ success: false, message: "Admin credentials are managed via environment secrets." });
    return;
  }
  const parsed = adminSetupSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, message: parsed.error.issues[0]?.message || "Invalid admin setup input." });
    return;
  }
  const passwordHash = await hashPassword(parsed.data.password);
  const email = parsed.data.email.trim().toLowerCase();
  const created = await store.mutate((db) => {
    if (db.users.some((u) => u.role === "ADMIN") || db.settings.adminSetupComplete) {
      return { locked: true };
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const admin = {
      id: `usr_admin_${crypto.randomUUID().slice(0, 8)}`,
      name: parsed.data.name.trim(),
      email,
      phone: "",
      passwordHash,
      role: "ADMIN",
      active: true,
      city: "Hyderabad",
      preferredLanguage: "en",
      createdAt: now,
      updatedAt: now
    };
    db.users.push(admin);
    db.settings.adminSetupComplete = true;
    db.settings.adminPasswordHash = passwordHash;
    return { admin };
  });
  if ("locked" in created) {
    res.status(403).json({ success: false, message: "Admin setup has already been completed." });
    return;
  }
  await store.syncUserToMongo(created.admin);
  const accessToken = signAccessToken(created.admin);
  const refreshToken = signRefreshToken(created.admin);
  setRefreshCookie(req, res, refreshToken);
  res.status(201).json({
    success: true,
    data: { accessToken, user: sanitizeUser(created.admin) }
  });
}

export async function adminLogin(req, res) {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, message: "Please enter valid credentials." });
    return;
  }
  const email = parsed.data.email.trim().toLowerCase();
  const user = store.read().users.find(
    (u) => u.email.toLowerCase() === email && (u.role === "ADMIN" || u.role === "TICKET_STAFF")
  );
  if (!user || !await verifyPassword(parsed.data.password, user.passwordHash)) {
    res.status(401).json({ success: false, message: "Wrong email or password" });
    return;
  }
  if (!user.active) {
    res.status(403).json({ success: false, message: "This account is inactive." });
    return;
  }
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  setRefreshCookie(req, res, refreshToken);
  res.json({ success: true, data: { accessToken, user: sanitizeUser(user) } });
}

export function refresh(req, res) {
  const token = req.cookies?.[REFRESH_COOKIE];
  if (!token) {
    res.status(401).json({ success: false, message: "No active refresh session." });
    return;
  }
  try {
    const payload = verifyRefreshToken(token);
    const user = store.read().users.find((u) => u.id === payload.sub && u.active);
    if (!user) {
      res.status(401).json({ success: false, message: "Session user not found." });
      return;
    }
    const accessToken = signAccessToken(user);
    const nextRefresh = signRefreshToken(user);
    setRefreshCookie(req, res, nextRefresh);
    res.json({ success: true, data: { accessToken, user: sanitizeUser(user) } });
  } catch {
    clearRefreshCookie(req, res);
    res.status(401).json({ success: false, message: "Refresh token expired." });
  }
}

export function logout(req, res) {
  clearRefreshCookie(req, res);
  res.json({ success: true });
}

export function getMe(req, res) {
  res.json({ success: true, data: sanitizeUser(req.user) });
}

export async function updateProfile(req, res) {
  const schema = z.object({
    name: z.string().min(2).max(80).optional(),
    phone: z.string().max(20).optional(),
    city: z.string().max(60).optional(),
    preferredLanguage: z.enum(["en", "te"]).optional()
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, message: "Invalid profile update." });
    return;
  }
  const updated = await store.mutate((db) => {
    const u = db.users.find((x) => x.id === req.user.id);
    if (!u) return null;
    Object.assign(u, parsed.data, { updatedAt: (/* @__PURE__ */ new Date()).toISOString() });
    pushNotification(db, u.id, "ACCOUNT", "Profile updated", "Your IMOVIES account details were saved.");
    return u;
  });
  if (updated) await store.syncUserToMongo(updated);
  res.json({ success: true, data: updated ? sanitizeUser(updated) : null });
}

export async function changePassword(req, res) {
  const schema = z.object({
    currentPassword: z.string().min(1),
    newPassword: z.string().min(8).regex(/[A-Za-z]/).regex(/[0-9]/)
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, message: "New password must be 8+ chars with letters and numbers." });
    return;
  }
  const valid = await verifyPassword(parsed.data.currentPassword, req.user.passwordHash);
  if (!valid) {
    res.status(401).json({ success: false, message: "Current password is incorrect." });
    return;
  }
  const nextHash = await hashPassword(parsed.data.newPassword);
  const changed = await store.mutate((db) => {
    const u = db.users.find((x) => x.id === req.user.id);
    if (!u) return null;
    u.passwordHash = nextHash;
    u.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    pushNotification(db, u.id, "ACCOUNT", "Password changed", "Your IMOVIES password was updated successfully.");
    return u;
  });
  if (changed) await store.syncUserToMongo(changed);
  res.json({ success: true, message: "Password updated successfully." });
}

export async function forgotPassword(req, res) {
  const email = String(req.body?.email || "").trim().toLowerCase();
  if (!email) {
    res.status(400).json({ success: false, message: "Please provide your email address." });
    return;
  }
  const user = store.read().users.find((u) => u.email === email);
  if (user) {
    const rawToken = crypto.randomBytes(24).toString("hex");
    await store.mutate((db) => {
      db.resetTokens.push({
        tokenHash: sha256(rawToken),
        userId: user.id,
        expiresAt: new Date(Date.now() + 30 * 60 * 1e3).toISOString(),
        used: false
      });
    });
  }
  res.json({
    success: true,
    message: "If an account matches that email, a single-use reset link has been queued (configure SMTP to deliver externally)."
  });
}
