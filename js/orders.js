/* orders.js - Buyer order history list (Member 3) */

requireLogin();

function formatOrderDate(isoString) {
  if (!isoString) return "";
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-PK", { day: "numeric", month: "short", year: "numeric" });
}

function getStatusBadgeClass(status) {
  if (status === "Delivered" || status === "Shipped") return "badge-stock";
  if (status === "Packed") return "badge-gift";
  return "badge-made";
}

function renderMyOrders() {
  const listEl = document.getElementById("ordersList");
  if (!listEl) return;

  const user = getCurrentUser();
  if (!user) return;

  const myOrders = getOrders().filter(o => o.userId === user.id);

  if (myOrders.length === 0) {
    listEl.innerHTML = `
      <div class="empty-orders">
        <div style="font-size: 3rem; margin-bottom: 0.5rem;">📦</div>
        <h2>No orders yet</h2>
        <p class="muted">Once you place an order, you can track its status right here.</p>
        <a href="featured-products.html" class="btn btn-primary" style="margin-top: 0.75rem;">Explore Products</a>
      </div>`;
    return;
  }

  listEl.innerHTML = myOrders.map(order => {
    const shop = getLiveShop(order.shopId) || { id: order.shopId, name: "Handmade Shop" };
    const dateStr = formatOrderDate(order.createdAt);

    const itemsHtml = (order.items || []).map(it => {
      const varText = formatVariationText(it.variation);
      return `
        <div class="order-item-row">
          <span>
            ${escapeHtml(it.title)} &times; ${Number(it.qty)}
            ${varText ? `<small class="muted"> (${varText})</small>` : ""}
          </span>
          <strong>${formatPKR(it.price * it.qty)}</strong>
        </div>`;
    }).join("");

    return `
      <article class="order-card">
        <div class="order-card-head">
          <div>
            <h2 class="order-id">Order #${escapeHtml(order.id)}</h2>
            <div class="order-meta">
              From <a href="shop.html?id=${encodeURIComponent(shop.id)}"><strong>${escapeHtml(shop.name)}</strong></a>
              ${dateStr ? ` &middot; Placed on ${escapeHtml(dateStr)}` : ""}
            </div>
          </div>
          <div class="order-badges">
            <span class="badge ${getStatusBadgeClass(order.status)}">${escapeHtml(order.status)}</span>
            <span class="badge ${order.paymentStatus === "paid" ? "badge-stock" : "badge-made"}">
              ${escapeHtml((order.paymentMethod || "cod").toUpperCase())} &middot; ${escapeHtml(order.paymentStatus || "pending")}
            </span>
          </div>
        </div>

        <div class="order-items-list">${itemsHtml}</div>

        ${order.giftMessage
          ? `<div class="order-gift-note"><strong>Gift Note:</strong> "${escapeHtml(order.giftMessage)}"</div>`
          : ""}

        <div class="order-card-foot">
          <div class="order-totals-mini">
            Delivering to <strong>${escapeHtml(order.address ? order.address.city : "")}</strong> &middot;
            Total: <strong>${formatPKR(order.total)}</strong>
          </div>
          <a href="tracking.html?id=${encodeURIComponent(order.id)}" class="btn btn-primary">Track Order</a>
        </div>
      </article>`;
  }).join("");
}

document.addEventListener("DOMContentLoaded", renderMyOrders);