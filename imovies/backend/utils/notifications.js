import crypto from "crypto";

export function pushNotification(db, userId, type, title, message, link) {
  const n = {
    id: `ntf_${crypto.randomUUID().slice(0, 8)}`,
    userId,
    type,
    title,
    message,
    read: false,
    link,
    createdAt: new Date().toISOString()
  };
  db.notifications.unshift(n);
  return n;
}
