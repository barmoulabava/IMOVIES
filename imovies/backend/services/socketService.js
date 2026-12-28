import { Server } from "socket.io";
import { verifyAccessToken } from "../utils/security.js";
let ioInstance = null;
function emitRoomPresence(showId) {
  if (!ioInstance) return;
  const room = ioInstance.sockets.adapter.rooms.get(`show:${showId}`);
  const count = room ? room.size : 0;
  ioInstance.to(`show:${showId}`).emit("show:viewer-count", { showId, count });
}
function getShowViewerCount(showId) {
  const room = ioInstance?.sockets.adapter.rooms.get(`show:${showId}`);
  return room ? room.size : 0;
}
function attachSocketServer(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: true,
      credentials: true
    },
    path: "/socket.io"
  });
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (typeof token === "string" && token.length > 0) {
      try {
        const payload = verifyAccessToken(token);
        socket.data.user = payload;
      } catch {
      }
    }
    next();
  });
  io.on("connection", (socket) => {
    const user = socket.data.user;
    const joinedShows = /* @__PURE__ */ new Set();
    if (user?.sub) {
      socket.join(`user:${user.sub}`);
      if (user.role === "ADMIN" || user.role === "TICKET_STAFF") {
        socket.join("admin:analytics");
      }
    }
    socket.on("show:join", (showId) => {
      if (typeof showId === "string" && showId.length > 0 && showId.length < 64) {
        socket.join(`show:${showId}`);
        joinedShows.add(showId);
        emitRoomPresence(showId);
      }
    });
    socket.on("show:leave", (showId) => {
      if (typeof showId === "string" && showId.length > 0 && showId.length < 64) {
        socket.leave(`show:${showId}`);
        joinedShows.delete(showId);
        emitRoomPresence(showId);
      }
    });
    socket.on("disconnect", () => {
      for (const showId of joinedShows) {
        emitRoomPresence(showId);
      }
      joinedShows.clear();
    });
  });
  ioInstance = io;
  return io;
}
function emitSeatUpdate(showId, payload) {
  ioInstance?.to(`show:${showId}`).emit("show:seats-updated", {
    showId,
    at: (/* @__PURE__ */ new Date()).toISOString(),
    ...payload
  });
}
function emitUserNotification(userId, payload) {
  ioInstance?.to(`user:${userId}`).emit("notification:new", payload);
}
function emitAdminAnalyticsUpdate() {
  ioInstance?.to("admin:analytics").emit("admin:analytics-updated", { at: (/* @__PURE__ */ new Date()).toISOString() });
}
export {
  attachSocketServer,
  emitAdminAnalyticsUpdate,
  emitSeatUpdate,
  emitUserNotification,
  getShowViewerCount
};
