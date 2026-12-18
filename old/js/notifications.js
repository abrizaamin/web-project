/* notifications.js - Buyer/seller notifications list. Page khulte hi sab "read" ho jati hain. */
(function () {
  const user = requireLogin();
  if (!user) return;
  const el = document.getElementById("notifList");
  const list = getNotifications(user.id);
  el.innerHTML = list.length ? list.map((n) => `
    <article class="notif-item ${n.read ? "" : "is-unread"}">
      <div>
        <h2>${esc(n.title)}</h2>
        <p>${esc(n.body)}</p>
        <small class="muted">${esc(new Date(n.createdAt).toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short" }))}</small>
      </div>
      ${n.link ? `<a class="btn btn-outline btn-sm" href="${esc(n.link)}">Open</a>` : ""}
    </article>`).join("")
    : `<div class="empty-box"><div class="icon">🔔</div><h3>No notifications yet</h3><p class="muted">We'll let you know when something happens.</p></div>`;
  markNotificationsRead(user.id);
  document.addEventListener("DOMContentLoaded", () => renderNavbar());
})();
