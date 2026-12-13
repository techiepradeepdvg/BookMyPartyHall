import crypto from "node:crypto";
import { getDb } from "./db";

export async function createNotification(params: {
  userId: string;
  type: string;
  title: string;
  message: string;
  link?: string;
  sendEmail?: boolean;
}) {
  const db = getDb();
  const id = `not-${crypto.randomUUID().slice(0, 8)}`;
  let emailSent = 0;

  if (params.sendEmail !== false && process.env.RESEND_API_KEY) {
    try {
      const user = db.prepare("SELECT email, name FROM users WHERE id = ?").get(params.userId) as
        | { email: string; name: string }
        | undefined;
      if (user?.email) {
        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: process.env.EMAIL_FROM || "UtsavSpace <onboarding@resend.dev>",
            to: [user.email],
            subject: params.title,
            html: `<div style="font-family:sans-serif;padding:16px"><h2>${params.title}</h2><p>Hi ${user.name},</p><p>${params.message}</p></div>`,
          }),
        });
        if (res.ok) emailSent = 1;
      }
    } catch {
      // Keep notification resilient even if external email API fails
    }
  } else if (params.sendEmail !== false) {
    // Local mode: mark simulated email dispatch as logged
    emailSent = 1;
  }

  db.prepare(
    `INSERT INTO notifications (id, user_id, type, title, message, link, is_read, email_sent)
     VALUES (?, ?, ?, ?, ?, ?, 0, ?)`
  ).run(id, params.userId, params.type, params.title, params.message, params.link ?? null, emailSent);

  return id;
}

export function logPlatformActivity(params: {
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  details?: Record<string, unknown>;
}) {
  const db = getDb();
  const id = `log-${crypto.randomUUID().slice(0, 8)}`;
  db.prepare(
    `INSERT INTO platform_activity_logs (id, actor_id, action, entity_type, entity_id, details_json)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    params.actorId ?? null,
    params.action,
    params.entityType,
    params.entityId ?? null,
    JSON.stringify(params.details ?? {})
  );
}
