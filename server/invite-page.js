const {
  DEFAULT_SUBJECT,
  MAX_CONTACTS,
  DONATE_URL,
  SITE_URL,
} = require("./invite-mail");
const { renderStaffTabs, staffTabsCss, escapeHtml } = require("./staff-chrome");

function renderInvitePage({ token }) {
  const nextToken = createSafeToken(token);
  const tabs = renderStaffTabs({ token: nextToken, active: "invite" });

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="robots" content="noindex, nofollow, noarchive" />
  <meta name="theme-color" content="#1B5EA8" />
  <title>Invite supporters · Mulatiwa Foundation</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Source+Sans+3:ital,wght@0,400;0,600;0,700;0,800&display=swap" rel="stylesheet" />
  <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='16' fill='%231B5EA8'/%3E%3Ctext x='32' y='42' text-anchor='middle' font-family='Georgia,serif' font-size='22' font-weight='700' fill='%23E8C23A'%3EMF%3C/text%3E%3C/svg%3E" />
  <script src="https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js" defer></script>
  <style>
    :root {
      --navy: #123a6d; --navy-deep: #0c2a52; --blue: #1b5ea8; --gold: #e8c23a;
      --cream: #f6f3ea; --paper: #fffdf8; --ink: #17212b; --muted: #66727e;
      --fail: #9b1b1b; --ok: #0f6b3c; --ok-soft: #e7f5ec; --fail-soft: #f8e8e8;
      --navy-soft: #e8eef6; --line: rgba(18, 58, 109, 0.14); --radius: 28px;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0; color: var(--ink);
      background:
        radial-gradient(ellipse 80% 50% at 10% -10%, rgba(27, 94, 168, 0.18), transparent 55%),
        radial-gradient(ellipse 60% 40% at 90% 0%, rgba(232, 194, 58, 0.16), transparent 50%),
        linear-gradient(180deg, #eef3f8 0%, var(--cream) 42%, var(--paper) 100%);
      font-family: "Source Sans 3", "Helvetica Neue", Arial, sans-serif;
      font-size: 16px; line-height: 1.6; min-height: 100vh;
      -webkit-font-smoothing: antialiased;
    }
    a { color: inherit; text-decoration: none; }
    .shell { width: min(1100px, calc(100% - 40px)); margin: 0 auto; padding: 28px 0 72px; }
    .topbar { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: 28px; }
    .brand { display: inline-flex; align-items: center; gap: 12px; color: var(--navy); }
    .brand-mark {
      width: 44px; height: 44px; border-radius: 14px; background: var(--navy); color: var(--gold);
      display: grid; place-items: center; font-family: Georgia, "Times New Roman", serif; font-weight: 700; font-size: 15px;
    }
    .brand strong { display: block; font-size: 1.05rem; line-height: 1.1; }
    .brand small { display: block; color: var(--muted); font-size: 0.82rem; font-weight: 600; }
    .panel {
      position: relative; background: rgba(255, 253, 248, 0.92); border: 1px solid var(--line);
      border-radius: var(--radius); padding: clamp(24px, 4vw, 36px);
      box-shadow: 0 24px 60px rgba(18, 58, 109, 0.08); backdrop-filter: blur(8px); overflow: hidden;
    }
    .panel::before {
      content: ""; position: absolute; left: 0; right: 0; top: 0; height: 4px;
      background: linear-gradient(90deg, var(--navy), var(--blue) 55%, var(--gold));
    }
    .eyebrow { margin: 0 0 10px; color: var(--blue); font-size: 12px; font-weight: 800; letter-spacing: 0.16em; text-transform: uppercase; }
    h1 {
      margin: 0; font-family: Georgia, "Times New Roman", serif; color: var(--navy);
      font-size: clamp(2rem, 3.4vw, 2.7rem); line-height: 1.1; letter-spacing: -0.03em;
    }
    .lead { margin: 0 0 24px; max-width: 62ch; color: var(--muted); }
    ${staffTabsCss}
    .grid {
      display: grid; grid-template-columns: 1.05fr 0.95fr; gap: 22px; align-items: start;
    }
    @media (max-width: 900px) { .grid { grid-template-columns: 1fr; } }
    .card {
      border: 1px solid var(--line); border-radius: 20px; background: #fff; padding: 18px;
    }
    .card h2 {
      margin: 0 0 8px; font-family: Georgia, "Times New Roman", serif; color: var(--navy);
      font-size: 1.25rem; letter-spacing: -0.02em;
    }
    .hint { margin: 0 0 14px; color: var(--muted); font-size: 0.92rem; }
    label { display: block; margin: 0 0 14px; font-size: 13px; font-weight: 700; color: var(--navy); }
    input[type="text"], input[type="email"], input[type="file"] {
      display: block; width: 100%; margin-top: 6px; min-height: 46px; padding: 10px 12px;
      border: 1px solid var(--line); border-radius: 12px; background: var(--paper);
      font: inherit; color: var(--ink);
    }
    input[type="file"] { padding: 10px; }
    .actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 8px; }
    .action-btn {
      appearance: none; border: 1px solid var(--line); background: #fff; color: var(--navy);
      min-height: 44px; padding: 0 16px; border-radius: 999px; font: inherit; font-size: 13px;
      font-weight: 800; cursor: pointer;
    }
    .action-btn.primary { background: var(--navy); color: #fff; border-color: var(--navy); }
    .action-btn.gold { background: var(--gold); color: var(--navy); border-color: var(--gold); }
    .action-btn:disabled { opacity: 0.55; cursor: not-allowed; }
    .meta {
      display: flex; flex-wrap: wrap; gap: 10px; margin: 0 0 12px;
    }
    .pill {
      display: inline-flex; align-items: center; min-height: 32px; padding: 0 12px;
      border-radius: 999px; background: var(--navy-soft); color: var(--navy);
      font-size: 12px; font-weight: 800;
    }
    .pill.warn { background: var(--fail-soft); color: var(--fail); }
    .pill.ok { background: var(--ok-soft); color: var(--ok); }
    .table-wrap {
      max-height: 320px; overflow: auto; border: 1px solid var(--line); border-radius: 14px;
    }
    table { width: 100%; border-collapse: collapse; font-size: 0.92rem; }
    th, td { padding: 10px 12px; text-align: left; border-bottom: 1px solid var(--line); }
    th { position: sticky; top: 0; background: var(--cream); color: var(--navy); font-size: 12px; letter-spacing: 0.06em; text-transform: uppercase; }
    .preview-frame {
      width: 100%; min-height: 640px; border: 1px solid var(--line); border-radius: 14px; background: #fff;
    }
    .status { margin: 12px 0 0; font-size: 0.92rem; color: var(--muted); }
    .status.is-error { color: var(--fail); font-weight: 700; }
    .status.is-ok { color: var(--ok); font-weight: 700; }
    .confirm {
      margin-top: 12px; padding: 14px; border-radius: 14px; background: var(--fail-soft);
      border: 1px solid rgba(155, 27, 27, 0.16); display: none;
    }
    .confirm.is-open { display: block; }
    .footnote { margin: 18px 0 0; color: var(--muted); font-size: 0.88rem; }
    .toast {
      position: fixed; left: 50%; bottom: 24px; transform: translateX(-50%) translateY(20px);
      background: var(--navy); color: #fff; padding: 12px 18px; border-radius: 999px;
      opacity: 0; pointer-events: none; transition: 0.25s ease; z-index: 40; font-weight: 700;
    }
    .toast.is-on { opacity: 1; transform: translateX(-50%) translateY(0); }
  </style>
</head>
<body>
  <div class="shell">
    <div class="topbar">
      <a class="brand" href="${escapeHtml(SITE_URL)}/" aria-label="Mulatiwa Foundation">
        <span class="brand-mark">MF</span>
        <span><strong>Mulatiwa</strong><small>Foundation</small></span>
      </a>
    </div>

    <section class="panel">
      <p class="eyebrow">Staff only</p>
      <div class="panel-heading">
        <h1>Invite supporters</h1>
        ${tabs}
      </div>
      <p class="lead">
        Upload a contact list, preview Prof Esther’s invitation, send yourself a test, then fire the batch.
        Every email includes a live Donate link to <strong>${escapeHtml(DONATE_URL)}</strong>.
      </p>

      <div class="grid">
        <div class="card">
          <h2>1. Contacts</h2>
          <p class="hint">
            Accepts <strong>.xlsx</strong>, <strong>.xls</strong>, or <strong>.csv</strong>.
            Use columns named <strong>email</strong> and optionally <strong>name</strong>
            (or first_name / full_name). Max ${MAX_CONTACTS} unique addresses per send.
          </p>
          <label>
            Spreadsheet
            <input id="file-input" type="file" accept=".xlsx,.xls,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel" />
          </label>
          <div class="meta" id="meta" hidden>
            <span class="pill ok" id="count-pill">0 ready</span>
            <span class="pill warn" id="skip-pill" hidden>0 skipped</span>
          </div>
          <div class="table-wrap" id="table-wrap" hidden>
            <table>
              <thead><tr><th>#</th><th>Name</th><th>Email</th></tr></thead>
              <tbody id="contacts-body"></tbody>
            </table>
          </div>
          <p class="status" id="parse-status"></p>

          <h2 style="margin-top:22px">2. Send</h2>
          <label>
            Subject
            <input id="subject-input" type="text" value="${escapeHtml(DEFAULT_SUBJECT)}" maxlength="160" />
          </label>
          <label>
            Test email address
            <input id="test-email-input" type="email" placeholder="you@example.com" autocomplete="email" />
          </label>
          <div class="actions">
            <button type="button" class="action-btn" id="preview-btn">Refresh preview</button>
            <button type="button" class="action-btn primary" id="test-btn">Send test email</button>
            <button type="button" class="action-btn gold" id="send-btn" disabled>Send to all</button>
          </div>
          <div class="confirm" id="confirm-box">
            <p class="hint" style="margin-bottom:10px">
              This will email <strong id="confirm-count">0</strong> people. Type <strong>SEND</strong> to confirm.
            </p>
            <label>
              Confirmation
              <input id="confirm-input" type="text" autocomplete="off" placeholder="SEND" />
            </label>
            <div class="actions">
              <button type="button" class="action-btn gold" id="confirm-send-btn">Confirm send</button>
              <button type="button" class="action-btn" id="confirm-cancel-btn">Cancel</button>
            </div>
          </div>
          <p class="status" id="send-status"></p>
        </div>

        <div class="card">
          <h2>Email preview</h2>
          <p class="hint">Personalisation uses the first contact’s name when available.</p>
          <iframe class="preview-frame" id="preview-frame" title="Invite email preview"></iframe>
        </div>
      </div>
      <p class="footnote">
        Staff-only link. Access expires with the donations-log token (about 7 days).
        Open a fresh link from a staff donation email when needed.
      </p>
    </section>
  </div>
  <div class="toast" id="toast" role="status" aria-live="polite"></div>
  <script>
    (function () {
      var token = ${JSON.stringify(nextToken)};
      var maxContacts = ${MAX_CONTACTS};
      var contacts = [];
      var fileInput = document.getElementById("file-input");
      var meta = document.getElementById("meta");
      var countPill = document.getElementById("count-pill");
      var skipPill = document.getElementById("skip-pill");
      var tableWrap = document.getElementById("table-wrap");
      var contactsBody = document.getElementById("contacts-body");
      var parseStatus = document.getElementById("parse-status");
      var subjectInput = document.getElementById("subject-input");
      var testEmailInput = document.getElementById("test-email-input");
      var previewFrame = document.getElementById("preview-frame");
      var previewBtn = document.getElementById("preview-btn");
      var testBtn = document.getElementById("test-btn");
      var sendBtn = document.getElementById("send-btn");
      var confirmBox = document.getElementById("confirm-box");
      var confirmCount = document.getElementById("confirm-count");
      var confirmInput = document.getElementById("confirm-input");
      var confirmSendBtn = document.getElementById("confirm-send-btn");
      var confirmCancelBtn = document.getElementById("confirm-cancel-btn");
      var sendStatus = document.getElementById("send-status");
      var toast = document.getElementById("toast");

      function showToast(message) {
        toast.textContent = message;
        toast.classList.add("is-on");
        window.setTimeout(function () { toast.classList.remove("is-on"); }, 2800);
      }

      function setParseStatus(message, isError) {
        parseStatus.textContent = message || "";
        parseStatus.className = "status" + (isError ? " is-error" : "");
      }

      function setSendStatus(message, kind) {
        sendStatus.textContent = message || "";
        sendStatus.className = "status" + (kind === "error" ? " is-error" : kind === "ok" ? " is-ok" : "");
      }

      function normalizeEmail(value) {
        return String(value || "").trim().toLowerCase();
      }

      function isValidEmail(value) {
        return /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(normalizeEmail(value));
      }

      function pick(row, keys) {
        for (var i = 0; i < keys.length; i += 1) {
          var key = keys[i];
          if (row[key] != null && String(row[key]).trim()) return String(row[key]).trim();
        }
        var lower = {};
        Object.keys(row || {}).forEach(function (k) { lower[String(k).toLowerCase().trim()] = row[k]; });
        for (var j = 0; j < keys.length; j += 1) {
          var lk = String(keys[j]).toLowerCase();
          if (lower[lk] != null && String(lower[lk]).trim()) return String(lower[lk]).trim();
        }
        return "";
      }

      function normalizeRows(rows) {
        var seen = {};
        var ready = [];
        var skipped = 0;
        rows.forEach(function (row) {
          var email = normalizeEmail(pick(row, ["email", "Email", "EMAIL", "e-mail", "mail"]));
          var name = pick(row, ["name", "Name", "full_name", "fullName", "Full Name", "first_name", "First Name", "firstname"]);
          if (!email) { skipped += 1; return; }
          if (!isValidEmail(email)) { skipped += 1; return; }
          if (seen[email]) { skipped += 1; return; }
          seen[email] = true;
          ready.push({ email: email, name: name });
        });
        return { ready: ready, skipped: skipped };
      }

      function renderContacts() {
        contactsBody.innerHTML = contacts.map(function (c, i) {
          return "<tr><td>" + (i + 1) + "</td><td>" + escapeHtml(c.name || "—") + "</td><td>" + escapeHtml(c.email) + "</td></tr>";
        }).join("");
        meta.hidden = contacts.length === 0;
        tableWrap.hidden = contacts.length === 0;
        countPill.textContent = contacts.length + " ready";
        sendBtn.disabled = contacts.length === 0;
        confirmCount.textContent = String(contacts.length);
      }

      function escapeHtml(value) {
        return String(value == null ? "" : value)
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;");
      }

      async function refreshPreview() {
        var sample = contacts[0] || { name: "Friend" };
        var res = await fetch("/internal/giving/invite/preview?t=" + encodeURIComponent(token) +
          "&name=" + encodeURIComponent(sample.name || ""));
        var html = await res.text();
        previewFrame.srcdoc = html;
      }

      fileInput.addEventListener("change", function () {
        var file = fileInput.files && fileInput.files[0];
        if (!file) return;
        if (typeof XLSX === "undefined") {
          setParseStatus("Spreadsheet library is still loading. Try again in a moment.", true);
          return;
        }
        var reader = new FileReader();
        reader.onload = function (event) {
          try {
            var data = new Uint8Array(event.target.result);
            var workbook = XLSX.read(data, { type: "array" });
            var sheet = workbook.Sheets[workbook.SheetNames[0]];
            var rows = XLSX.utils.sheet_to_json(sheet, { defval: "" });
            var parsed = normalizeRows(rows);
            if (parsed.ready.length > maxContacts) {
              setParseStatus("Too many contacts (" + parsed.ready.length + "). Max is " + maxContacts + " per send.", true);
              contacts = [];
              renderContacts();
              return;
            }
            contacts = parsed.ready;
            renderContacts();
            skipPill.hidden = parsed.skipped === 0;
            skipPill.textContent = parsed.skipped + " skipped";
            setParseStatus(
              contacts.length
                ? "Loaded " + contacts.length + " contact" + (contacts.length === 1 ? "" : "s") +
                  (parsed.skipped ? " (" + parsed.skipped + " skipped)." : ".")
                : "No valid email addresses found.",
              contacts.length === 0
            );
            refreshPreview();
          } catch (error) {
            console.error(error);
            setParseStatus("Could not read that file. Use .xlsx, .xls, or .csv with an email column.", true);
          }
        };
        reader.readAsArrayBuffer(file);
      });

      previewBtn.addEventListener("click", function () {
        refreshPreview().catch(function () {
          setSendStatus("Could not load preview.", "error");
        });
      });

      testBtn.addEventListener("click", async function () {
        var email = normalizeEmail(testEmailInput.value);
        if (!isValidEmail(email)) {
          setSendStatus("Enter a valid test email address.", "error");
          return;
        }
        testBtn.disabled = true;
        setSendStatus("Sending test…");
        try {
          var res = await fetch("/internal/giving/invite/send", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              t: token,
              mode: "test",
              subject: subjectInput.value,
              test_email: email,
              name: (contacts[0] && contacts[0].name) || "",
            }),
          });
          var body = await res.json().catch(function () { return {}; });
          if (!res.ok) throw new Error(body.error || "Test send failed.");
          setSendStatus("Test sent to " + email + ".", "ok");
          showToast("Test email sent");
        } catch (error) {
          setSendStatus(error.message || "Test send failed.", "error");
        } finally {
          testBtn.disabled = false;
        }
      });

      sendBtn.addEventListener("click", function () {
        if (!contacts.length) return;
        confirmInput.value = "";
        confirmBox.classList.add("is-open");
      });

      confirmCancelBtn.addEventListener("click", function () {
        confirmBox.classList.remove("is-open");
      });

      confirmSendBtn.addEventListener("click", async function () {
        if (String(confirmInput.value || "").trim().toUpperCase() !== "SEND") {
          setSendStatus("Type SEND to confirm the bulk send.", "error");
          return;
        }
        confirmSendBtn.disabled = true;
        sendBtn.disabled = true;
        setSendStatus("Sending to " + contacts.length + " contacts… this can take a minute.");
        try {
          var res = await fetch("/internal/giving/invite/send", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              t: token,
              mode: "send",
              subject: subjectInput.value,
              contacts: contacts,
              confirm: "SEND",
            }),
          });
          var body = await res.json().catch(function () { return {}; });
          if (!res.ok) throw new Error(body.error || "Bulk send failed.");
          var sent = body.sent || 0;
          var failed = body.failed || 0;
          setSendStatus(
            "Done. Sent " + sent + (failed ? ", failed " + failed : "") + ".",
            failed ? "error" : "ok"
          );
          showToast("Invite batch finished");
          confirmBox.classList.remove("is-open");
        } catch (error) {
          setSendStatus(error.message || "Bulk send failed.", "error");
        } finally {
          confirmSendBtn.disabled = false;
          sendBtn.disabled = contacts.length === 0;
        }
      });

      refreshPreview().catch(function () {});
    })();
  </script>
</body>
</html>`;
}

function createSafeToken(token) {
  return String(token || "");
}

module.exports = {
  renderInvitePage,
};
