function escapeHtml(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderStaffTabs({ token, active = "log" } = {}) {
  const t = encodeURIComponent(String(token || ""));
  const items = [
    { id: "log", label: "Donations log", href: `/internal/giving?t=${t}` },
    {
      id: "invite",
      label: "Invite supporters",
      href: `/internal/giving/invite?t=${t}`,
    },
  ];
  return `<nav class="staff-tabs" aria-label="Staff tools">
    ${items
      .map((item) => {
        const current = item.id === active;
        return `<a class="staff-tab${current ? " is-active" : ""}" href="${item.href}"${
          current ? ' aria-current="page"' : ""
        }>${escapeHtml(item.label)}</a>`;
      })
      .join("")}
  </nav>`;
}

const staffTabsCss = `
    .panel-heading {
      display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between;
      gap: 14px 20px; margin: 0 0 28px;
    }
    .panel-heading h1 { margin: 0; }
    .staff-tabs {
      display: inline-flex; flex-wrap: wrap; gap: 0; margin: 0; padding: 4px;
      border-radius: 999px; border: 1px solid var(--line); background: #fff;
      margin-left: auto;
    }
    .staff-tab {
      display: inline-flex; align-items: center; min-height: 40px; padding: 0 16px;
      border-radius: 999px; color: var(--navy); font-size: 13px; font-weight: 700;
    }
    .staff-tab.is-active { background: var(--navy); color: #fff; }
`;

module.exports = {
  renderStaffTabs,
  staffTabsCss,
  escapeHtml,
};
