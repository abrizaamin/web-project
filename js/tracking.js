/* tracking.js - Single-order status tracker & parcel details (Member 3) */

requireLogin();

const STEP_ICONS = {
  Placed: "📝",
  Packed: "📦",
  Shipped: "🚚",
  Delivered: "🏡"
};

function formatTrackingDate(isoString) {
  if (!isoString) return "";
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-PK", { day: "numeric", month: "short", year: "numeric" });
}

function renderTrackingPage() {
  const container = document.getElementById("trackingContainer");
  if (!container) return;

  const user = getCurrentUser();
  if (!user) return;

  const params = new URLSearchParams(window.location.search);
  const orderId = (params.get("id") || "").trim();

  const myOrders = getOrders().filter(o => o.userId === user.id);
  const order = orderId
    ? myOrders.find(o => o.id === orderId)
    : myOrders[0];

  if (!order) {
    container.innerHTML = `
      <div class="empty-orders">
        <div style="font-size: 3rem; margin-bottom: 0.5rem;">🔍</div>
        <h2>Order not found</h2>
        <p class="muted">We couldn't find that order in your account.</p>
        <a href="orders.html" class="btn btn-primary" style="margin-top: 0.75rem;">View My Orders</a>
      </div>`;
    return;
  }

  const shop = getLiveShop(order.shopId) || { id: order.shopId, name: "Handmade Shop" };
  const dateStr = formatTrackingDate(order.createdAt);
  const statuses = Array.isArray(ORDER_STATUSES)
    ? ORDER_STATUSES
    : ["Placed", "Packed", "Shipped", "Delivered"];

  const currentIdx = Math.max(0, statuses.indexOf(order.status));

  const cancelled = order.status === "Cancelled";
  const stepperHtml = cancelled ? `<div class="alert alert-error">This order was cancelled. Any stock was returned to the shop.</div>` : statuses.map((step, idx) => {
    let cls = "step-item";
    if (order.status === "Delivered" && idx === currentIdx) cls += " done";
    else if (idx < currentIdx) cls += " done";
    else if (idx === currentIdx) cls += " current";

    return `
      <div class="${cls}">
        <span class="step-icon">${STEP_ICONS[step] || "✨"}</span>
        <div>${escapeHtml(step)}</div>
      </div>`;
  }).join("");

  const trackingInfo = order.tracking || {};
  const courierText = trackingInfo.courier ? escapeHtml(trackingInfo.courier) : "Assigned once packed";
  const trackingNoText = trackingInfo.trackingNo ? escapeHtml(trackingInfo.trackingNo) : "Pending dispatch";
  const trackingNoteText = trackingInfo.note ? escapeHtml(trackingInfo.note) : "Your maker is preparing your handmade order.";

  const itemsHtml = (order.items || []).map(it => {
    const varText = formatVariationText(it.variation);
    return `
      <div class="order-item-row">
        <span>
          <strong>${escapeHtml(it.title)}</strong> &times; ${Number(it.qty)}
          ${varText ? `<br><small class="muted">${varText}</small>` : ""}
        </span>
        <strong>${formatPKR(it.price * it.qty)}</strong>
      </div>`;
  }).join("");

  container.innerHTML = `
    <article class="tracking-card">
      <div class="order-card-head">
        <div>
          <h2 class="order-id">Order #${escapeHtml(order.id)}</h2>
          <div class="order-meta">
            Shop: <a href="shop.html?id=${encodeURIComponent(shop.id)}"><strong>${escapeHtml(shop.name)}</strong></a>
            ${dateStr ? ` &middot; Placed on ${escapeHtml(dateStr)}` : ""}
          </div>
        </div>
        <div class="order-badges">
          <span class="badge ${cancelled ? "badge-cancel" : "badge-stock"}">${escapeHtml(order.status)}</span>
          <span class="badge ${order.paymentStatus === "paid" ? "badge-stock" : "badge-made"}">
            ${escapeHtml((order.paymentMethod || "cod").toUpperCase())} (${escapeHtml(order.paymentStatus || "pending")})
          </span>
        </div>
      </div>

      <div class="tracker-wrap">
        <div class="stepper">${stepperHtml}</div>
      </div>

      <div class="tracking-details-grid">
        <div class="detail-box">
          <h4>Courier &amp; Parcel Info</h4>
          <p><strong>Courier:</strong> ${courierText}</p>
          <p><strong>Tracking #:</strong> ${trackingNoText}</p>
          <p class="muted">${trackingNoteText}</p>
        </div>

        <div class="detail-box">
          <h4>Delivery Address</h4>
          <p><strong>${escapeHtml(order.address ? order.address.label : "Address")}</strong></p>
          <p>${escapeHtml(order.address ? order.address.street : "")}, ${escapeHtml(order.address ? order.address.city : "")}</p>
          <p class="muted">Phone: ${escapeHtml(order.address ? order.address.phone : "")}</p>
        </div>
      </div>

      ${Array.isArray(order.history) && order.history.length ? `
      <div style="margin-top: 1.5rem;">
        <h3 style="margin-bottom: 0.6rem;">Order Timeline</h3>
        <ul class="order-items-list">${order.history.map(h => `<li class="order-item-row"><span>${escapeHtml(h.status)}</span><span class="muted">${escapeHtml(new Date(h.at).toLocaleString("en-PK"))}</span></li>`).join("")}</ul>
      </div>` : ""}

      <div style="margin-top: 1.5rem;">
        <h3 style="margin-bottom: 0.6rem;">Items in This Parcel</h3>
        <div class="order-items-list">${itemsHtml}</div>
      </div>

      ${order.giftMessage
        ? `<div class="order-gift-note"><strong>Gift Note:</strong> "${escapeHtml(order.giftMessage)}"</div>`
        : ""}

      <div class="order-card-foot">
        <div class="order-totals-mini">
          Subtotal: ${formatPKR(order.subtotal)} + Delivery: ${formatPKR(order.deliveryCharge)} &middot;
          Total: <strong>${formatPKR(order.total)}</strong>
        </div>
        <a href="orders.html" class="btn btn-outline">All My Orders</a>
      </div>
    </article>`;
}

document.addEventListener("DOMContentLoaded", renderTrackingPage);