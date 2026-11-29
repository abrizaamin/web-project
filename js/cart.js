/* cart.js - Cart page logic + shared order/delivery helpers (Member 3) */

/* ---------- Shared Storage Helpers (safe if Member 1 adds them later) ---------- */
if (typeof ORDER_STATUSES === "undefined") {
  var ORDER_STATUSES = ["Placed", "Packed", "Shipped", "Delivered"];
}

function getProducts() {
  const stored = localStorage.getItem("products");
  return stored ? JSON.parse(stored) : PRODUCTS;
}

function saveProducts(arr) {
  localStorage.setItem("products", JSON.stringify(arr));
}

function getLiveProduct(id) {
  return getProducts().find(p => p.id === id);
}

function getShops() {
  const stored = localStorage.getItem("shops");
  return stored ? JSON.parse(stored) : SHOPS;
}

function getLiveShop(id) {
  return getShops().find(s => s.id === id);
}

function getCart() {
  return JSON.parse(localStorage.getItem("cart")) || [];
}

function saveCart(arr) {
  localStorage.setItem("cart", JSON.stringify(arr));
}

function getOrders() {
  const stored = localStorage.getItem("orders");
  return stored ? JSON.parse(stored) : (typeof ORDERS !== "undefined" ? ORDERS : []);
}

function saveOrders(arr) {
  localStorage.setItem("orders", JSON.stringify(arr));
}

function getCurrentUser() {
  return JSON.parse(localStorage.getItem("currentUser")) || null;
}

function requireLogin() {
  if (!getCurrentUser()) {
    window.location.href = "login.html";
  }
}

/* ---------- Delivery Rules (Section 8 of Team Guide) ---------- */
function getDeliveryCharge(shopId, city) {
  const shop = getLiveShop(shopId);
  if (!shop || !shop.deliveryCities) return null;
  const charge = shop.deliveryCities[city];
  return charge === undefined ? null : charge;
}

function canDeliver(product, city) {
  if (!product || !city) return false;
  if (product.isBakingItem && city !== "Lahore") return false;
  return getDeliveryCharge(product.shopId, city) !== null;
}

/* ---------- Cart Page UI ---------- */
let selectedPreviewCity = "Lahore";

function formatVariationText(variation) {
  if (!variation || typeof variation !== "object") return "";
  return Object.entries(variation)
    .filter(([, val]) => val !== "" && val !== null && val !== undefined)
    .map(([key, val]) => `${key.charAt(0).toUpperCase() + key.slice(1)}: ${val}`)
    .join(" • ");
}

function showCartNotice(msg, type = "info") {
  const alertEl = document.getElementById("cartAlert");
  if (!alertEl) return;
  if (!msg) {
    alertEl.style.display = "none";
    return;
  }
  alertEl.className = `alert alert-${type}`;
  alertEl.textContent = msg;
  alertEl.style.display = "block";
}

function updateCartQty(index, delta) {
  const cart = getCart();
  const item = cart[index];
  if (!item) return;

  const product = getLiveProduct(item.productId);
  const maxStock = product ? product.stock : 99;
  const nextQty = item.qty + delta;

  if (nextQty <= 0) {
    removeCartItem(index);
    return;
  }

  if (nextQty > maxStock) {
    showCartNotice(`Only ${maxStock} left in stock for ${product ? product.title : "this item"}.`, "error");
    return;
  }

  showCartNotice("");
  item.qty = nextQty;
  saveCart(cart);
  renderNavbar();
  renderCartPage();
}

function removeCartItem(index) {
  const cart = getCart();
  cart.splice(index, 1);
  saveCart(cart);
  showCartNotice("");
  renderNavbar();
  renderCartPage();
}

function renderCartPage() {
  const container = document.getElementById("cartContainer");
  if (!container) return; // Prevents running when cart.js is loaded on checkout/orders pages

  const rawCart = getCart();
  // Filter out any broken product references
  const validCart = rawCart
    .map((item, idx) => ({ item, idx, product: getLiveProduct(item.productId) }))
    .filter(entry => entry.product);

  if (validCart.length === 0) {
    container.classList.add("is-empty");
    container.innerHTML = `
      <div class="empty-cart">
        <div class="empty-cart-icon">🧺</div>
        <h2>Your cart is empty</h2>
        <p class="muted">Looks like you haven't added any handmade treasures to your potli yet.</p>
        <a href="featured-products.html" class="btn btn-primary" style="margin-top: 0.75rem;">Browse Handmade Goods</a>
      </div>`;
    return;
  }

  container.classList.remove("is-empty");

  // Group items by shopId
  const groupsByShop = {};
  validCart.forEach(entry => {
    const sId = entry.item.shopId || entry.product.shopId;
    if (!groupsByShop[sId]) groupsByShop[sId] = [];
    groupsByShop[sId].push(entry);
  });

  let overallSubtotal = 0;
  let overallDelivery = 0;
  let hasUndeliverableItem = false;

  const shopsHtml = Object.entries(groupsByShop).map(([shopId, entries]) => {
    const shop = getLiveShop(shopId) || { name: "Handmade Shop", city: "Lahore", deliveryCities: {} };
    const availableCities = Object.keys(shop.deliveryCities || {});
    const deliveryCharge = getDeliveryCharge(shopId, selectedPreviewCity);

    let shopSubtotal = 0;
    let shopUndeliverable = false;

    const itemsHtml = entries.map(({ item, idx, product }) => {
      const lineTotal = product.price * item.qty;
      shopSubtotal += lineTotal;

      const deliverable = canDeliver(product, selectedPreviewCity);
      if (!deliverable) {
        shopUndeliverable = true;
        hasUndeliverableItem = true;
      }

      const varText = formatVariationText(item.variation);
      const emoji = CATEGORY_EMOJI[product.category] || "🎁";
      const imgSrc = product.images && product.images[0] ? `../${product.images[0]}` : "";

      return `
        <div class="cart-item">
          <a href="product.html?id=${product.id}" class="cart-thumb" aria-label="${product.title}">
            ${imgSrc
              ? `<img src="${imgSrc}" alt="${product.title}" onerror="this.style.display='none'; this.parentElement.textContent='${emoji}';">`
              : emoji}
          </a>
          <div class="cart-item-info">
            <a href="product.html?id=${product.id}" class="cart-item-title">${product.title}</a>
            <div class="cart-item-meta">
              ${varText ? `<span class="cart-var-tag">${varText}</span>` : ""}
              ${product.isBakingItem ? `<span class="badge badge-gift">🎂 Lahore Delivery Only</span>` : ""}
              ${!deliverable ? `<span class="badge badge-low">Cannot deliver to ${selectedPreviewCity}</span>` : ""}
            </div>
            <div class="cart-item-price">${formatPKR(product.price)} each &middot; Line total: ${formatPKR(lineTotal)}</div>
          </div>
          <div class="cart-item-actions">
            <div class="qty-control">
              <button type="button" class="qty-btn" aria-label="Decrease quantity" onclick="updateCartQty(${idx}, -1)">&minus;</button>
              <span class="qty-val">${item.qty}</span>
              <button type="button" class="qty-btn" aria-label="Increase quantity" onclick="updateCartQty(${idx}, 1)" ${item.qty >= product.stock ? "disabled" : ""}>+</button>
            </div>
            <button type="button" class="remove-btn" onclick="removeCartItem(${idx})">Remove</button>
          </div>
        </div>`;
    }).join("");

    overallSubtotal += shopSubtotal;
    if (deliveryCharge !== null && !shopUndeliverable) {
      overallDelivery += deliveryCharge;
    }

    const deliveryDisplay = (deliveryCharge === null || shopUndeliverable)
      ? `<span class="field-error">Unavailable for ${selectedPreviewCity}</span>`
      : `<strong>${formatPKR(deliveryCharge)}</strong>`;

    return `
      <section class="shop-group">
        <div class="shop-group-header">
          <div>
            <h2><a href="shop.html?id=${shop.id}">${shop.name}</a></h2>
            <span class="shop-delivery-note">Ships to: ${availableCities.join(", ") || "Lahore"}</span>
          </div>
          <span class="badge badge-made">Shop Subtotal: ${formatPKR(shopSubtotal)}</span>
        </div>
        ${itemsHtml}
        <div class="shop-group-footer">
          <span>Delivery to <strong>${selectedPreviewCity}</strong>: ${deliveryDisplay}</span>
          <span>Shop Total: <strong>${formatPKR(shopSubtotal + (deliveryCharge && !shopUndeliverable ? deliveryCharge : 0))}</strong></span>
        </div>
      </section>`;
  }).join("");

  const cityOptions = CITIES.map(c =>
    `<option value="${c}" ${c === selectedPreviewCity ? "selected" : ""}>${c}</option>`
  ).join("");

  const grandTotal = overallSubtotal + overallDelivery;

  container.innerHTML = `
    <div class="cart-shops">${shopsHtml}</div>
    <aside class="cart-summary">
      <h3>Order Summary</h3>
      <div class="city-preview-box">
        <div class="field" style="margin-bottom: 0;">
          <label for="previewCitySelect">Estimate delivery for city</label>
          <select id="previewCitySelect" class="select">${cityOptions}</select>
        </div>
      </div>

      <div class="summary-row">
        <span>Items Subtotal</span>
        <span>${formatPKR(overallSubtotal)}</span>
      </div>
      <div class="summary-row">
        <span>Delivery (${Object.keys(groupsByShop).length} shop${Object.keys(groupsByShop).length > 1 ? "s" : ""})</span>
        <span>${formatPKR(overallDelivery)}</span>
      </div>
      <div class="summary-row total">
        <span>Estimated Total</span>
        <span>${formatPKR(grandTotal)}</span>
      </div>

      ${hasUndeliverableItem
        ? `<p class="field-error summary-warning">One or more items cannot be delivered to ${selectedPreviewCity}. Change your city or remove those items before checkout.</p>`
        : ""}

      <a href="checkout.html" class="btn btn-primary">Proceed to Checkout</a>
    </aside>`;

  document.getElementById("previewCitySelect").addEventListener("change", (e) => {
    selectedPreviewCity = e.target.value;
    renderCartPage();
  });
}

document.addEventListener("DOMContentLoaded", () => {
  // Default city preview to user's saved address city if logged in
  const user = getCurrentUser();
  if (user && Array.isArray(user.addresses) && user.addresses.length > 0 && user.addresses[0].city) {
    selectedPreviewCity = user.addresses[0].city;
  }
  renderCartPage();
});