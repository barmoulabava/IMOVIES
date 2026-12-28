import crypto from "crypto";
import fs from "fs";
import path from "path";
import dotenv from "dotenv";
import { getDataDir, getEnvFileCandidates } from "./paths.js";
for (const envPath of getEnvFileCandidates()) {
  if (fs.existsSync(envPath)) {
    dotenv.config({ path: envPath });
  }
}
function loadRuntimeSecrets() {
  const secretsDir = getDataDir();
  const secretsFile = path.join(secretsDir, "runtime-secrets.json");
  try {
    if (fs.existsSync(secretsFile)) {
      const parsed = JSON.parse(fs.readFileSync(secretsFile, "utf-8"));
      if (parsed.jwtSecret && parsed.jwtRefreshSecret && parsed.qrSigningSecret) {
        return {
          jwtSecret: parsed.jwtSecret,
          jwtRefreshSecret: parsed.jwtRefreshSecret,
          qrSigningSecret: parsed.qrSigningSecret
        };
      }
    }
  } catch {
  }
  const fresh = {
    jwtSecret: crypto.randomBytes(32).toString("hex"),
    jwtRefreshSecret: crypto.randomBytes(32).toString("hex"),
    qrSigningSecret: crypto.randomBytes(32).toString("hex")
  };
  try {
    if (!fs.existsSync(secretsDir)) fs.mkdirSync(secretsDir, { recursive: true });
    fs.writeFileSync(secretsFile, JSON.stringify(fresh, null, 2), { encoding: "utf-8", mode: 384 });
  } catch {
  }
  return fresh;
}
const runtimeSecrets = loadRuntimeSecrets();
const env = {
  port: Number(process.env.PORT || 3e3),
  nodeEnv: process.env.NODE_ENV || "development",
  isProd: process.env.NODE_ENV === "production",
  mongodbUri: process.env.MONGODB_URI || "",
  jwtSecret: process.env.JWT_SECRET || runtimeSecrets.jwtSecret,
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || runtimeSecrets.jwtRefreshSecret,
  qrSigningSecret: process.env.QR_SIGNING_SECRET || runtimeSecrets.qrSigningSecret,
  adminSeedEmail: (process.env.ADMIN_SEED_EMAIL || "").trim().toLowerCase(),
  adminSeedPassword: process.env.ADMIN_SEED_PASSWORD || "",
  tmdbApiKey: process.env.TMDB_API_KEY || "",
  razorpayKeyId: process.env.RAZORPAY_KEY_ID || "",
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || "",
  razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || "",
  clientUrl: process.env.CLIENT_URL || process.env.APP_URL || "",
  seatLockMinutes: Math.max(1, Number(process.env.SEAT_LOCK_MINUTES || 5)),
  cancellationCutoffMinutes: Math.max(0, Number(process.env.CANCELLATION_CUTOFF_MINUTES || 120)),
  cancellationFeePercent: Math.min(100, Math.max(0, Number(process.env.CANCELLATION_FEE_PERCENT || 15))),
  convenienceFeePerTicket: Math.max(0, Number(process.env.CONVENIENCE_FEE_PER_TICKET || 35)),
  taxPercent: Math.max(0, Number(process.env.TAX_PERCENT || 18)),
  maxSeatsPerBooking: Math.min(12, Math.max(1, Number(process.env.MAX_SEATS_PER_BOOKING || 8)))
};
const hasRazorpayKeys = () => Boolean(env.razorpayKeyId && env.razorpayKeySecret);
const hasTmdbKey = () => Boolean(env.tmdbApiKey);
const hasMongoUri = () => Boolean(env.mongodbUri);
export {
  env,
  hasMongoUri,
  hasRazorpayKeys,
  hasTmdbKey
};
