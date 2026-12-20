export type ExternalAlertPayload = {
  title: string;
  body: string;
  locationName: string;
  severity: "info" | "notice" | "warning";
  timestampIso: string;
};

/**
 * Optional Telegram Bot alert channel. Disabled cleanly unless both
 * TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID are configured server-side.
 */
export function isTelegramConfigured(): boolean {
  return Boolean(
    process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID
  );
}

export async function sendTelegramAlert(
  payload: ExternalAlertPayload
): Promise<{ sent: boolean; reason?: string }> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) {
    return {
      sent: false,
      reason: "Chưa cấu hình TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID trên server.",
    };
  }
  const text = `[ATMOS · ${payload.locationName}]\n${payload.title}\n${payload.body}\n(${payload.timestampIso})`;
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text }),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) {
      return { sent: false, reason: `Telegram API HTTP ${res.status}` };
    }
    return { sent: true };
  } catch (err) {
    return {
      sent: false,
      reason: err instanceof Error ? err.message : "Telegram request failed",
    };
  }
}
