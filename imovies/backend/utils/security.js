import bcrypt from "bcryptjs";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
const hashPassword = async (password) => {
  return bcrypt.hash(password, 12);
};
const verifyPassword = async (password, hash) => {
  if (!hash) return false;
  return bcrypt.compare(password, hash);
};
const signAccessToken = (user) => {
  const payload = {
    sub: user.id,
    email: user.email,
    role: user.role,
    name: user.name
  };
  return jwt.sign(payload, env.jwtSecret, { expiresIn: "30m" });
};
const signRefreshToken = (user) => {
  return jwt.sign({ sub: user.id, role: user.role, jti: crypto.randomUUID() }, env.jwtRefreshSecret, {
    expiresIn: "7d"
  });
};
const verifyAccessToken = (token) => {
  return jwt.verify(token, env.jwtSecret);
};
const verifyRefreshToken = (token) => {
  return jwt.verify(token, env.jwtRefreshSecret);
};
const sanitizeUser = (user) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  phone: user.phone,
  role: user.role,
  active: user.active,
  city: user.city,
  preferredLanguage: user.preferredLanguage,
  createdAt: user.createdAt
});
const signQrReference = (bookingRef) => {
  const nonce = crypto.randomBytes(6).toString("hex");
  const sig = crypto.createHmac("sha256", env.qrSigningSecret).update(`${bookingRef}.${nonce}`).digest("hex").slice(0, 16);
  return `IMV.${bookingRef}.${nonce}.${sig}`;
};
const verifyQrReference = (qrPayload) => {
  const trimmed = qrPayload.trim();
  if (/^IMV-[A-Z0-9]{6,10}$/.test(trimmed.toUpperCase())) {
    return { valid: true, bookingRef: trimmed.toUpperCase() };
  }
  const parts = trimmed.split(".");
  if (parts.length !== 4 || parts[0] !== "IMV") {
    return { valid: false, bookingRef: null };
  }
  const [, bookingRef, nonce, sig] = parts;
  const expected = crypto.createHmac("sha256", env.qrSigningSecret).update(`${bookingRef}.${nonce}`).digest("hex").slice(0, 16);
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return { valid: false, bookingRef: null };
  }
  return { valid: true, bookingRef };
};
const verifyRazorpaySignature = (orderId, paymentId, signature) => {
  if (!env.razorpayKeySecret) return false;
  const body = `${orderId}|${paymentId}`;
  const expected = crypto.createHmac("sha256", env.razorpayKeySecret).update(body).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};
const verifyWebhookSignature = (rawBody, signature) => {
  const secret = env.razorpayWebhookSecret || env.razorpayKeySecret;
  if (!secret) return false;
  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};
const createBookingRef = () => {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  const bytes = crypto.randomBytes(7);
  for (let i = 0; i < 7; i++) {
    code += chars[bytes[i] % chars.length];
  }
  return `IMV-${code}`;
};
const sha256 = (value) => crypto.createHash("sha256").update(value).digest("hex");
const sanitizeObject = (input) => {
  if (Array.isArray(input)) {
    return input.map(sanitizeObject);
  }
  if (input && typeof input === "object") {
    const clean = {};
    for (const [key, value] of Object.entries(input)) {
      if (key.startsWith("$") || key.includes(".")) continue;
      clean[key] = sanitizeObject(value);
    }
    return clean;
  }
  return input;
};
const isSafeHttpUrl = (url) => {
  if (!url) return false;
  if (url.startsWith("/")) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
};
export {
  createBookingRef,
  hashPassword,
  isSafeHttpUrl,
  sanitizeObject,
  sanitizeUser,
  sha256,
  signAccessToken,
  signQrReference,
  signRefreshToken,
  verifyAccessToken,
  verifyPassword,
  verifyQrReference,
  verifyRazorpaySignature,
  verifyRefreshToken,
  verifyWebhookSignature
};
