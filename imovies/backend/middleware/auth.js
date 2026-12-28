import { store } from "../config/store.js";
import { verifyAccessToken } from "../utils/security.js";
function extractBearerToken(req) {
  const header = req.headers.authorization;
  if (header && header.startsWith("Bearer ")) {
    return header.slice(7).trim();
  }
  return null;
}
const authenticateUser = (req, res, next) => {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ success: false, message: "Authentication required. Please sign in." });
      return;
    }
    const payload = verifyAccessToken(token);
    const db = store.read();
    const user = db.users.find((u) => u.id === payload.sub);
    if (!user) {
      res.status(401).json({ success: false, message: "Account not found." });
      return;
    }
    if (!user.active) {
      res.status(403).json({ success: false, message: "Your account has been deactivated." });
      return;
    }
    req.user = user;
    next();
  } catch {
    res.status(401).json({ success: false, message: "Session expired. Please sign in again." });
  }
};
const optionalAuth = (req, _res, next) => {
  try {
    const token = extractBearerToken(req);
    if (token) {
      const payload = verifyAccessToken(token);
      const user = store.read().users.find((u) => u.id === payload.sub && u.active);
      if (user) req.user = user;
    }
  } catch {
  }
  next();
};
const authorizeRoles = (...allowed) => {
  return (req, res, next) => {
    if (!req.user) {
      res.status(401).json({ success: false, message: "Authentication required." });
      return;
    }
    if (!allowed.includes(req.user.role)) {
      res.status(403).json({ success: false, message: "You do not have permission to access this resource." });
      return;
    }
    next();
  };
};
const requireAdmin = authorizeRoles("ADMIN");
const requireCustomer = authorizeRoles("CLIENT", "ADMIN");
const requireTicketStaff = authorizeRoles("ADMIN", "TICKET_STAFF");
const verifyCookieOrigin = (req, res, next) => {
  const customHeader = req.headers["x-requested-with"];
  if (customHeader === "IMOVIES-Client") {
    next();
    return;
  }
  const host = req.headers["x-forwarded-host"] || req.headers.host || "";
  const expectedHost = host.split(",")[0].trim();
  const originOrRef = req.headers.origin || req.headers.referer || "";
  if (originOrRef && expectedHost) {
    try {
      const originHost = new URL(originOrRef).host;
      if (originHost === expectedHost) {
        next();
        return;
      }
    } catch {
    }
  }
  res.status(403).json({ success: false, message: "Request origin check failed." });
};
export {
  authenticateUser,
  authorizeRoles,
  optionalAuth,
  requireAdmin,
  requireCustomer,
  requireTicketStaff,
  verifyCookieOrigin
};
