const fs = require("fs");
const path = require("path");
const http = require("http");
const https = require("https");
const express = require("express");
const dotenv = require("dotenv");
const cron = require("node-cron");
const { createCaptureContext, resolveCybsEnv, getHost } = require("./cybersource");
const { enrichDonation } = require("./donations");
const {
  recordDonation,
  ledgerReady,
  getTransaction,
  searchTransactions,
} = require("./ledger");
const {
  sendDonationEmails,
  sendFailedDonationEmail,
  donorThankYouHtml,
  donorFailedHtml,
  staffNotifyHtml,
} = require("./mail");
const { verifyReportToken, createReportToken } = require("./report-token");
const {
  renderReportPage,
  resolveRange,
  filterDonations,
  previousComparableRange,
  buildExportCsv,
  exportFilename,
} = require("./report-page");
const { renderInvitePage } = require("./invite-page");
const {
  DEFAULT_SUBJECT,
  MAX_CONTACTS,
  inviteEmailHtml,
  normalizeContacts,
  isValidEmail,
  sendInviteEmail,
  sendInviteBatch,
} = require("./invite-mail");
const { runWeeklyReport, buildPeriodSummary, sendPeriodReportEmail, periodTitle } = require("./weekly-report");

dotenv.config({ path: path.join(__dirname, "..", ".env") });

const ROOT = path.join(__dirname, "..");
const PORT = Number(process.env.PORT) || 8080;
const ALLOWED_CURRENCIES = new Set(["USD", "ZMW"]);
const MAX_AMOUNT = {
  USD: 25000,
  ZMW: 500000,
};
const MIN_AMOUNT = {
  USD: 1,
  ZMW: 10,
};

function requireEnv(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function normalizeOrigin(value) {
  return String(value || "")
    .trim()
    .replace(/\/$/, "");
}

function parseAllowedOrigins() {
  const raw = process.env.TARGET_ORIGINS || "";
  const fromEnv = raw
    .split(",")
    .map((origin) => normalizeOrigin(origin))
    .filter(Boolean)
    .filter((origin) => origin.startsWith("https://"));

  const publicSite = normalizeOrigin(process.env.PUBLIC_SITE_URL);
  if (publicSite.startsWith("https://") && !fromEnv.includes(publicSite)) {
    fromEnv.push(publicSite);
  }

  return fromEnv;
}

function requestSelfOrigin(req) {
  const host = normalizeOrigin(req.get("x-forwarded-host") || req.get("host"));
  if (!host) return null;
  const proto = String(req.get("x-forwarded-proto") || "https")
    .split(",")[0]
    .trim();
  if (proto !== "https") return null;
  // Host may include a port; Origin never includes default 443.
  const hostname = host.split(",")[0].trim();
  return normalizeOrigin(`https://${hostname}`);
}

function resolveRequestOrigin(req) {
  const allowed = new Set(parseAllowedOrigins());
  const selfOrigin = requestSelfOrigin(req);
  // Always trust the deployment's own HTTPS origin (covers new App Platform URLs).
  if (selfOrigin) {
    allowed.add(selfOrigin);
  }

  const headerOrigin = normalizeOrigin(req.get("origin"));
  if (headerOrigin && allowed.has(headerOrigin)) {
    return headerOrigin;
  }

  const referer = String(req.get("referer") || "").trim();
  if (referer) {
    try {
      const refererOrigin = normalizeOrigin(new URL(referer).origin);
      if (allowed.has(refererOrigin)) {
        return refererOrigin;
      }
    } catch {
      // ignore invalid referer
    }
  }

  // Same-origin fetch from the donate page may omit Origin in some proxies;
  // fall back to this host when it is HTTPS.
  if (selfOrigin && allowed.has(selfOrigin)) {
    return selfOrigin;
  }

  return null;
}

function normalizeAmount(value, currency) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) {
    return null;
  }
  const rounded = Math.round(amount * 100) / 100;
  if (rounded < MIN_AMOUNT[currency] || rounded > MAX_AMOUNT[currency]) {
    return null;
  }
  return rounded.toFixed(2);
}

function loadDevHttpsOptions() {
  const keyPath = path.join(__dirname, "certs", "dev-key.pem");
  const certPath = path.join(__dirname, "certs", "dev-cert.pem");
  if (!fs.existsSync(keyPath) || !fs.existsSync(certPath)) {
    return null;
  }
  return {
    key: fs.readFileSync(keyPath),
    cert: fs.readFileSync(certPath),
  };
}

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "256kb" }));

app.get("/api/health", async (_req, res) => {
  // Keep this fast: landing used to hide Donate until /api/health returned, and
  // Cybersource TSS lookups here were taking multi-second round trips.
  const cybsEnv = resolveCybsEnv();
  res.json({
    status: "ok",
    cybs_env: cybsEnv,
    cybs_api_host: getHost(cybsEnv),
    donate_ready: Boolean(
      process.env.MERCHANT_ID && process.env.CYBS_KEY_ID && process.env.CYBS_SECRET_KEY,
    ),
    mail_ready: Boolean(process.env.RESEND_API_KEY),
    ledger_ready: ledgerReady(),
    ledger_source: "cybersource",
  });
});

app.post("/api/donate/session", async (req, res) => {
  try {
    const currency = String(req.body?.currency || "")
      .trim()
      .toUpperCase();
    if (!ALLOWED_CURRENCIES.has(currency)) {
      return res.status(400).json({
        error: "Please choose USD or ZMW to continue.",
      });
    }

    const amount = normalizeAmount(req.body?.amount, currency);
    if (!amount) {
      return res.status(400).json({
        error: `Please enter an amount between ${MIN_AMOUNT[currency]} and ${MAX_AMOUNT[currency].toLocaleString("en-ZM")} ${currency}.`,
      });
    }

    // Unified Checkout requires every listed targetOrigin to match the page.
    // Send only the caller's origin (must be in TARGET_ORIGINS allowlist).
    const requestOrigin = resolveRequestOrigin(req);
    if (!requestOrigin) {
      return res.status(403).json({
        error: "We're having some trouble proceeding right now. Please try again later.",
      });
    }

    const session = await createCaptureContext({
      merchantId: requireEnv("MERCHANT_ID"),
      keyId: requireEnv("CYBS_KEY_ID"),
      secretKey: requireEnv("CYBS_SECRET_KEY"),
      env: resolveCybsEnv(),
      targetOrigins: [requestOrigin],
      amount,
      currency,
    });

    return res.json({
      amount,
      currency,
      capture_context: session.capture_context,
      client_library: session.client_library,
      client_library_integrity: session.client_library_integrity,
    });
  } catch (error) {
    console.error("[donate/session]", error.message, error.details || "");
    const status = error.status && error.status >= 400 && error.status < 600 ? error.status : 502;
    return res.status(status).json({
      error: "We're having some trouble proceeding right now. Please try again later.",
      detail: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
});

app.post("/api/donate/complete", async (req, res) => {
  try {
    const status = String(req.body?.status || "approved").toLowerCase();
    const currency = String(req.body?.currency || "")
      .trim()
      .toUpperCase();
    const amount = normalizeAmount(req.body?.amount, currency);
    if (!amount || !ALLOWED_CURRENCIES.has(currency)) {
      return res.status(400).json({ error: "Invalid donation details." });
    }

    const requestedStatus =
      status === "approved" ? "approved" : status === "declined" ? "declined" : "failed";

    const donation = await enrichDonation({
      amount,
      currency,
      reference: req.body?.reference || "",
      resultJwt: req.body?.result_jwt || "",
      transientToken: req.body?.transient_token || "",
      paymentResult: req.body?.payment_result || null,
      paymentCompleted: Boolean(req.body?.payment_completed),
      status: requestedStatus,
      errorMessage: req.body?.error_message || "",
    });

    // Prefer client-provided contact fields when Payment Details is unavailable.
    if (!donation.email && req.body?.email) donation.email = String(req.body.email).trim();
    if (!donation.name && req.body?.name) donation.name = String(req.body.name).trim();

    // Allow backdated SEED-* rows for report demos without affecting live checkout.
    if (
      String(donation.reference || "").startsWith("SEED-") &&
      req.body?.when_iso &&
      !Number.isNaN(Date.parse(req.body.when_iso))
    ) {
      donation.whenIso = new Date(req.body.when_iso).toISOString();
    }

    await recordDonation(donation);

    const finalStatus = String(donation.status || requestedStatus).toLowerCase();
    const isSeed = String(donation.reference || "").startsWith("SEED-");
    let donorEmailSent = false;
    if (!isSeed) {
      if (finalStatus === "approved") {
        if (!donation.email) {
          console.warn(
            "[donate/complete] approved without donor email; thank-you skipped",
            donation.reference || "",
          );
        }
        const mailResults = await sendDonationEmails(donation);
        // Donor thank-you is always the first job when donation.email is present.
        const donorResult =
          donation.email && Array.isArray(mailResults) ? mailResults[0] : null;
        donorEmailSent = Boolean(
          donorResult &&
            donorResult.status === "fulfilled" &&
            donorResult.value &&
            !donorResult.value.skipped,
        );
      } else {
        await sendFailedDonationEmail(donation);
      }
    }

    return res.json({
      ok: true,
      recorded: true,
      donor_email_sent: donorEmailSent,
      reference: donation.reference,
      status: finalStatus,
      amount: donation.amount,
      currency: donation.currency,
      error_message: donation.error_message || "",
    });
  } catch (error) {
    console.error("[donate/complete]", error.message);
    return res.status(500).json({
      error: "We're having some trouble proceeding right now. Please try again later.",
    });
  }
});

async function loadDonationsForReport(req) {
  const { period, from, to } = resolveRange({
    periodInput: req.query.period,
    fromInput: req.query.from,
    toInput: req.query.to,
  });
  const prev = previousComparableRange(period, from, to);
  const rangeStart = prev.from < from ? prev.from : from;
  const donations = await searchTransactions({ from: rangeStart, to });
  return { period, from, to, donations };
}

// Obscure staff donations log — requires signed ?t= token from donation emails.
app.get("/internal/giving", async (req, res) => {
  const token = String(req.query.t || "");
  if (!verifyReportToken(token)) {
    return res.redirect(302, "/");
  }

  try {
    const { donations } = await loadDonationsForReport(req);
    res.set("X-Robots-Tag", "noindex, nofollow, noarchive");
    res.set("Cache-Control", "no-store");
    res.type("html").send(
      renderReportPage({
        periodInput: req.query.period,
        fromInput: req.query.from,
        toInput: req.query.to,
        token,
        donations,
        cybsEnv: resolveCybsEnv(),
      }),
    );
  } catch (error) {
    console.error("[giving]", error.message, error.details || "");
    return res.status(500).type("text").send("Could not load donations log.");
  }
});

app.get("/internal/giving.csv", async (req, res) => {
  const token = String(req.query.t || "");
  if (!verifyReportToken(token)) {
    return res.redirect(302, "/");
  }

  try {
    const { period, from, to, donations } = await loadDonationsForReport(req);
    const { fromValue, toValue } = resolveRange({
      periodInput: req.query.period,
      fromInput: req.query.from,
      toInput: req.query.to,
    });
    const rows = filterDonations(donations, from, to);
    const filename = exportFilename({ period, fromValue, toValue });
    res.set("X-Robots-Tag", "noindex, nofollow, noarchive");
    res.set("Cache-Control", "no-store");
    res.set("Content-Disposition", `attachment; filename="${filename}"`);
    res.type("text/csv").send(buildExportCsv(rows));
  } catch (error) {
    console.error("[giving.csv]", error.message);
    return res.status(500).type("text").send("Could not export donations.");
  }
});

app.get("/internal/giving/transaction/:id", async (req, res) => {
  const token = String(req.query.t || "");
  if (!verifyReportToken(token)) {
    return res.status(403).json({ error: "Invalid or expired report link." });
  }

  try {
    const detail = await getTransaction(String(req.params.id || "").trim());
    res.set("Cache-Control", "no-store");
    return res.json({ ok: true, transaction: detail });
  } catch (error) {
    console.error("[giving/transaction]", error.message);
    const status = error.status === 404 ? 404 : 500;
    return res.status(status).json({
      error: status === 404 ? "Transaction not found." : "Could not load transaction details.",
    });
  }
});

app.get("/internal/giving/invite", (req, res) => {
  const token = String(req.query.t || "");
  if (!verifyReportToken(token)) {
    return res.redirect(302, "/");
  }
  res.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  res.set("Cache-Control", "no-store");
  res.type("html").send(renderInvitePage({ token }));
});

app.get("/internal/giving/invite/preview", (req, res) => {
  const token = String(req.query.t || "");
  if (!verifyReportToken(token)) {
    return res.status(403).type("text").send("Invalid or expired report link.");
  }
  res.set("Cache-Control", "no-store");
  res.type("html").send(inviteEmailHtml({ name: req.query.name || "" }));
});

app.post("/internal/giving/invite/send", async (req, res) => {
  const token = String(req.body?.t || req.query.t || "");
  if (!verifyReportToken(token)) {
    return res.status(403).json({ error: "Invalid or expired report link." });
  }
  if (!process.env.RESEND_API_KEY) {
    return res.status(503).json({ error: "Email is not configured (RESEND_API_KEY)." });
  }

  const mode = String(req.body?.mode || "").toLowerCase();
  const subject = String(req.body?.subject || DEFAULT_SUBJECT).trim() || DEFAULT_SUBJECT;

  try {
    if (mode === "test") {
      const testEmail = String(req.body?.test_email || "").trim().toLowerCase();
      if (!isValidEmail(testEmail)) {
        return res.status(400).json({ error: "Enter a valid test email address." });
      }
      await sendInviteEmail({
        to: testEmail,
        name: req.body?.name || "",
        subject,
      });
      return res.json({ ok: true, mode: "test", sent: 1, to: testEmail });
    }

    if (mode !== "send") {
      return res.status(400).json({ error: "Unknown send mode." });
    }

    if (String(req.body?.confirm || "").trim().toUpperCase() !== "SEND") {
      return res.status(400).json({ error: "Type SEND to confirm the bulk send." });
    }

    const { contacts, rejected } = normalizeContacts(req.body?.contacts || []);
    if (!contacts.length) {
      return res.status(400).json({ error: "No valid contacts to email." });
    }
    if (contacts.length > MAX_CONTACTS) {
      return res.status(400).json({
        error: `Too many contacts. Maximum is ${MAX_CONTACTS} per send.`,
      });
    }

    console.log(
      "[invite/send] starting batch",
      contacts.length,
      "skipped",
      rejected.length,
    );
    const results = await sendInviteBatch({ contacts, subject });
    const sent = results.filter((row) => row.status === "sent").length;
    const failed = results.filter((row) => row.status === "failed").length;
    console.log("[invite/send] finished", { sent, failed });
    return res.json({
      ok: true,
      mode: "send",
      sent,
      failed,
      skipped: rejected.length,
      failures: results.filter((row) => row.status === "failed").slice(0, 25),
    });
  } catch (error) {
    console.error("[invite/send]", error.message);
    return res.status(500).json({ error: error.message || "Could not send invites." });
  }
});

app.post("/internal/giving/weekly-preview", async (req, res) => {
  const token = String(req.body?.t || req.query.t || "");
  if (!verifyReportToken(token)) {
    return res.status(403).json({ error: "Invalid or expired report link." });
  }

  try {
    const to = String(req.body?.email || "papiasb@gmail.com").trim();
    const summary = await runWeeklyReport({ to });
    return res.json({
      ok: true,
      sent_to: to,
      approved: summary.count,
      totals: summary.totals,
    });
  } catch (error) {
    console.error("[weekly-preview]", error.message);
    return res.status(500).json({ error: error.message });
  }
});

app.post("/internal/giving/email-summary", async (req, res) => {
  const token = String(req.body?.t || req.query.t || "");
  if (!verifyReportToken(token)) {
    return res.status(403).json({ error: "Invalid or expired report link." });
  }

  const to = String(req.body?.email || "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
    return res.status(400).json({ error: "Enter a valid email address." });
  }

  try {
    const { period, from, to: rangeTo } = resolveRange({
      periodInput: req.body?.period,
      fromInput: req.body?.from,
      toInput: req.body?.to,
    });
    const summary = await buildPeriodSummary({ from, to: rangeTo });
    const title = periodTitle(period, summary.startIso, summary.endIso);
    const sent = await sendPeriodReportEmail(summary, { to, period, title });
    if (sent?.skipped) {
      return res.status(503).json({ error: "Email sending is not configured right now." });
    }
    return res.json({
      ok: true,
      sent_to: to,
      period,
      title,
      approved: summary.count,
      unsuccessful: summary.failedCount,
      totals: summary.totals,
    });
  } catch (error) {
    console.error("[email-summary]", error.message);
    return res.status(500).json({ error: error.message || "Could not send summary." });
  }
});

// Browser preview of branded donation emails (no send).
app.get("/api/donate/email-preview", (req, res) => {
  const kind = String(req.query.kind || "donor").toLowerCase();
  const donation = {
    amount: req.query.amount || "50.00",
    currency: String(req.query.currency || "USD").toUpperCase(),
    name: req.query.name || "Papias",
    email: req.query.email || "papiasb@gmail.com",
    reference: req.query.reference || "PREVIEW-REF",
    whenIso: new Date().toISOString(),
    error_message: req.query.error || "The issuing bank declined this payment.",
  };

  let html = donorThankYouHtml(donation);
  if (kind === "staff") html = staffNotifyHtml(donation);
  if (kind === "failed") html = donorFailedHtml(donation);
  res.type("html").send(html);
});

// Dev helper: send sample donor + staff emails without a live payment.
app.post("/api/donate/test-email", async (req, res) => {
  const allowed =
    process.env.ALLOW_TEST_EMAIL === "true" || process.env.NODE_ENV !== "production";
  if (!allowed) {
    return res.status(403).json({ error: "Test email endpoint disabled." });
  }
  if (!process.env.RESEND_API_KEY) {
    return res.status(400).json({
      error: "Set RESEND_API_KEY in .env before testing emails.",
    });
  }

  try {
    const donation = {
      amount: req.body?.amount || "50.00",
      currency: String(req.body?.currency || "USD").toUpperCase(),
      name: req.body?.name || "Test Donor",
      email: req.body?.email || process.env.TEST_DONOR_EMAIL || "",
      reference: req.body?.reference || `TEST-${Date.now()}`,
      whenIso: new Date().toISOString(),
      status: "approved",
    };

    if (!donation.email) {
      return res.status(400).json({
        error: "Provide email in the body, or set TEST_DONOR_EMAIL in .env.",
      });
    }

    await sendDonationEmails(donation);
    return res.json({
      ok: true,
      sent_to_donor: donation.email,
      sent_to_staff: process.env.DONATION_NOTIFY_EMAIL || "e.munalula@mulatiwafoundation.org",
    });
  } catch (error) {
    console.error("[donate/test-email]", error.message);
    return res.status(500).json({ error: error.message });
  }
});

app.use(express.static(ROOT, { extensions: ["html"], index: "index.html" }));

app.use((_req, res) => {
  res.status(404).type("text").send("Not found");
});

if (process.env.WEEKLY_REPORT_CRON !== "false") {
  // Monday 08:30 Africa/Lusaka (CAT)
  cron.schedule(
    "30 8 * * 1",
    () => {
      runWeeklyReport().catch((error) => {
        console.error("[weekly-report]", error.message);
      });
    },
    { timezone: "Africa/Lusaka" },
  );
  console.log("Weekly donation report scheduled for Mondays 08:30 Africa/Lusaka");
}

const useHttps = process.env.DEV_HTTPS !== "false";
const httpsOptions = useHttps ? loadDevHttpsOptions() : null;

function logLedgerStartup() {
  console.log(
    `[ledger] source=cybersource ready=${ledgerReady()} env=${resolveCybsEnv()}`,
  );
  if (process.env.NODE_ENV !== "production") {
    const token = createReportToken({ ttlSeconds: 60 * 60 * 24 * 7 });
    if (token) {
      const scheme = httpsOptions ? "https" : "http";
      console.log(
        `[invite] staff invite UI: ${scheme}://localhost:${PORT}/internal/giving/invite?t=${token}`,
      );
    }
  }
}

if (httpsOptions) {
  https.createServer(httpsOptions, app).listen(PORT, () => {
    console.log(`Mulatiwa Foundation listening on https://localhost:${PORT}`);
    console.log("Accept the self-signed certificate warning once, then open /donate.html");
    logLedgerStartup();
  });
} else {
  http.createServer(app).listen(PORT, () => {
    console.log(`Mulatiwa Foundation listening on http://localhost:${PORT}`);
    if (process.env.NODE_ENV !== "production") {
      console.warn(
        "Cybersource requires HTTPS targetOrigins. Add server/certs or set TARGET_ORIGINS to your HTTPS deploy URL.",
      );
    }
    logLedgerStartup();
  });
}
