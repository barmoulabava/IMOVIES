import fs from "fs";
import path from "path";
import mongoose from "mongoose";
import { env, hasMongoUri } from "./env.js";
import { getDataDir } from "./paths.js";
import { MongoModels } from "../models/mongooseSchemas.js";
import { hashPassword } from "../utils/security.js";
import { createInitialSeedData } from "./seedData.js";
const DATA_DIR = getDataDir();
const DATA_FILE = path.join(DATA_DIR, "imovies-store.json");
class AtomicStore {
  data = null;
  lockChain = Promise.resolve();
  mongoConnected = false;
  async init() {
    if (hasMongoUri()) {
      try {
        await mongoose.connect(env.mongodbUri);
        this.mongoConnected = true;
        console.log("[DB] Connected to MongoDB Atlas via Mongoose");
      } catch (err) {
        console.warn("[DB] MongoDB connection unavailable, continuing with atomic local persistence:", err.message);
      }
    }
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(DATA_FILE)) {
      try {
        const raw = fs.readFileSync(DATA_FILE, "utf-8");
        this.data = JSON.parse(raw);
        this.data.scanLogs ||= [];
        this.data.resetTokens ||= [];
        this.data.webhookEvents ||= [];
      } catch {
        this.data = createInitialSeedData();
        this.flushSync();
      }
    } else {
      this.data = createInitialSeedData();
      this.flushSync();
    }
    if (this.mongoConnected && this.data) {
      try {
        const mongoUsers = await MongoModels.User.find().lean();
        const byEmail = new Map(this.data.users.map((u) => [u.email.toLowerCase(), u]));
        for (const mu of mongoUsers) {
          const email = mu.email.toLowerCase();
          byEmail.set(email, {
            id: mu.id,
            name: mu.name,
            email,
            phone: mu.phone || "",
            passwordHash: mu.passwordHash,
            role: mu.role,
            active: mu.active !== false,
            city: mu.city || "Hyderabad",
            preferredLanguage: mu.preferredLanguage === "te" ? "te" : "en",
            createdAt: mu.createdAt ? new Date(mu.createdAt).toISOString() : (/* @__PURE__ */ new Date()).toISOString(),
            updatedAt: mu.updatedAt ? new Date(mu.updatedAt).toISOString() : (/* @__PURE__ */ new Date()).toISOString()
          });
        }
        this.data.users = Array.from(byEmail.values());
        this.flushSync();
        console.log(`[DB] Synced ${mongoUsers.length} user(s) from MongoDB`);
      } catch (err) {
        console.warn("[DB] Failed to hydrate users from MongoDB:", err.message);
      }
    }
    if (env.adminSeedEmail && env.adminSeedPassword && this.data) {
      const existing = this.data.users.find((u) => u.email === env.adminSeedEmail);
      if (!existing) {
        const now = (/* @__PURE__ */ new Date()).toISOString();
        const passwordHash = await hashPassword(env.adminSeedPassword);
        this.data.users.push({
          id: "usr_admin_seed",
          name: "IMOVIES Admin",
          email: env.adminSeedEmail,
          phone: "",
          passwordHash,
          role: "ADMIN",
          active: true,
          city: "Hyderabad",
          preferredLanguage: "en",
          createdAt: now,
          updatedAt: now
        });
        this.data.settings.adminSetupComplete = true;
        this.flushSync();
      }
    }
    this.pruneExpiredLocks();
  }
  isMongoConnected() {
    return this.mongoConnected;
  }
  async syncUserToMongo(user) {
    if (!this.mongoConnected) return;
    try {
      await MongoModels.User.findOneAndUpdate(
        { id: user.id },
        {
          $set: {
            id: user.id,
            name: user.name,
            email: user.email.toLowerCase(),
            phone: user.phone || "",
            passwordHash: user.passwordHash,
            role: user.role,
            active: user.active,
            city: user.city || "Hyderabad",
            preferredLanguage: user.preferredLanguage || "en"
          }
        },
        { upsert: true, new: true }
      );
    } catch (err) {
      console.warn("[DB] Failed to sync user to MongoDB:", err.message);
    }
  }
  read() {
    if (!this.data) {
      this.data = createInitialSeedData();
    }
    this.pruneExpiredLocks();
    return this.data;
  }
  /**
   * Serializes mutations through an async mutex so two concurrent seat lock
   * requests can never both acquire the same seat.
   */
  async mutate(fn) {
    let release;
    const next = new Promise((resolve) => {
      release = resolve;
    });
    const prev = this.lockChain;
    this.lockChain = prev.then(() => next);
    await prev;
    try {
      const db = this.read();
      const result = await fn(db);
      this.flushSync();
      return result;
    } finally {
      release();
    }
  }
  pruneExpiredLocks() {
    if (!this.data) return { showIds: [] };
    const now = Date.now();
    const expiredShows = /* @__PURE__ */ new Set();
    const keptLocks = this.data.seatLocks.filter((lock) => {
      const alive = new Date(lock.expiresAt).getTime() > now;
      if (!alive) expiredShows.add(lock.showId);
      return alive;
    });
    if (keptLocks.length !== this.data.seatLocks.length) {
      this.data.seatLocks = keptLocks;
      for (const b of this.data.bookings) {
        if ((b.status === "LOCKED" || b.status === "PENDING_PAYMENT") && new Date(b.lockExpiresAt).getTime() <= now) {
          b.status = "EXPIRED";
          b.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
          expiredShows.add(b.showId);
        }
      }
      this.flushSync();
    }
    return { showIds: Array.from(expiredShows) };
  }
  flushSync() {
    if (!this.data) return;
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmp = `${DATA_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2), "utf-8");
    fs.renameSync(tmp, DATA_FILE);
  }
}
const store = new AtomicStore();
export {
  store
};
