import { ResendBatchReply } from "@app/shared";
import type { Mailer, Message, SendManyResult } from "./mailer.ts";

// A header that is not a whole number becomes null.
function quota(value: string | null): number | null {
  if (value === null || !/^\d+$/.test(value.trim())) return null;
  const n = Number(value.trim());
  return Number.isSafeInteger(n) ? n : null;
}

// The factory reads this line from Workers Logs to warn before the free mail limit.
function logQuota(res: Response): void {
  const daily = res.headers.get("x-resend-daily-quota");
  const monthly = res.headers.get("x-resend-monthly-quota");
  if (daily !== null || monthly !== null) {
    console.log(JSON.stringify({ kind: "resend-quota", daily: quota(daily), monthly: quota(monthly) }));
  }
}

// The email as Resend wants it. JSON leaves out html and headers when they are not given.
function toEmail(from: string, { to, subject, text, html, headers }: Message) {
  return { from, to: [to], subject, text, html, headers };
}

// The positions Resend refused. A body that cannot be read gives none: a 2xx still means the batch was taken.
async function refusedPositions(res: Response, count: number): Promise<number[]> {
  const reply = ResendBatchReply.safeParse(await res.json().catch(() => null));
  if (!reply.success) return [];
  return [...new Set(reply.data.errors.map((e) => e.index))].filter((i) => i >= 0 && i < count);
}

// 408 and 409 are left out of "refused": an earlier call with the same key may have gone out.
function failedResult(status: number): SendManyResult {
  const refused = status >= 400 && status < 500 && status !== 408 && status !== 409;
  return { outcome: refused ? "refused" : "unknown", status };
}

// The most emails Resend takes in one batch.
const MAX_BATCH = 100;
const BATCH_LIMIT_MS = 20_000;

// Resend's shared test sender works on the free plan before a domain is verified.
const DEFAULT_FROM = "onboarding@resend.dev";

export function createResendMailer(
  apiKey: string,
  fetcher: typeof fetch = (...args) => fetch(...args),
  from = DEFAULT_FROM,
  batchLimitMs = BATCH_LIMIT_MS,
): Mailer {
  return {
    async send(message) {
      const res = await fetcher("https://api.resend.com/emails", {
        method: "POST",
        headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
        body: JSON.stringify(toEmail(from, message)),
      });
      // Status only: the response body could echo the key back.
      if (!res.ok) throw new Error(`resend_failed_${res.status}`);
      logQuota(res);
    },

    async sendMany(messages, key) {
      if (messages.length === 0) return { outcome: "sent", refused: [] };
      if (messages.length > MAX_BATCH) return { outcome: "refused", status: null };
      let res: Response;
      try {
        res = await fetcher("https://api.resend.com/emails/batch", {
          method: "POST",
          headers: {
            authorization: `Bearer ${apiKey}`,
            "content-type": "application/json",
            "idempotency-key": key,
            // Sends the good emails and lists the bad ones. Without it, one bad email stops them all.
            "x-batch-validation": "permissive",
          },
          body: JSON.stringify(messages.map((message) => toEmail(from, message))),
          signal: AbortSignal.timeout(batchLimitMs),
        });
      } catch {
        // A time-out or a lost connection. The error is dropped, as it could hold the key or an address.
        return { outcome: "unknown", status: null };
      }
      logQuota(res);
      if (!res.ok) return failedResult(res.status);
      return { outcome: "sent", refused: await refusedPositions(res, messages.length) };
    },
  };
}
