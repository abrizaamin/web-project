/* cart.js - Cart page (Member 3)
   FIX: pehle yahan getProducts/getShops/getCart dobara define the jo baaki files ke functions overwrite kar dete the.
   Ab sab helpers core.js se aate hain. Inline onclick hata kar event delegation use hoti hai. */
(function () {
  const container = document.getElementById("cartContainer");
  if (!container) return;

  const user = getCurrentUser();
  let previewCity = user && user.addresses && user.addresses[0] && CITIES.includes(user.addresses[0].city) ? user.addresses[0].city : "Lahore";

  function notice(msg, type) {
    const el = document.getElementById("cartAlert");
    if (!msg) { el.style.display = "none"; return; }
    el.className = `alert alert-${type || "info"}`;
    el.textContent = msg;
    el.style.display = "block";
  }

  function changeQty(index, delta) {
    const cart = getCart();
    const item = cart[index];
    if (!item) return;
    const product = getProduct(item.productId);
    const next = Number(item.qty) + delta;
    if (next <= 0) { cart.splice(index, 1); saveCart(cart); notice(""); refresh(); return; }
    const otherQty = cart.filter((c, i) => i !== index && c.productId === item.productId).reduce((s, c) => s + Number(c.qty), 0);
    const stock = product ? Number(product.stock) : 0;
    if (next + otherQty > stock) { notice(`Only ${stock} in stock for "${product ? product.title : "this item"}".`, "error"); return; }
    item.qty = next;
    saveCart(cart);
    notice("");
    refresh();
  }

  function refresh() { renderNavbar(); render(); }

  container.addEventListener("click", (e) => {
    const b = e.target.closest("[data-act]");
    if (!b) return;
    const idx = Number(b.getAttribute("data-idx"));
    const act = b.getAttribute("data-act");
    if (act === "inc") changeQty(idx, 1);
    if (act === "dec") changeQty(idx, -1);
    if (act === "remove") {
      const cart = getCart();
      cart.splice(idx, 1);
      saveCart(cart);
      showToast("Item removed from cart.");
      refresh();
    }
    if (act === "save") {
      const cart = getCart();
      const it = cart[idx];
      if (!it) return;
      const res = toggleWishlist(it.productId);
      if (res.needLogin) { showToast("Log in to use your wishlist.", "error"); return; }
      if (res.ok && !res.added) toggleWishlist(it.productId); // already saved -> keep saved
      cart.splice(idx, 1);
      saveCart(cart);
      showToast("Moved to your wishlist ♥");
      refresh();
    }
  });

  function render() {
    // tootay hue / hide kiye gaye products cart se hatao
    const raw = getCart();
    const valid = raw.filter((i) => isProductVisible(getProduct(i.productId)));
    if (valid.length !== raw.length) {
      saveCart(valid);
      notice("Some items were removed because they are no longer available.", "error");
      renderNavbar();
    }
    const cart = valid;

    if (!cart.length) {
      container.classList.add("is-empty");
      container.innerHTML = `
        <div class="empty-cart">
          <div class="empty-cart-icon">🧺</div>
          <h2>Your cart is empty</h2>
          <p class="muted">Looks like you haven't added any handmade treasures to your potli yet.</p>
          <a href="featured-products.html" class="btn btn-primary" style="margin-top: 0.75rem;">Browse Handmade Goods</a>
          <a href="wishlist.html" class="btn btn-outline" style="margin-top: 0.75rem;">View wishlist</a>
        </div>`;
      return;
    }
    container.classList.remove("is-empty");

    const groups = {};
    cart.forEach((item, idx) => {
      const product = getProduct(item.productId);
      (groups[product.shopId] = groups[product.shopId] || []).push({ item, idx, product });
    });

    let subtotalAll = 0, deliveryAll = 0, blocked = false, stockProblem = false;

    const shopsHtml = Object.entries(groups).map(([shopId, entries]) => {
      const shop = getShop(shopId) || { id: shopId, name: "Handmade Shop", deliveryCities: {} };
      const fee = getDeliveryCharge(shopId, previewCity);
      let shopSub = 0, shopBlocked = false;

      const itemsHtml = entries.map(({ item, idx, product }) => {
        const line = product.price * item.qty;
        shopSub += line;
        const ok = canDeliver(product, previewCity);
        if (!ok) { shopBlocked = true; blocked = true; }
        const totalForProduct = cart.filter((c) => c.productId === product.id).reduce((s, c) => s + Number(c.qty), 0);
        const overStock = totalForProduct > Number(product.stock);
        if (overStock) stockProblem = true;
        const emoji = categoryEmoji(product.category);
        const src = imgSrc((product.images || [])[0]);
        const varText = formatVariationText(item.variation);
        const notes = item.notes || {};
        return `
          <div class="cart-item">
            <a href="product.html?id=${encodeURIComponent(product.id)}" class="cart-thumb" aria-label="${esc(product.title)}">
              ${src ? `<img src="${esc(src)}" alt="" data-fallback="${esc(emoji)}">` : emoji}
            </a>
            <div class="cart-item-info">
              <a href="product.html?id=${encodeURIComponent(product.id)}" class="cart-item-title">${esc(product.title)}</a>
              <div class="cart-item-meta">
                ${varText ? `<span class="cart-var-tag">${esc(varText)}</span>` : ""}
                ${product.isBakingItem ? `<span class="badge badge-gift">🎂 Lahore Delivery Only</span>` : ""}
                ${!ok ? `<span class="badge badge-low">Cannot deliver to ${esc(previewCity)}</span>` : ""}
                ${overStock ? `<span class="badge badge-low">Only ${Number(product.stock)} in stock</span>` : ""}
              </div>
              ${notes.custom ? `<div class="muted" style="font-size:.85rem;">Custom: ${esc(notes.custom)}</div>` : ""}
              ${notes.gift ? `<div class="muted" style="font-size:.85rem;">Card note: ${esc(notes.gift)}</div>` : ""}
              <div class="cart-item-price">${formatPKR(product.price)} each &middot; Line total: ${formatPKR(line)}</div>
            </div>
            <div class="cart-item-actions">
              <div class="qty-control">
                <button type="button" class="qty-btn" data-act="dec" data-idx="${idx}" aria-label="Decrease quantity">&minus;</button>
                <span class="qty-val" aria-live="polite">${Number(item.qty)}</span>
                <button type="button" class="qty-btn" data-act="inc" data-idx="${idx}" aria-label="Increase quantity" ${totalForProduct >= Number(product.stock) ? "disabled" : ""}>+</button>
              </div>
              <button type="button" class="remove-btn" data-act="remove" data-idx="${idx}">Remove</button>
              ${!user || user.role === "buyer" ? `<button type="button" class="remove-btn" data-act="save" data-idx="${idx}">Save for later</button>` : ""}
            </div>
          </div>`;
      }).join("");

      subtotalAll += shopSub;
      if (fee !== null && !shopBlocked) deliveryAll += fee;
      const feeHtml = fee === null || shopBlocked ? `<span class="field-error">Unavailable for ${esc(previewCity)}</span>` : `<strong>${formatPKR(fee)}</strong>`;
      return `
        <section class="shop-group">
          <div class="shop-group-header">
            <div>
              <h2><a href="shop.html?id=${encodeURIComponent(shop.id)}">${esc(shop.name)}</a></h2>
              <span class="shop-delivery-note">Ships to: ${esc(Object.keys(shop.deliveryCities || {}).join(", ") || "-")}</span>
            </div>
            <span class="badge badge-made">Shop Subtotal: ${formatPKR(shopSub)}</span>
          </div>
          ${itemsHtml}
          <div class="shop-group-footer">
            <span>Delivery to <strong>${esc(previewCity)}</strong>: ${feeHtml}</span>
            <span>Shop Total: <strong>${formatPKR(shopSub + (fee !== null && !shopBlocked ? fee : 0))}</strong></span>
          </div>
        </section>`;
    }).join("");

    const shopCount = Object.keys(groups).length;
    const sellerBlocked = user && user.role !== "buyer";
    container.innerHTML = `
      <div class="cart-shops">${shopsHtml}</div>
      <aside class="cart-summary">
        <h3>Order Summary</h3>
        <div class="city-preview-box">
          <div class="field" style="margin-bottom: 0;">
            <label for="previewCitySelect">Estimate delivery for city</label>
            <select id="previewCitySelect" class="select">${CITIES.map((c) => `<option value="${esc(c)}" ${c === previewCity ? "selected" : ""}>${esc(c)}</option>`).join("")}</select>
          </div>
        </div>
        <div class="summary-row"><span>Items Subtotal</span><span>${formatPKR(subtotalAll)}</span></div>
        <div class="summary-row"><span>Delivery (${shopCount} shop${shopCount > 1 ? "s" : ""})</span><span>${formatPKR(deliveryAll)}</span></div>
        <div class="summary-row total"><span>Estimated Total</span><span>${formatPKR(subtotalAll + deliveryAll)}</span></div>
        ${blocked ? `<p class="field-error summary-warning">One or more items cannot be delivered to ${esc(previewCity)}. Change your city or remove those items before checkout.</p>` : ""}
        ${stockProblem ? `<p class="field-error summary-warning">Some quantities are more than the available stock. Please reduce them.</p>` : ""}
        ${sellerBlocked ? `<p class="field-error summary-warning">Seller accounts cannot place orders. Log in with a buyer account.</p>` : ""}
        ${blocked || stockProblem || sellerBlocked
          ? `<button type="button" class="btn btn-primary" disabled>Proceed to Checkout</button>`
          : `<a href="checkout.html" class="btn btn-primary">Proceed to Checkout</a>`}
      </aside>`;

    document.getElementById("previewCitySelect").addEventListener("change", (e) => {
      if (CITIES.includes(e.target.value)) previewCity = e.target.value;
      render();
    });
  }

  document.addEventListener("DOMContentLoaded", render);
})();
