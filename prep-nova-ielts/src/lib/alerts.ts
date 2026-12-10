/**
 * Operator alerts for production errors. Messages go to a Telegram chat when
 * TELEGRAM_ALERT_BOT_TOKEN and TELEGRAM_ALERT_CHAT_ID are set, and always to the
 * server log (visible in the hosting provider's function logs).
 */
const recent = new Map<string, number>();
const DEDUPE_MS = 10 * 60 * 1000;

export function isAlertingConfigured() {
  return Boolean(
    process.env.TELEGRAM_ALERT_BOT_TOKEN?.trim() &&
    process.env.TELEGRAM_ALERT_CHAT_ID?.trim(),
  );
}

export async function sendOperatorAlert(
  title: string,
  details: Record<string, unknown> = {},
) {
  console.error(JSON.stringify({ level: "error", alert: title, ...details }));
  if (!isAlertingConfigured()) return;

  const fingerprint = `${title}:${String(details.message ?? "").slice(0, 200)}`;
  const now = Date.now();
  const last = recent.get(fingerprint);
  if (last && now - last < DEDUPE_MS) return;
  recent.set(fingerprint, now);
  if (recent.size > 500) recent.clear();

  const lines = [
    `🚨 ${title}`,
    `env: ${process.env.VERCEL_ENV || process.env.NODE_ENV || "unknown"}`,
    ...Object.entries(details).map(
      ([key, value]) => `${key}: ${String(value).slice(0, 500)}`,
    ),
  ];

  try {
    await fetch(
      `https://api.telegram.org/bot${process.env.TELEGRAM_ALERT_BOT_TOKEN}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: process.env.TELEGRAM_ALERT_CHAT_ID,
          text: lines.join("\n").slice(0, 3900),
          disable_web_page_preview: true,
        }),
        signal: AbortSignal.timeout(5_000),
      },
    );
  } catch (error) {
    console.error("Telegram alert failed", error);
  }
}
