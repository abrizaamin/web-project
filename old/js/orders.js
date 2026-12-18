/* orders.js - Buyer order history (Member 3)
   FIX: pehle escapeHtml() defined nahi tha -> page crash. Ab core.js se aata hai.
   NEW: status tabs, search, cancel (sirf "Placed" par), buy again, review link. */
(function () {
  const user = requireLogin();
  if (!user) return;
  const listEl = document.getElementById("ordersList");
  const tabsEl = document.getElementById("orderTabs");
  const searchEl = document.getElementById("orderSearch");
  let tab = "all";

  const TABS = [
    ["all", "All"],
    ["active", "Active"],
    ["Delivered", "Delivered"],
    ["Cancelled", "Cancelled"]
  ];

  function fmtDate(iso) {
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-PK", { day: "numeric", month: "short", year: "numeric" });
  }
  function badgeClass(s) {
    if (s === "Delivered" || s === "Shipped") return "badge-stock";
    if (s === "Cancelled") return "badge-cancel";
    if (s === "Packed") return "badge-gift";
    return "badge-made";
  }

  function myOrders() {
    return getOrders().filter((o) => o.userId === user.id).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  }

  function renderTabs() {
    const all = myOrders();
    const count = (k) => k === "all" ? all.length : k === "active" ? all.filter((o) => ["Placed", "Packed", "Shipped"].includes(o.status)).length : all.filter((o) => o.status === k).length;
    tabsEl.innerHTML = TABS.map(([k, label]) => `<button type="button" class="${tab === k ? "is-active" : ""}" data-tab="${k}" aria-pressed="${tab === k}">${label} (${count(k)})</button>`).join("");
  }

  function render() {
    renderTabs();
    const q = cleanText(searchEl.value, 40).toLowerCase();
    const orders = myOrders().filter((o) => {
      if (tab === "active" && !["Placed", "Packed", "Shipped"].includes(o.status)) return false;
      if (tab !== "all" && tab !== "active" && o.status !== tab) return false;
      if (q && !String(o.id).toLowerCase().includes(q) && !(o.items || []).some((i) => String(i.title).toLowerCase().includes(q))) return false;
      return true;
    });

    if (!orders.length) {
      listEl.innerHTML = `
        <div class="empty-orders">
          <div style="font-size: 3rem; margin-bottom: 0.5rem;">📦</div>
          <h2>${myOrders().length ? "No orders match" : "No orders yet"}</h2>
          <p class="muted">${myOrders().length ? "Try another tab or search." : "Once you place an order, you can track it right here."}</p>
          <a href="featured-products.html" class="btn btn-primary" style="margin-top: 0.75rem;">Explore Products</a>
        </div>`;
      return;
    }

    listEl.innerHTML = orders.map((o) => {
      const shop = getShop(o.shopId) || { id: o.shopId, name: "Handmade Shop" };
      const delivered = o.status === "Delivered";
      const items = (o.items || []).map((it) => {
        const v = formatVariationText(it.variation);
        const live = getProduct(it.productId);
        return `
          <div class="order-item-row">
            <span>${live ? `<a href="product.html?id=${encodeURIComponent(it.productId)}">${esc(it.title)}</a>` : esc(it.title)} &times; ${Number(it.qty)}
              ${v ? `<small class="muted"> (${esc(v)})</small>` : ""}
              ${delivered && live ? ` · <a href="product.html?id=${encodeURIComponent(it.productId)}#reviews" style="font-weight:800;">★ Write a review</a>` : ""}</span>
            <strong>${formatPKR(it.price * it.qty)}</strong>
          </div>`;
      }).join("");
      return `
        <article class="order-card">
          <div class="order-card-head">
            <div>
              <h2 class="order-id">Order #${esc(o.id)}</h2>
              <div class="order-meta">From <a href="shop.html?id=${encodeURIComponent(shop.id)}"><strong>${esc(shop.name)}</strong></a>
                ${fmtDate(o.createdAt) ? ` &middot; Placed on ${esc(fmtDate(o.createdAt))}` : ""}</div>
            </div>
            <div class="order-badges">
              <span class="badge ${badgeClass(o.status)}">${esc(o.status)}</span>
              <span class="badge ${o.paymentStatus === "paid" ? "badge-stock" : "badge-made"}">${esc(String(o.paymentMethod || "cod").toUpperCase())} &middot; ${esc(o.paymentStatus || "pending")}</span>
            </div>
          </div>
          <div class="order-items-list">${items}</div>
          ${o.giftMessage ? `<div class="order-gift-note"><strong>Gift Note:</strong> "${esc(o.giftMessage)}"</div>` : ""}
          <div class="order-card-foot">
            <div class="order-totals-mini">Delivering to <strong>${esc(o.address ? o.address.city : "")}</strong> &middot; Total: <strong>${formatPKR(o.total)}</strong></div>
            <div class="order-actions">
              ${o.status === "Placed" ? `<button type="button" class="btn btn-outline" data-cancel="${esc(o.id)}">Cancel order</button>` : ""}
              ${o.status === "Delivered" || o.status === "Cancelled" ? `<button type="button" class="btn btn-outline" data-again="${esc(o.id)}">Buy again</button>` : ""}
              <a href="tracking.html?id=${encodeURIComponent(o.id)}" class="btn btn-primary">Track Order</a>
            </div>
          </div>
        </article>`;
    }).join("");
  }

  listEl.addEventListener("click", (e) => {
    const c = e.target.closest("[data-cancel]");
    const a = e.target.closest("[data-again]");
    if (c) {
      const all = getOrders();
      const o = all.find((x) => x.id === c.getAttribute("data-cancel") && x.userId === user.id);
      if (!o || o.status !== "Placed") { showToast("This order can no longer be cancelled.", "error"); render(); return; }
      if (!confirm("Cancel this order? This cannot be undone.")) return;
      o.status = "Cancelled";
      o.history = [...(o.history || []), { status: "Cancelled", at: new Date().toISOString(), by: "buyer" }];
      saveOrders(all);
      restockOrderItems(o);
      showToast("Your order was cancelled.");
      render();
    }
    if (a) {
      const o = getOrders().find((x) => x.id === a.getAttribute("data-again") && x.userId === user.id);
      if (!o) return;
      let ok = 0; const fails = [];
      (o.items || []).forEach((it) => {
        const r = addToCart(it.productId, it.qty, it.variation, {});
        if (r.ok) ok++; else fails.push(`${it.title}: ${r.msg}`);
      });
      renderNavbar();
      if (ok) showToast(`${ok} item(s) added to your cart.`);
      if (fails.length) showToast(fails[0], "error");
      if (ok && !fails.length) setTimeout(() => { window.location.href = "cart.html"; }, 700);
    }
  });

  tabsEl.addEventListener("click", (e) => {
    const b = e.target.closest("[data-tab]");
    if (!b) return;
    tab = b.getAttribute("data-tab");
    render();
  });
  searchEl.addEventListener("input", render);
  document.addEventListener("DOMContentLoaded", render);
})();
