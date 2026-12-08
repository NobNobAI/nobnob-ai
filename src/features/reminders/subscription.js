import { z } from "zod";

export function isPushEndpoint(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !url.port && !url.hash &&
      (url.hostname === "fcm.googleapis.com" ||
       url.hostname === "updates.push.services.mozilla.com" ||
       url.hostname === "web.push.apple.com" ||
       url.hostname.endsWith(".push.apple.com") ||
       url.hostname.endsWith(".notify.windows.com"));
  } catch {
    return false;
  }
}

export const pushSubscriptionSchema = z.object({
  endpoint: z.string().max(2048).refine(isPushEndpoint, "Layanan notifikasi browser belum didukung."),
  expirationTime: z.number().nullable().optional(),
  keys: z.object({
    p256dh: z.string().regex(/^[A-Za-z0-9_-]{87}$/),
    auth: z.string().regex(/^[A-Za-z0-9_-]{22}$/),
  }).strict(),
}).strict();
