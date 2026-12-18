/* order-confirmation.js - Thank-you page (inline script yahan move kiya, escapeHtml crash fix) */
(function () {
  const user = requireLogin();
  if (!user) return;

  document.addEventListener("DOMContentLoaded", () => {
    const ids = (new URLSearchParams(window.location.search).get("ids") || "").split(",").map((s) => s.trim()).filter(Boolean);
    const mine = getOrders().filter((o) => o.userId === user.id);
    const matched = ids.length ? mine.filter((o) => ids.includes(o.id)) : mine.slice(0, 1);
    const listEl = document.getElementById("confirmedOrdersList");
    const subEl = document.getElementById("confirmSubtext");
    const mailEl = document.getElementById("emailSentNotice");

    if (!matched.length) {
      listEl.innerHTML = `
        <div class="empty-orders">
          <h2>No recent order found</h2>
          <p class="muted">You can view all your past purchases on your orders page.</p>
          <a href="orders.html" class="btn btn-primary" style="margin-top: 0.75rem;">Go to My Orders</a>
        </div>`;
      return;
    }

    if (typeof wpConfetti === "function") wpConfetti(90);
    mailEl.style.display = "block";
    mailEl.textContent = `📧 A confirmation will be sent to ${user.email}. (Real emails start in Phase 2.)`;
    if (matched.length > 1) {
      subEl.textContent = `Your cart had items from ${matched.length} shops, so we created ${matched.length} separate orders. Each maker ships directly to you.`;
    }

    listEl.innerHTML = matched.map((o) => {
      const shop = getShop(o.shopId) || { name: "Handmade Shop" };
      const items = (o.items || []).map((it) => {
        const v = formatVariationText(it.variation);
        return `<div class="order-item-row"><span><strong>${esc(it.title)}</strong> &times; ${Number(it.qty)}
          ${v ? `<br><small class="muted">${esc(v)}</small>` : ""}</span><strong>${formatPKR(it.price * it.qty)}</strong></div>`;
      }).join("");
      return `
        <article class="order-card">
          <div class="order-card-head">
            <div>
              <h2 class="order-id">Order #${esc(o.id)}</h2>
              <div class="order-meta">Shop: <strong>${esc(shop.name)}</strong> &middot; Delivering to ${esc(o.address.city)}</div>
            </div>
            <div class="order-badges">
              <span class="badge badge-stock">${esc(o.status)}</span>
              <span class="badge badge-made">COD (Pending)</span>
            </div>
          </div>
          <div class="order-items-list">${items}</div>
          ${o.giftMessage ? `<div class="order-gift-note"><strong>Gift Note:</strong> "${esc(o.giftMessage)}"</div>` : ""}
          <div class="order-card-foot">
            <div class="order-totals-mini">Subtotal: ${formatPKR(o.subtotal)} + Delivery: ${formatPKR(o.deliveryCharge)} &middot; Total: <strong>${formatPKR(o.total)}</strong></div>
            <a href="tracking.html?id=${encodeURIComponent(o.id)}" class="btn btn-matcha">Track Order</a>
          </div>
        </article>`;
    }).join("");
  });
})();
