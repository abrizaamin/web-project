/* checkout.js - Saved-address dropdown, label lookup, new address & order creation (Member 3) */

const PAYMENT_INSTRUCTIONS = {
  jazzcash: "JazzCash Account: <strong>0300-1234567</strong> (Whimsy Potli). Demo mode: your payment will be recorded as <strong>Paid</strong> upon placing the order.",
  easypaisa: "Easypaisa Account: <strong>0345-7654321</strong> (Whimsy Potli). Demo mode: your payment will be recorded as <strong>Paid</strong> upon placing the order.",
  bank: "Meezan Bank IBAN: <strong>PK36MEZN0001234567890123</strong> (Whimsy Potli). Demo mode: your payment will be recorded as <strong>Paid</strong> upon placing the order."
};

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
  // Also check users array in case profile.js updated users[i].addresses
  const allUsers = readJSON("users", []);
  const fullUser = Array.isArray(allUsers) ? allUsers.find(u => u.id === user.id || u.email === user.email) : null;
  return (fullUser && Array.isArray(fullUser.addresses)) ? fullUser.addresses : [];
}

function populateSavedAddressDropdown() {
  const selectEl = document.getElementById("savedAddressSelect");
  if (!selectEl) return;

  const saved = getSavedAddresses();
  if (saved.length === 0) {
    selectEl.innerHTML = `<option value="">No saved addresses yet — add one below</option>`;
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

function applySavedAddress(addr, indexToSelect) {
  if (!addr) return;
  activeDeliveryAddress = { ...addr };

  const selectEl = document.getElementById("savedAddressSelect");
  if (selectEl && indexToSelect !== undefined) {
    selectEl.value = String(indexToSelect);
  }
  const labelInput = document.getElementById("savedLabelInput");
  if (labelInput) {
    labelInput.value = addr.label || "";
  }

  showCheckoutAlert("");
  setLookupStatus(`Copied "${addr.label || "Saved"}" address to your delivery details.`, "success");
  renderActiveDeliveryBlock();
  renderCheckoutSummary();
}

function applyAddressByLabel(rawQuery) {
  const query = String(rawQuery || "").trim().toLowerCase();
  const saved = getSavedAddresses();

  if (!query) {
    setLookupStatus("Please enter a saved label (e.g., Home or Office) or pick one from the dropdown above.", "error");
    return;
  }

  const idx = saved.findIndex(addr => String(addr.label || "").trim().toLowerCase() === query);
  if (idx === -1) {
    const labels = saved.map(a => a.label).filter(Boolean).join(", ");
    setLookupStatus(
      labels
        ? `No address found with label "${rawQuery}". Available labels: ${labels}.`
        : "No saved addresses yet. Fill in the new address form below.",
      "error"
    );
    return;
  }

  applySavedAddress(saved[idx], idx);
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

  // Save to currentUser and users list in localStorage if checked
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

  // Clear inputs and collapse the new-address form cleanly
  document.getElementById("addrLabel").value = "";
  document.getElementById("addrPhone").value = "";
  document.getElementById("addrStreet").value = "";
  document.getElementById("newAddressForm").style.display = "none";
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
      <p class="muted">Your cart is empty. <a href="products.html">Browse products</a> first.</p>`;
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
        <span>Total Payable</span>
        <span>${formatPKR(subtotalAll + deliveryAll)}</span>
      </div>
    </div>
    ${hasDeliveryError
      ? `<p class="field-error" style="margin-top: 0.75rem;">Some items cannot be delivered to ${esc(city)}. Choose another address or remove those items in your cart.</p>`
      : ""}`;

  if (placeBtn) placeBtn.disabled = Boolean(hasDeliveryError);
}

function handlePlaceOrder(e) {
  e.preventDefault();
  showCheckoutAlert("");

  const user = getCheckoutUser();
  if (!user) {
    window.location.href = "login.html";
    return;
  }

  // If the user typed a new address into the form without clicking "Add & Deliver Here", apply it automatically
  if (!activeDeliveryAddress) {
    const streetTyped = document.getElementById("addrStreet").value.trim();
    const phoneTyped = document.getElementById("addrPhone").value.trim();
    if (streetTyped && phoneTyped) {
      handleAddNewAddress();
    }
  }

  if (!activeDeliveryAddress) {
    showCheckoutAlert("Please select a saved address or fill in your street address and phone number.");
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

  const paymentRadio = document.querySelector('input[name="paymentMethod"]:checked');
  const paymentMethod = paymentRadio ? paymentRadio.value : "cod";
  const paymentStatus = paymentMethod === "cod" ? "pending" : "paid";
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

  localStorage.setItem("cart", JSON.stringify([]));
  if (typeof renderNavbar === "function") renderNavbar();

  const idsParam = encodeURIComponent(createdOrders.map(o => o.id).join(","));
  window.location.href = `order-confirmation.html?ids=${idsParam}`;
}

document.addEventListener("DOMContentLoaded", () => {
  // Redirect to login only if no user is logged in
  if (!getCheckoutUser()) {
    window.location.href = "login.html";
    return;
  }

  const citySelect = document.getElementById("addrCity");
  if (citySelect && typeof CITIES !== "undefined" && Array.isArray(CITIES)) {
    citySelect.innerHTML = CITIES.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join("");
  }

  // Dropdown selection for saved addresses
  const savedSelect = document.getElementById("savedAddressSelect");
  if (savedSelect) {
    savedSelect.addEventListener("change", (e) => {
      const idx = e.target.value;
      const saved = getSavedAddresses();
      if (idx !== "" && saved[Number(idx)]) {
        applySavedAddress(saved[Number(idx)], Number(idx));
      }
    });
  }

  // Label search input + Copy Address button
  const labelInput = document.getElementById("savedLabelInput");
  const loadBtn = document.getElementById("loadSavedLabelBtn");
  if (loadBtn && labelInput) {
    loadBtn.addEventListener("click", () => applyAddressByLabel(labelInput.value));
    labelInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        applyAddressByLabel(labelInput.value);
      }
    });
  }

  // Toggle "+ Add a new address"
  const toggleNewBtn = document.getElementById("toggleNewAddrBtn");
  const newForm = document.getElementById("newAddressForm");
  if (toggleNewBtn && newForm) {
    toggleNewBtn.addEventListener("click", () => {
      const isHidden = newForm.style.display === "none";
      newForm.style.display = isHidden ? "block" : "none";
    });
  }

  const applyNewBtn = document.getElementById("applyNewAddrBtn");
  if (applyNewBtn) {
    applyNewBtn.addEventListener("click", handleAddNewAddress);
  }

  // Payment method notes
  document.querySelectorAll('input[name="paymentMethod"]').forEach(radio => {
    radio.addEventListener("change", (e) => {
      const infoBox = document.getElementById("paymentInfoBox");
      const msg = PAYMENT_INSTRUCTIONS[e.target.value];
      if (msg) {
        infoBox.innerHTML = msg;
        infoBox.style.display = "block";
      } else {
        infoBox.style.display = "none";
      }
    });
  });

  populateSavedAddressDropdown();
  renderActiveDeliveryBlock();
  renderCheckoutSummary();

  const form = document.getElementById("checkoutForm");
  if (form) {
    form.addEventListener("submit", handlePlaceOrder);
  }
});