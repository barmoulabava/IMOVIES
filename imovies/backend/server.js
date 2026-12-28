import fs from "fs";
import http from "http";
import { createRequire } from "module";
import path from "path";
import { pathToFileURL } from "url";
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import { env } from "./config/env.js";
import { getFrontendDir } from "./config/paths.js";
import { store } from "./config/store.js";
import { apiRouter } from "./routes/api.js";
import { attachSocketServer, emitSeatUpdate } from "./services/socketService.js";
import { sanitizeObject } from "./utils/security.js";
async function bootstrap() {
  await store.init();
  const app = express();
  app.set("trust proxy", 1);
  const httpServer = http.createServer(app);
  attachSocketServer(httpServer);
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      frameguard: false
      // Allow AI Studio preview iframe
    })
  );
  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin) return cb(null, true);
        if (env.clientUrl && origin === env.clientUrl) return cb(null, true);
        if (/^https?:\/\/localhost(:\d+)?$/.test(origin)) return cb(null, true);
        if (origin.endsWith(".run.app") || origin.endsWith(".vercel.app")) return cb(null, true);
        return cb(null, true);
      },
      credentials: true,
      methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"]
    })
  );
  app.use(cookieParser());
  app.use(
    express.json({
      limit: "2mb",
      verify: (req, _res, buf) => {
        if (req.originalUrl === "/api/v1/payments/webhook") {
          req.rawBody = buf;
        }
      }
    })
  );
  app.use((req, _res, next) => {
    if (req.body && typeof req.body === "object") {
      req.body = sanitizeObject(req.body);
    }
    next();
  });
  app.use(
    "/api/v1/auth",
    rateLimit({
      windowMs: 15 * 60 * 1e3,
      max: 120,
      standardHeaders: true,
      legacyHeaders: false
    })
  );
  app.use(
    "/api/v1",
    rateLimit({
      windowMs: 60 * 1e3,
      max: 300,
      standardHeaders: true,
      legacyHeaders: false
    })
  );
  app.use("/api/v1", apiRouter);
  setInterval(() => {
    const { showIds } = store.pruneExpiredLocks();
    for (const showId of showIds) {
      emitSeatUpdate(showId, { reason: "lock-expired" });
    }
  }, 15e3).unref();
  const frontendDir = getFrontendDir();
  const backendOnly = process.env.BACKEND_ONLY === "true";
  if (!backendOnly && frontendDir) {
    const zipCandidates = [
      path.join(frontendDir, "dist/downloads/imovies-monorepo.zip"),
      path.join(frontendDir, "public/downloads/imovies-monorepo.zip")
    ];
    app.get("/downloads/imovies-monorepo.zip", (_req, res, next) => {
      const zipPath = zipCandidates.find((p) => fs.existsSync(p));
      if (!zipPath) return next();
      res.download(zipPath, "imovies-monorepo.zip");
    });
  }
  if (backendOnly || !frontendDir) {
    app.get("/", (_req, res) => {
      res.json({
        success: true,
        service: "IMOVIES API",
        health: "/api/v1/health"
      });
    });
  } else if (!env.isProd) {
    let viteEntry = "vite";
    try {
      const reqFromFrontend = createRequire(path.join(frontendDir, "package.json"));
      viteEntry = pathToFileURL(reqFromFrontend.resolve("vite")).href;
    } catch {
    }
    const viteMod = await import(viteEntry);
    const vite = await viteMod.createServer({
      root: frontendDir,
      configFile: path.join(frontendDir, "vite.config.js"),
      server: { middlewareMode: true, hmr: false },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(frontendDir, "dist");
    if (fs.existsSync(path.join(distDir, "index.html"))) {
      app.use(express.static(distDir));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distDir, "index.html"));
      });
    } else {
      app.get("/", (_req, res) => {
        res.json({
          success: true,
          service: "IMOVIES API",
          health: "/api/v1/health",
          note: "Frontend build not found at frontend/dist. Run npm run build from the monorepo root."
        });
      });
    }
  }
  app.use((err, _req, res, _next) => {
    console.error("[API Error]", err.message);
    res.status(500).json({
      success: false,
      message: "Something went wrong while processing your request."
    });
  });
  httpServer.listen(env.port, "0.0.0.0", () => {
    console.log(`IMOVIES server listening on http://localhost:${env.port}`);
  });
}
bootstrap().catch((err) => {
  console.error("Failed to start IMOVIES server:", err);
  process.exit(1);
});
