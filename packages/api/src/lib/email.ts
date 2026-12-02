// Sending mail.
//
// The mailing list has collected addresses and been able to unsubscribe since
// it shipped, and has never sent anything — so `pub_subscriptions.confirmed`
// has been stuck at 0 for every row, and the confirmation_token column has
// been written and never used. This is the missing half.
//
// RESEND, chosen not arbitrarily: it is an HTTP API, which is all a Worker
// can do (no SMTP sockets), it needs no SDK, and its free tier covers a list
// this size. Swapping provider means changing `post()` below and nothing else
// — everything above it is provider-agnostic on purpose.
//
// NOTHING SENDS WITHOUT A KEY. `RESEND_API_KEY` absent means every call
// returns `{ ok: false, reason: "no RESEND_API_KEY" }` and writes nothing.
// That is deliberate rather than a TODO: an unconfigured deploy must be inert,
// not half-working, and the operator can see the reason rather than watching
// mail silently not arrive.

import type { Env } from "../env";

const API = "https://api.resend.com/emails";

/**
 * Who mail comes from.
 *
 * Must be a domain verified in the provider's dashboard or every send is
 * rejected. Kept next to the code that uses it rather than in env, because a
 * wrong value here fails loudly at the provider and there is nothing to tune.
 */
const FROM = "Canopticon <hello@canopticon.com>";

export interface SendResult {
  ok: boolean;
  reason: string | null;
}

/** Sender identification in every message (CASL): who, where, how to reach
 *  them. Appended here so no message can be built without it. */
function withSender(address: string, body: Record<string, unknown>): Record<string, unknown> {
  const who = "Canopticon · Chris Telford";
  return {
    from: FROM,
    ...body,
    text: `${String(body.text ?? "")}\n\n—\n${who}\n${address}\nhttps://canopticon.com/about`,
    ...(body.html
      ? {
          html: String(body.html).replace(
            "</body>",
            `<div style="text-align:center;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:12px;line-height:1.6;color:#7a8190;padding:0 16px 28px">${esc(who)}<br>${esc(address)}<br><a href="https://canopticon.com/about" style="color:#7a8190">canopticon.com</a></div></body>`,
          ),
        }
      : {}),
  };
}

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Why nothing can be sent yet, or null when it can. */
export function cannotSend(env: Env): string | null {
  if (!env.RESEND_API_KEY) return "no RESEND_API_KEY — nothing was sent";
  // CASL: a mailing address in every message, or no message.
  if (!env.MAILING_ADDRESS) return "no MAILING_ADDRESS — CASL requires one; nothing was sent";
  return null;
}

async function post(env: Env, body: Record<string, unknown>): Promise<SendResult> {
  const key = env.RESEND_API_KEY;
  if (!key) return { ok: false, reason: "no RESEND_API_KEY — nothing was sent" };
  // CASL: a mailing address in every message, or no message. The author has
  // not set one yet (docs/blackbox/README.md §Follow), so this stays inert
  // even once a key exists.
  if (!env.MAILING_ADDRESS) {
    return { ok: false, reason: "no MAILING_ADDRESS — CASL requires one; nothing was sent" };
  }
  try {
    const res = await fetch(API, {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      // Sender identification in every message (CASL): who, where, how to
      // reach them. Appended here so no message can be built without it.
      body: JSON.stringify(withSender(env.MAILING_ADDRESS, body)),
    });
    if (!res.ok) {
      // The provider's own message, trimmed. Far more useful than "failed" —
      // an unverified sending domain and a bad key look identical otherwise.
      const detail = (await res.text().catch(() => "")).slice(0, 200);
      return { ok: false, reason: `provider ${res.status}: ${detail}` };
    }
    return { ok: true, reason: null };
  } catch (e) {
    return { ok: false, reason: String(e).slice(0, 200) };
  }
}

/**
 * Ask a new subscriber to confirm.
 *
 * Double opt-in, and not only for etiquette: anyone can type anyone's address
 * into a public form, so an unconfirmed row is an assertion about someone who
 * has not agreed to anything. Confirming is what makes the list real, and it
 * is why `confirmed` exists in a schema that never set it.
 */
export function sendConfirmation(env: Env, email: string, token: string): Promise<SendResult> {
  const url = `https://canopticon.com/confirm?token=${encodeURIComponent(token)}`;
  return post(env, {
    to: [email],
    subject: "Confirm your Canopticon subscription",
    text: `You asked for new work from Canopticon.

Confirm here: ${url}

If that was not you, ignore this — nothing is sent until you confirm, and
this address will not be written to again.`,
  });
}

/** Tell a confirmed subscriber about one new piece. */
export function sendAnnouncement(
  env: Env,
  email: string,
  args: { title: string; url: string; subtitle?: string | null; unsubscribeToken: string },
): Promise<SendResult> {
  const unsub = `https://canopticon.com/unsubscribe?token=${encodeURIComponent(args.unsubscribeToken)}`;
  return post(env, {
    to: [email],
    subject: args.title,
    text: `${args.title}
${args.subtitle ? `${args.subtitle}\n` : ""}
${args.url}

—
Unsubscribe: ${unsub}`,
    // The header that lets a mail client offer one-click unsubscribe. Without
    // it the only way out is the footer link, and readers who cannot find it
    // press "spam" instead, which costs the sending domain far more than the
    // subscriber was worth.
    headers: {
      "List-Unsubscribe": `<${unsub}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
  });
}

export interface DigestMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
  unsubscribe: string;
}

/**
 * Send the weekly email, up to a hundred messages a request (the provider's
 * batch limit), each to one reader with their own unsubscribe link and the
 * one-click header. Returns how many were accepted and why any were not.
 */
export async function sendDigests(
  env: Env,
  messages: DigestMessage[],
): Promise<{ sent: number; failed: number; reasons: string[] }> {
  const why = cannotSend(env);
  if (why) return { sent: 0, failed: messages.length, reasons: [why] };
  const address = String(env.MAILING_ADDRESS);
  let sent = 0;
  let failed = 0;
  const reasons: string[] = [];
  for (let i = 0; i < messages.length; i += 100) {
    const chunk = messages.slice(i, i + 100);
    try {
      const res = await fetch(`${API}/batch`, {
        method: "POST",
        headers: {
          authorization: `Bearer ${env.RESEND_API_KEY}`,
          "content-type": "application/json",
        },
        body: JSON.stringify(
          chunk.map((m) =>
            withSender(address, {
              to: [m.to],
              subject: m.subject,
              text: m.text,
              html: m.html,
              headers: {
                "List-Unsubscribe": `<${m.unsubscribe}>`,
                "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
              },
            }),
          ),
        ),
      });
      if (res.ok) sent += chunk.length;
      else {
        failed += chunk.length;
        reasons.push(`provider ${res.status}: ${(await res.text().catch(() => "")).slice(0, 200)}`);
      }
    } catch (e) {
      failed += chunk.length;
      reasons.push(String(e).slice(0, 200));
    }
  }
  return { sent, failed, reasons };
}
