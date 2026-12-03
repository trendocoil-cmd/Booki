import "server-only";
import { sendSms } from "./sms";
import { sendWhatsApp, whatsappLive } from "./whatsapp";

/** Name of the WhatsApp "Authentication" template (copy-code button), see docs/whatsapp-templates.md. */
export const LOGIN_TEMPLATE = "booki_login_code";

/**
 * Delivers a login code. WhatsApp first (when connected); if that fails, SMS
 * (Twilio when configured, or the on-screen code in local development).
 * The code itself is never written to the messages log.
 */
export async function sendLoginCode(phone: string, code: string, lang: "ar" | "he", smsText: string): Promise<boolean> {
  if (whatsappLive()) {
    const sent = await sendWhatsApp({
      businessId: null,
      phone,
      kind: "login_code",
      body: "[login code]",
      template: { name: LOGIN_TEMPLATE, lang, body: [code], buttons: [{ type: "url", suffix: code }] },
    });
    if (sent) return true;
  }
  return sendSms(phone, smsText);
}
