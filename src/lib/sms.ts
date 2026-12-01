import "server-only";

/**
 * Sends an SMS. Configure one provider in the environment:
 *   Twilio:  TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM
 * Without a provider (local development, or SMS_DEV_MODE=1) the message is only logged
 * and the caller may show the code on screen.
 */
export function smsDevMode() {
  // In production the code is never shown on screen, unless this is an explicit demo server (BOOKI_DEMO=1).
  if (process.env.NODE_ENV === "production" && process.env.BOOKI_DEMO !== "1") return false;
  return process.env.SMS_DEV_MODE === "1" || !process.env.TWILIO_ACCOUNT_SID;
}

export async function sendSms(phoneLocal: string, text: string): Promise<boolean> {
  const to = "+972" + phoneLocal.replace(/^0/, "");
  if (smsDevMode()) {
    console.log(`[sms:dev] to ${to}: ${text}`);
    return true;
  }
  const sid = process.env.TWILIO_ACCOUNT_SID, token = process.env.TWILIO_AUTH_TOKEN, from = process.env.TWILIO_FROM;
  if (!sid || !token || !from) { console.error("[sms] no provider configured"); return false; }
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: "POST",
    headers: { Authorization: "Basic " + Buffer.from(`${sid}:${token}`).toString("base64"), "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ To: to, From: from, Body: text }),
  });
  if (!res.ok) console.error("[sms] send failed", res.status, await res.text());
  return res.ok;
}
