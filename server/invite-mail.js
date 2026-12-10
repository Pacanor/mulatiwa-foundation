const { sendWithResend } = require("./mail");

const SITE_URL = String(
  process.env.PUBLIC_SITE_URL ||
    "https://mulatiwa-foundation-2-qaz68.ondigitalocean.app",
).replace(/\/$/, "");
const DONATE_URL = `${SITE_URL}/donate.html`;
const FROM =
  process.env.RESEND_FROM ||
  "Mulatiwa Foundation <donations@mulatiwafoundation.org>";
const REPLY_TO =
  process.env.DONATION_NOTIFY_EMAIL || "e.munalula@mulatiwafoundation.org";

const NAVY = "#123a6d";
const NAVY_DEEP = "#0c2a52";
const GOLD = "#e8c23a";
const CREAM = "#f6f3ea";
const PAPER = "#fffdf8";
const INK = "#17212b";
const MUTED = "#66727e";

const DEFAULT_SUBJECT = "An invitation to support Mulatiwa Foundation";
const MAX_CONTACTS = 250;
const SEND_GAP_MS = 400;

function escapeHtml(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function firstNameFrom(name = "") {
  const cleaned = String(name || "")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return "";
  return cleaned.split(" ")[0];
}

function greetingFor(name = "") {
  const first = firstNameFrom(name);
  return first ? `Dear ${first},` : "Dear friend,";
}

function inviteEmailHtml({ name = "" } = {}) {
  const greeting = escapeHtml(greetingFor(name));
  const donateUrl = escapeHtml(DONATE_URL);
  const siteUrl = escapeHtml(SITE_URL);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Support Mulatiwa Foundation</title>
</head>
<body style="margin:0;padding:0;background:${CREAM};">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">
    A personal invitation from Prof Esther Munalula to support Mulatiwa Foundation’s work in Rufunsa.
  </div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${CREAM};">
    <tr>
      <td align="center" style="padding:28px 16px 40px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;background:${PAPER};border-radius:18px;overflow:hidden;border:1px solid rgba(18,58,109,0.10);">
          <tr>
            <td style="background:${NAVY};padding:0;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td style="height:4px;background:${GOLD};font-size:0;line-height:0;">&nbsp;</td>
                </tr>
                <tr>
                  <td style="padding:22px 28px 18px;">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                      <tr>
                        <td valign="middle" style="padding-right:12px;">
                          <div style="width:40px;height:40px;border-radius:12px;background:${GOLD};color:${NAVY};font-family:Georgia,'Times New Roman',serif;font-size:14px;font-weight:700;line-height:40px;text-align:center;">MF</div>
                        </td>
                        <td valign="middle">
                          <div style="font-family:Helvetica,Arial,sans-serif;color:#ffffff;font-size:16px;font-weight:800;">Mulatiwa Foundation</div>
                          <div style="font-family:Helvetica,Arial,sans-serif;color:rgba(255,255,255,0.72);font-size:12px;margin-top:2px;">Building minds, shaping futures</div>
                        </td>
                      </tr>
                    </table>
                    <p style="margin:16px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:11px;font-weight:800;letter-spacing:0.16em;text-transform:uppercase;color:${GOLD};">
                      An invitation to give
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:30px 28px 10px;">
              <p style="margin:0 0 16px;font-family:Helvetica,Arial,sans-serif;font-size:16px;line-height:1.65;color:${INK};">
                ${greeting}
              </p>
              <p style="margin:0 0 14px;font-family:Helvetica,Arial,sans-serif;font-size:16px;line-height:1.65;color:${INK};">
                I do trust that you are well. I am writing because I value your judgment, and because Mulatiwa Foundation’s work is beginning to take root in communities that need it most.
              </p>
              <p style="margin:0 0 14px;font-family:Helvetica,Arial,sans-serif;font-size:16px;line-height:1.65;color:${INK};">
                Mulatiwa Foundation was registered on 15 August 2025 under the Non-Governmental Organisations’ Act, 2009 (certificate no. RNGO 101/2648/2025). Our purpose is to empower people through STEM — Science, Technology, English and Mathematics — so that more learners can reach college and university. In time, we will also expand into healthy ageing.
              </p>
              <p style="margin:0 0 14px;font-family:Helvetica,Arial,sans-serif;font-size:16px;line-height:1.65;color:${INK};">
                We have started in Rufunsa, in rural eastern Lusaka Province, working with Kabulanshishi Primary School and Kazemba Secondary School. Mulatiwa has adopted a Form Two class — both the classroom and the learners — as a prototype for later scale. The young people receive intensive STEM coaching, a stronger learning environment, teaching aids, a classroom refresh, and sport to help manage adolescent stress.
              </p>
              <p style="margin:0 0 22px;font-family:Helvetica,Arial,sans-serif;font-size:16px;line-height:1.65;color:${INK};">
                If you are able, I invite you to make a one-off gift today. Your support helps this prototype class — and the model we hope to grow beyond it. You can give securely here:
              </p>
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 18px;">
                <tr>
                  <td>
                    <a href="${donateUrl}" style="display:inline-block;background:${GOLD};color:${NAVY};text-decoration:none;padding:14px 24px;border-radius:999px;font-family:Helvetica,Arial,sans-serif;font-size:15px;font-weight:800;">
                      Donate now
                    </a>
                  </td>
                </tr>
              </table>
              <p style="margin:0 0 14px;font-family:Helvetica,Arial,sans-serif;font-size:14px;line-height:1.6;color:${MUTED};">
                Or open <a href="${donateUrl}" style="color:${NAVY};font-weight:700;">${donateUrl}</a>
              </p>
              <p style="margin:0 0 14px;font-family:Helvetica,Arial,sans-serif;font-size:16px;line-height:1.65;color:${INK};">
                If a gift is not possible right now, your encouragement and your willingness to share Mulatiwa’s story still matter greatly. For longer-term or partnership support, you are welcome to reply to this email.
              </p>
              <p style="margin:22px 0 6px;font-family:Georgia,'Times New Roman',serif;font-size:16px;line-height:1.55;color:${NAVY};">
                Faithfully,
              </p>
              <p style="margin:0 0 4px;font-family:Georgia,'Times New Roman',serif;font-size:17px;line-height:1.4;color:${NAVY};font-weight:700;">
                Prof Esther Munalula
              </p>
              <p style="margin:0 0 2px;font-family:Helvetica,Arial,sans-serif;font-size:13px;line-height:1.5;color:${MUTED};">
                FCG, FZaAS · BSc (Hons), MSc, MA, PgD, PhD (Stellenbosch)
              </p>
              <p style="margin:0 0 8px;font-family:Helvetica,Arial,sans-serif;font-size:12px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:${NAVY};">
                Chairperson
              </p>
            </td>
          </tr>
          <tr>
            <td style="background:${NAVY_DEEP};padding:22px 28px;">
              <p style="margin:0 0 8px;font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:700;color:#ffffff;">
                Mulatiwa Foundation
              </p>
              <p style="margin:0 0 10px;font-family:Helvetica,Arial,sans-serif;font-size:12px;line-height:1.55;color:rgba(255,255,255,0.72);">
                Plot 272, Olive Tree Road<br />
                Meanwood Ibex Hill, Lusaka, Zambia
              </p>
              <p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:12px;line-height:1.55;">
                <a href="${siteUrl}/" style="color:${GOLD};text-decoration:none;">Visit mulatiwafoundation.org</a>
                &nbsp;·&nbsp;
                <a href="${donateUrl}" style="color:${GOLD};text-decoration:none;">Donate</a>
              </p>
            </td>
          </tr>
        </table>
        <p style="margin:18px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:12px;line-height:1.5;color:${MUTED};max-width:600px;">
          Registered NGO RNGO 101/2648/2025 · Lusaka, Zambia
        </p>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function normalizeEmail(value) {
  return String(value || "")
    .trim()
    .toLowerCase();
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(value));
}

function normalizeContacts(rawContacts = []) {
  const seen = new Set();
  const contacts = [];
  const rejected = [];

  for (const row of Array.isArray(rawContacts) ? rawContacts : []) {
    const email = normalizeEmail(row?.email || row?.Email || row?.EMAIL);
    const name = String(row?.name || row?.Name || row?.full_name || row?.fullName || "")
      .replace(/\s+/g, " ")
      .trim();
    if (!email) {
      rejected.push({ reason: "missing_email", row });
      continue;
    }
    if (!isValidEmail(email)) {
      rejected.push({ reason: "invalid_email", email });
      continue;
    }
    if (seen.has(email)) {
      rejected.push({ reason: "duplicate", email });
      continue;
    }
    seen.add(email);
    contacts.push({ email, name });
  }

  return { contacts, rejected };
}

async function sendInviteEmail({ to, name, subject }) {
  return sendWithResend({
    to,
    subject: subject || DEFAULT_SUBJECT,
    html: inviteEmailHtml({ name }),
    replyTo: REPLY_TO,
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function sendInviteBatch({ contacts, subject, onProgress } = {}) {
  const results = [];
  for (let index = 0; index < contacts.length; index += 1) {
    const contact = contacts[index];
    try {
      const value = await sendInviteEmail({
        to: contact.email,
        name: contact.name,
        subject,
      });
      results.push({ email: contact.email, status: "sent", value });
    } catch (error) {
      results.push({
        email: contact.email,
        status: "failed",
        error: error.message || String(error),
      });
    }
    if (typeof onProgress === "function") {
      onProgress({ index, total: contacts.length, email: contact.email });
    }
    if (index < contacts.length - 1) {
      await sleep(SEND_GAP_MS);
    }
  }
  return results;
}

module.exports = {
  DEFAULT_SUBJECT,
  MAX_CONTACTS,
  DONATE_URL,
  SITE_URL,
  FROM,
  inviteEmailHtml,
  normalizeContacts,
  isValidEmail,
  sendInviteEmail,
  sendInviteBatch,
};
