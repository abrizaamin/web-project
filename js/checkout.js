/* checkout.js - Saved-address dropdown, expandable new address, COD checkout & confirmation email dispatch (Member 3) */

let activeDeliveryAddress = null;

function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function getCheckoutUser() {
  return readJSON("currentUser", null);
}

function getCheckoutCart() {
  const c = readJSON("cart", []);
  return Array.isArray(c) ? c : [];
}

function findProduct(id) {
  const stored = readJSON("products", null);
  const list = Array.isArray(stored) ? stored : (typeof PRODUCTS !== "undefined" ? PRODUCTS : []);
  return list.find(p => p.id === id);
}

function findShop(id) {
  const stored = readJSON("shops", null);
  const list = Array.isArray(stored) ? stored : (typeof SHOPS !== "undefined" ? SHOPS : []);
  return list.find(s => s.id === id);
}

function getShippingFee(shopId, city) {
  const shop = findShop(shopId);
  if (!shop || !shop.deliveryCities) return null;
  const fee = shop.deliveryCities[city];
  return fee === undefined ? null : fee;
}

function isDeliverable(product, city) {
  if (!product || !city) return false;
  if (product.isBakingItem && city !== "Lahore") return false;
  return getShippingFee(product.shopId, city) !== null;
}

function showCheckoutAlert(msg) {
  const el = document.getElementById("checkoutAlert");
  if (!el) return;
  if (!msg) {
    el.style.display = "none";
    return;
  }
  el.textContent = msg;
  el.style.display = "block";
  el.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function setLookupStatus(msg, type = "") {
  const statusEl = document.getElementById("savedLookupStatus");
  if (!statusEl) return;
  statusEl.textContent = msg;
  statusEl.className = `lookup-status ${type || "muted"}`;
}

function getSavedAddresses() {
  const user = getCheckoutUser();
  if (!user) return [];
  if (Array.isArray(user.addresses) && user.addresses.length > 0) {
    return user.addresses;
  }
  const allUsers = readJSON("users", []);
  const fullUser = Array.isArray(allUsers) ? allUsers.find(u => u.id === user.id || u.email === user.email) : null;
  return (fullUser && Array.isArray(fullUser.addresses)) ? fullUser.addresses : [];
}

function populateSavedAddressDropdown() {
  const selectEl = document.getElementById("savedAddressSelect");
  if (!selectEl) return;

  const saved = getSavedAddresses();
  if (saved.length === 0) {
    selectEl.innerHTML = `<option value="">No saved addresses yet — click "+ Add a new address" below</option>`;
    return;
  }

  selectEl.innerHTML =
    `<option value="">-- Select a saved address (${saved.length} saved) --</option>` +
    saved.map((addr, idx) =>
      `<option value="${idx}">${esc(addr.label || "Saved")} — ${esc(addr.street)}, ${esc(addr.city)} (${esc(addr.phone)})</option>`
    ).join("");
}

function renderActiveDeliveryBlock() {
  const blockEl = document.getElementById("activeDeliveryBlock");
  if (!blockEl) return;

  if (!activeDeliveryAddress) {
    blockEl.style.display = "none";
    blockEl.innerHTML = "";
    return;
  }

  blockEl.style.display = "block";
  blockEl.innerHTML = `
    <div class="active-delivery-head">
      <strong>Delivering to: ${esc(activeDeliveryAddress.label || "Delivery Address")}</strong>
      <span class="badge badge-stock">${esc(activeDeliveryAddress.city)}</span>
    </div>
    <p>${esc(activeDeliveryAddress.street)}</p>
    <p class="muted">Phone: ${esc(activeDeliveryAddress.phone)}</p>
  `;
}

function closeNewAddressForm() {
  const newForm = document.getElementById("newAddressForm");
  const toggleBtn = document.getElementById("toggleNewAddrBtn");
  if (newForm) newForm.style.display = "none";
  if (toggleBtn) toggleBtn.textContent = "+ Add a new address";
}

function applySavedAddress(addr, indexToSelect) {
  if (!addr) return;
  activeDeliveryAddress = { ...addr };

  const selectEl = document.getElementById("savedAddressSelect");
  if (selectEl && indexToSelect !== undefined) {
    selectEl.value = String(indexToSelect);
  }

  closeNewAddressForm();
  showCheckoutAlert("");
  setLookupStatus(`Selected "${addr.label || "Saved"}" as your final delivery address.`, "success");
  renderActiveDeliveryBlock();
  renderCheckoutSummary();
}

function handleAddNewAddress() {
  showCheckoutAlert("");
  const label = document.getElementById("addrLabel").value.trim() || "Home";
  const phone = document.getElementById("addrPhone").value.trim();
  const street = document.getElementById("addrStreet").value.trim();
  const city = document.getElementById("addrCity").value;

  if (!street || !phone) {
    showCheckoutAlert("Please fill in both Street address and Phone number before adding.");
    return;
  }

  const newAddr = { label, street, city, phone };

  if (document.getElementById("saveAddrCheck").checked) {
    const user = getCheckoutUser();
    if (user) {
      const existing = getSavedAddresses();
      const filtered = existing.filter(
        a => String(a.label || "").trim().toLowerCase() !== label.toLowerCase()
      );
      const updatedAddresses = [...filtered, newAddr];
      user.addresses = updatedAddresses;
      localStorage.setItem("currentUser", JSON.stringify(user));

      const allUsers = readJSON("users", []);
      if (Array.isArray(allUsers)) {
        const uIdx = allUsers.findIndex(u => u.id === user.id || u.email === user.email);
        if (uIdx !== -1) {
          allUsers[uIdx].addresses = updatedAddresses;
          localStorage.setItem("users", JSON.stringify(allUsers));
        }
      }
    }
  }

  populateSavedAddressDropdown();
  const savedNow = getSavedAddresses();
  const newIdx = savedNow.findIndex(a => String(a.label || "").toLowerCase() === label.toLowerCase());
  applySavedAddress(newAddr, newIdx !== -1 ? newIdx : "");

  document.getElementById("addrLabel").value = "";
  document.getElementById("addrPhone").value = "";
  document.getElementById("addrStreet").value = "";
  closeNewAddressForm();
}

function renderCheckoutSummary() {
  const summaryEl = document.getElementById("checkoutSummary");
  const placeBtn = document.getElementById("placeOrderBtn");
  if (!summaryEl) return;

  const cart = getCheckoutCart();
  const validItems = cart
    .map(item => ({ item, product: findProduct(item.productId) }))
    .filter(entry => entry.product && Number(entry.item.qty) > 0);

  if (validItems.length === 0) {
    summaryEl.innerHTML = `
      <h3>Order Summary</h3>
      <p class="muted">Your cart is empty. <a href="featured-products.html">Browse products</a> first.</p>`;
    if (placeBtn) placeBtn.disabled = true;
    return;
  }

  const city = activeDeliveryAddress ? activeDeliveryAddress.city : null;
  const groups = {};
  validItems.forEach(entry => {
    const sId = entry.item.shopId || entry.product.shopId;
    if (!groups[sId]) groups[sId] = [];
    groups[sId].push(entry);
  });

  let subtotalAll = 0;
  let deliveryAll = 0;
  let hasDeliveryError = false;

  const shopBlocksHtml = Object.entries(groups).map(([shopId, entries]) => {
    const shop = findShop(shopId) || { name: "Handmade Shop" };
    const charge = city ? getShippingFee(shopId, city) : null;
    let shopSub = 0;
    let shopError = false;

    const linesHtml = entries.map(({ item, product }) => {
      const qty = Number(item.qty);
      const lineTotal = product.price * qty;
      shopSub += lineTotal;

      const ok = city ? isDeliverable(product, city) : true;
      if (city && !ok) {
        shopError = true;
        hasDeliveryError = true;
      }

      const varText = item.variation && typeof item.variation === "object"
        ? Object.entries(item.variation)
            .filter(([, v]) => v)
            .map(([k, v]) => `${esc(k)}: ${esc(v)}`)
            .join(", ")
        : "";

      return `
        <div class="summary-line">
          <span>
            ${esc(product.title)} &times; ${qty}
            ${varText ? `<br><small class="muted">${varText}</small>` : ""}
            ${city && !ok ? `<br><small class="field-error">Cannot deliver to ${esc(city)}${product.isBakingItem ? " (Lahore only)" : ""}</small>` : ""}
          </span>
          <strong>${formatPKR(lineTotal)}</strong>
        </div>`;
    }).join("");

    subtotalAll += shopSub;
    if (city && charge !== null && !shopError) {
      deliveryAll += charge;
    }

    let deliveryDisplay = `<span class="muted">Select address</span>`;
    if (city) {
      deliveryDisplay = (charge !== null && !shopError)
        ? formatPKR(charge)
        : `<span class="field-error">Unavailable</span>`;
    }

    return `
      <div class="summary-shop-block">
        <div class="summary-shop-title">
          <span>${esc(shop.name)}</span>
          <span class="badge badge-made">1 Parcel</span>
        </div>
        ${linesHtml}
        <div class="summary-line delivery">
          <span>Delivery${city ? ` (${esc(city)})` : ""}</span>
          <span>${deliveryDisplay}</span>
        </div>
      </div>`;
  }).join("");

  const shopCount = Object.keys(groups).length;
  summaryEl.innerHTML = `
    <h3>Order Summary</h3>
    <p class="muted" style="font-size: 0.85rem; margin-top: -0.3rem;">
      ${city ? `Delivering to <strong>${esc(city)}</strong>` : "Choose or add a delivery address to calculate shipping"}
    </p>
    ${shopBlocksHtml}
    <div class="summary-totals">
      <div class="summary-total-row">
        <span>Subtotal</span>
        <span>${formatPKR(subtotalAll)}</span>
      </div>
      <div class="summary-total-row">
        <span>Total Delivery (${shopCount} shop${shopCount > 1 ? "s" : ""})</span>
        <span>${city ? formatPKR(deliveryAll) : "—"}</span>
      </div>
      <div class="summary-total-row grand">
        <span>Total Payable (COD)</span>
        <span>${formatPKR(subtotalAll + deliveryAll)}</span>
      </div>
    </div>
    ${hasDeliveryError
      ? `<p class="field-error" style="margin-top: 0.75rem;">Some items cannot be delivered to ${esc(city)}. Choose another address or remove those items in your cart.</p>`
      : ""}`;

  if (placeBtn) placeBtn.disabled = Boolean(hasDeliveryError);
}

function sendOrderConfirmationEmail(user, ordersList) {
  const recipientEmail = (user && user.email) ? user.email : "customer@whimsypotli.pk";
  const recipientName = (user && user.name) ? user.name : "Valued Customer";
  const orderIds = ordersList.map(o => `#${o.id}`).join(", ");
  const grandTotal = ordersList.reduce((sum, o) => sum + Number(o.total || 0), 0);

  const emailRecord = {
    id: `mail-${Date.now()}`,
    to: recipientEmail,
    toName: recipientName,
    subject: `Order Confirmed (${orderIds}) - Whimsy Potli`,
    orderIds: ordersList.map(o => o.id),
    total: grandTotal,
    paymentMethod: "COD",
    sentAt: new Date().toISOString()
  };

  const existingLogs = readJSON("emailLogs", []);
  localStorage.setItem("emailLogs", JSON.stringify([emailRecord, ...existingLogs]));
  localStorage.setItem("lastConfirmationEmail", JSON.stringify(emailRecord));

  // Optional: If EmailJS SDK is loaded on checkout.html, send a real email automatically
  if (typeof emailjs !== "undefined" && window.EMAILJS_SERVICE_ID && window.EMAILJS_TEMPLATE_ID) {
    emailjs.send(window.EMAILJS_SERVICE_ID, window.EMAILJS_TEMPLATE_ID, {
      to_email: recipientEmail,
      to_name: recipientName,
      order_id: orderIds,
      order_total: `Rs. ${grandTotal}`,
      payment_method: "Cash on Delivery (COD)"
    }).catch(() => {});
  }
}

function handlePlaceOrder(e) {
  e.preventDefault();
  showCheckoutAlert("");

  const user = getCheckoutUser();
  if (!user) {
    window.location.href = "login.html";
    return;
  }

  if (!activeDeliveryAddress) {
    const streetTyped = document.getElementById("addrStreet").value.trim();
    const phoneTyped = document.getElementById("addrPhone").value.trim();
    if (streetTyped && phoneTyped) {
      handleAddNewAddress();
    }
  }

  if (!activeDeliveryAddress) {
    showCheckoutAlert("Please select a saved address or click \"+ Add a new address\" to enter your delivery details.");
    return;
  }

  const cart = getCheckoutCart();
  const validItems = cart
    .map(item => ({ item, product: findProduct(item.productId) }))
    .filter(entry => entry.product && Number(entry.item.qty) > 0);

  if (validItems.length === 0) {
    window.location.href = "cart.html";
    return;
  }

  for (const { item, product } of validItems) {
    if (!isDeliverable(product, activeDeliveryAddress.city)) {
      showCheckoutAlert(`"${product.title}" cannot be delivered to ${activeDeliveryAddress.city}.`);
      return;
    }
    if (Number(item.qty) > Number(product.stock)) {
      showCheckoutAlert(`Sorry, only ${product.stock} left in stock for "${product.title}".`);
      return;
    }
  }

  // COD is the only payment method
  const paymentMethod = "cod";
  const paymentStatus = "pending";
  const giftMessage = document.getElementById("giftMessage").value.trim();

  const groups = {};
  validItems.forEach(entry => {
    const sId = entry.item.shopId || entry.product.shopId;
    if (!groups[sId]) groups[sId] = [];
    groups[sId].push(entry);
  });

  const existingOrders = readJSON("orders", []);
  const createdOrders = [];
  const baseTimestamp = Date.now();
  const nowIso = new Date().toISOString();

  Object.entries(groups).forEach(([shopId, entries]) => {
    let subtotal = 0;
    const orderItems = entries.map(({ item, product }) => {
      const qty = Number(item.qty);
      subtotal += product.price * qty;
      return {
        productId: product.id,
        title: product.title,
        price: product.price,
        qty: qty,
        variation: item.variation || {}
      };
    });

    const deliveryCharge = getShippingFee(shopId, activeDeliveryAddress.city) || 0;
    createdOrders.push({
      id: `o${baseTimestamp}-${shopId}`,
      userId: user.id,
      shopId: shopId,
      items: orderItems,
      address: { ...activeDeliveryAddress },
      paymentMethod: paymentMethod,
      paymentStatus: paymentStatus,
      subtotal: subtotal,
      deliveryCharge: deliveryCharge,
      total: subtotal + deliveryCharge,
      giftMessage: giftMessage,
      status: "Placed",
      tracking: { courier: "", trackingNo: "", note: "" },
      createdAt: nowIso
    });
  });

  localStorage.setItem("orders", JSON.stringify([...createdOrders, ...existingOrders]));

  // Reduce product stock
  const storedProducts = readJSON("products", null);
  const currentProducts = Array.isArray(storedProducts) ? storedProducts : PRODUCTS;
  const updatedProducts = currentProducts.map(prod => {
    const orderedQty = validItems
      .filter(entry => entry.product.id === prod.id)
      .reduce((sum, entry) => sum + Number(entry.item.qty), 0);
    return orderedQty > 0
      ? { ...prod, stock: Math.max(0, Number(prod.stock) - orderedQty) }
      : prod;
  });
  localStorage.setItem("products", JSON.stringify(updatedProducts));

  // Dispatch order confirmation email receipt
  sendOrderConfirmationEmail(user, createdOrders);

  localStorage.setItem("cart", JSON.stringify([]));
  if (typeof renderNavbar === "function") renderNavbar();

  const idsParam = encodeURIComponent(createdOrders.map(o => o.id).join(","));
  window.location.href = `order-confirmation.html?ids=${idsParam}`;
}

document.addEventListener("DOMContentLoaded", () => {
  if (!getCheckoutUser()) {
    window.location.href = "login.html";
    return;
  }

  const citySelect = document.getElementById("addrCity");
  if (citySelect && typeof CITIES !== "undefined" && Array.isArray(CITIES)) {
    citySelect.innerHTML = CITIES.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join("");
  }

  const savedSelect = document.getElementById("savedAddressSelect");
  if (savedSelect) {
    savedSelect.addEventListener("change", (e) => {
      const idx = e.target.value;
      const saved = getSavedAddresses();
      if (idx !== "" && saved[Number(idx)]) {
        applySavedAddress(saved[Number(idx)], Number(idx));
      } else {
        activeDeliveryAddress = null;
        setLookupStatus("");
        renderActiveDeliveryBlock();
        renderCheckoutSummary();
      }
    });
  }

  const toggleNewBtn = document.getElementById("toggleNewAddrBtn");
  const newForm = document.getElementById("newAddressForm");
  if (toggleNewBtn && newForm) {
    toggleNewBtn.addEventListener("click", () => {
      const isHidden = newForm.style.display === "none";
      if (isHidden) {
        if (savedSelect) savedSelect.value = "";
        activeDeliveryAddress = null;
        setLookupStatus("");
        renderActiveDeliveryBlock();
        renderCheckoutSummary();
        newForm.style.display = "block";
        toggleNewBtn.textContent = "Cancel new address";
      } else {
        closeNewAddressForm();
      }
    });
  }

  const applyNewBtn = document.getElementById("applyNewAddrBtn");
  if (applyNewBtn) {
    applyNewBtn.addEventListener("click", handleAddNewAddress);
  }

  populateSavedAddressDropdown();
  renderActiveDeliveryBlock();
  renderCheckoutSummary();

  const form = document.getElementById("checkoutForm");
  if (form) {
    form.addEventListener("submit", handlePlaceOrder);
  }
});