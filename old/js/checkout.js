/* checkout.js - Address selection, COD checkout (Member 3)
   - Sirf logged-in BUYER checkout kar sakta hai
   - Address/phone validate hota hai
   - Order banate waqt stock aur delivery dobara check (cart purana ho sakta hai)
   - Double click se do orders nahi bantay */
(function () {
  const user = requireLogin();
  if (!user) return;

  const $ = (id) => document.getElementById(id);
  let activeAddress = null;
  let placing = false;

  if (user.role !== "buyer") {
    document.querySelector("main").innerHTML = `<div class="empty-box" style="margin:2rem auto;max-width:560px;">
      <h2>Checkout is for buyer accounts</h2><p class="muted">Please log out and use a buyer account to place orders.</p></div>`;
    return;
  }

  function alertMsg(msg) {
    const el = $("checkoutAlert");
    if (!msg) { el.style.display = "none"; return; }
    el.textContent = msg;
    el.style.display = "block";
    el.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function savedAddresses() {
    const me = getUserById(user.id);
    return me && Array.isArray(me.addresses) ? me.addresses : [];
  }

  function fillSaved() {
    const sel = $("savedAddressSelect");
    const list = savedAddresses();
    sel.innerHTML = list.length
      ? `<option value="">-- Select a saved address (${list.length} saved) --</option>` +
        list.map((a, i) => `<option value="${i}">${esc(a.label || "Saved")} — ${esc(a.street)}, ${esc(a.city)} (${esc(a.phone)})</option>`).join("")
      : `<option value="">No saved addresses yet — click "+ Add a new address" below</option>`;
  }

  function drawActive() {
    const el = $("activeDeliveryBlock");
    if (!activeAddress) { el.style.display = "none"; el.innerHTML = ""; return; }
    el.style.display = "block";
    el.innerHTML = `
      <div class="active-delivery-head">
        <strong>Delivering to: ${esc(activeAddress.label || "Delivery Address")}</strong>
        <span class="badge badge-stock">${esc(activeAddress.city)}</span>
      </div>
      <p>${esc(activeAddress.street)}</p>
      <p class="muted">Phone: ${esc(activeAddress.phone)}</p>`;
  }

  function closeNewForm() {
    $("newAddressForm").style.display = "none";
    $("toggleNewAddrBtn").textContent = "+ Add a new address";
  }

  function useAddress(addr, idx) {
    activeAddress = { ...addr };
    if (idx !== undefined) $("savedAddressSelect").value = String(idx);
    closeNewForm();
    alertMsg("");
    $("savedLookupStatus").textContent = `Selected "${addr.label || "Saved"}" as your delivery address.`;
    drawActive();
    renderSummary();
  }

  function validateAddress(a) {
    if (!a.street || a.street.length < 10) return "Please enter your full street address (house, street, area).";
    if (!Validate.phone(a.phone)) return "Please enter a valid mobile number, e.g. 03001234567.";
    if (!CITIES.includes(a.city)) return "Please choose a valid city.";
    return "";
  }

  function addNewAddress() {
    alertMsg("");
    const addr = {
      label: cleanText($("addrLabel").value, LIMITS.label) || "Home",
      phone: Validate.normalizePhone($("addrPhone").value),
      street: cleanText($("addrStreet").value, LIMITS.street),
      city: $("addrCity").value
    };
    const err = validateAddress(addr);
    if (err) { alertMsg(err); return false; }
    if ($("saveAddrCheck").checked) {
      const list = savedAddresses().filter((a) => String(a.label).toLowerCase() !== addr.label.toLowerCase());
      list.push(addr);
      updateUser(user.id, { addresses: list.slice(-10) });
      fillSaved();
      const idx = savedAddresses().findIndex((a) => a.label.toLowerCase() === addr.label.toLowerCase());
      useAddress(addr, idx === -1 ? undefined : idx);
    } else {
      useAddress(addr);
    }
    ["addrLabel", "addrPhone", "addrStreet"].forEach((id) => { $(id).value = ""; });
    return true;
  }

  function cartLines() {
    return getCart().map((item) => ({ item, product: getProduct(item.productId) }))
      .filter((x) => x.product && isProductVisible(x.product) && Number(x.item.qty) > 0);
  }

  function renderSummary() {
    const box = $("checkoutSummary");
    const btn = $("placeOrderBtn");
    const lines = cartLines();
    if (!lines.length) {
      box.innerHTML = `<h3>Order Summary</h3><p class="muted">Your cart is empty. <a href="featured-products.html">Browse products</a> first.</p>`;
      btn.disabled = true;
      return;
    }
    const city = activeAddress ? activeAddress.city : null;
    const groups = {};
    lines.forEach((x) => { (groups[x.product.shopId] = groups[x.product.shopId] || []).push(x); });
    let sub = 0, del = 0, problem = false;

    const blocks = Object.entries(groups).map(([shopId, entries]) => {
      const shop = getShop(shopId) || { name: "Handmade Shop" };
      const fee = city ? getDeliveryCharge(shopId, city) : null;
      let shopSub = 0, shopErr = false;
      const rows = entries.map(({ item, product }) => {
        const line = product.price * Number(item.qty);
        shopSub += line;
        const ok = city ? canDeliver(product, city) : true;
        if (!ok) { shopErr = true; problem = true; }
        const v = formatVariationText(item.variation);
        return `<div class="summary-line"><span>${esc(product.title)} &times; ${Number(item.qty)}
          ${v ? `<br><small class="muted">${esc(v)}</small>` : ""}
          ${!ok ? `<br><small class="field-error">Cannot deliver to ${esc(city)}${product.isBakingItem ? " (Lahore only)" : ""}</small>` : ""}</span>
          <strong>${formatPKR(line)}</strong></div>`;
      }).join("");
      sub += shopSub;
      if (city && fee !== null && !shopErr) del += fee;
      const feeHtml = !city ? `<span class="muted">Select address</span>` : fee !== null && !shopErr ? formatPKR(fee) : `<span class="field-error">Unavailable</span>`;
      return `<div class="summary-shop-block">
        <div class="summary-shop-title"><span>${esc(shop.name)}</span><span class="badge badge-made">1 Parcel</span></div>
        ${rows}
        <div class="summary-line delivery"><span>Delivery${city ? ` (${esc(city)})` : ""}</span><span>${feeHtml}</span></div></div>`;
    }).join("");

    const n = Object.keys(groups).length;
    box.innerHTML = `
      <h3>Order Summary</h3>
      <p class="muted" style="font-size:0.85rem;margin-top:-0.3rem;">${city ? `Delivering to <strong>${esc(city)}</strong>` : "Choose or add a delivery address to calculate shipping"}</p>
      ${blocks}
      <div class="summary-totals">
        <div class="summary-total-row"><span>Subtotal</span><span>${formatPKR(sub)}</span></div>
        <div class="summary-total-row"><span>Total Delivery (${n} shop${n > 1 ? "s" : ""})</span><span>${city ? formatPKR(del) : "—"}</span></div>
        <div class="summary-total-row grand"><span>Total Payable (COD)</span><span>${formatPKR(sub + del)}</span></div>
      </div>
      ${problem ? `<p class="field-error" style="margin-top:0.75rem;">Some items cannot be delivered to ${esc(city)}. Choose another address or remove those items in your cart.</p>` : ""}`;
    btn.disabled = problem || placing;
  }

  function placeOrder(e) {
    e.preventDefault();
    if (placing) return;
    alertMsg("");

    if (!activeAddress && $("addrStreet").value.trim() && !addNewAddress()) return;
    if (!activeAddress) { alertMsg("Please select a saved address or add a new delivery address."); return; }
    const addrErr = validateAddress(activeAddress);
    if (addrErr) { alertMsg(addrErr); return; }

    const lines = cartLines();
    if (!lines.length) { window.location.href = "cart.html"; return; }

    // Live stock check (sab variations mila kar)
    const need = {};
    lines.forEach(({ item }) => { need[item.productId] = (need[item.productId] || 0) + Number(item.qty); });
    for (const [pid, q] of Object.entries(need)) {
      const p = getProduct(pid);
      if (!p || q > Number(p.stock)) { alertMsg(`Sorry, only ${p ? p.stock : 0} left in stock for "${p ? p.title : "an item"}". Please update your cart.`); return; }
    }
    for (const { product } of lines) {
      if (!canDeliver(product, activeAddress.city)) { alertMsg(`"${product.title}" cannot be delivered to ${activeAddress.city}.`); return; }
    }

    placing = true;
    $("placeOrderBtn").disabled = true;
    $("placeOrderBtn").textContent = "Placing order...";

    const gift = cleanText($("giftMessage").value, LIMITS.giftMessage);
    const now = new Date().toISOString();
    const stamp = Date.now().toString(36).toUpperCase();
    const groups = {};
    lines.forEach((x) => { (groups[x.product.shopId] = groups[x.product.shopId] || []).push(x); });

    const created = Object.entries(groups).map(([shopId, entries], i) => {
      let subtotal = 0;
      const items = entries.map(({ item, product }) => {
        subtotal += product.price * Number(item.qty);
        // snapshot: price/title order ke waqt jo tha wahi rahega
        return { productId: product.id, title: product.title, price: product.price, qty: Number(item.qty), variation: item.variation || {}, notes: item.notes || {} };
      });
      const deliveryCharge = getDeliveryCharge(shopId, activeAddress.city) || 0;
      return {
        id: `WP-${stamp}-${i + 1}${randomHex(2).toUpperCase()}`,
        userId: user.id, shopId, items,
        address: { ...activeAddress },
        paymentMethod: "cod", paymentStatus: "pending",
        subtotal, deliveryCharge, total: subtotal + deliveryCharge,
        giftMessage: gift, status: "Placed",
        tracking: { courier: "", trackingNo: "", note: "" },
        history: [{ status: "Placed", at: now, by: "buyer" }],
        createdAt: now
      };
    });

    const products = getProducts();
    Object.entries(need).forEach(([pid, q]) => {
      const p = products.find((x) => x.id === pid);
      if (p) p.stock = Math.max(0, Number(p.stock) - q);
    });

    if (!saveOrders([...created, ...getOrders()]) || !saveProducts(products)) {
      placing = false;
      $("placeOrderBtn").textContent = "Place Order (COD)";
      renderSummary();
      alertMsg("Could not save your order. Please try again.");
      return;
    }

    // Buyer ko confirmation, har shop ke seller ko "new order" (dashboard + email; Phase 1 mein email simulate hoti hai)
    notifyUser(user.id, "Order placed",
      `Thank you! Your order ${created.map((o) => o.id).join(", ")} (total ${formatPKR(created.reduce((a, o) => a + o.total, 0))}, Cash on Delivery) has been placed.`,
      "orders.html", true);
    created.forEach((o) => {
      const owner = getUsers().find((u) => u.role === "seller" && u.shopId === o.shopId);
      if (owner) notifyUser(owner.id, `New order ${o.id}`, `${o.items.length} item(s), ${formatPKR(o.total)}, deliver to ${o.address.city}. Please pack it within your ready time.`, "seller-orders.html", true);
    });

    saveCart([]);
    window.location.href = `order-confirmation.html?ids=${encodeURIComponent(created.map((o) => o.id).join(","))}`;
  }

  document.addEventListener("DOMContentLoaded", () => {
    $("addrCity").innerHTML = CITIES.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join("");
    $("addrLabel").maxLength = LIMITS.label;
    $("addrPhone").maxLength = 15;
    $("addrStreet").maxLength = LIMITS.street;
    $("giftMessage").maxLength = LIMITS.giftMessage;

    $("savedAddressSelect").addEventListener("change", (e) => {
      const list = savedAddresses();
      const i = e.target.value;
      if (i !== "" && list[Number(i)]) useAddress(list[Number(i)], Number(i));
      else { activeAddress = null; $("savedLookupStatus").textContent = ""; drawActive(); renderSummary(); }
    });
    $("toggleNewAddrBtn").addEventListener("click", () => {
      const form = $("newAddressForm");
      if (form.style.display === "none") {
        $("savedAddressSelect").value = "";
        activeAddress = null;
        $("savedLookupStatus").textContent = "";
        drawActive();
        renderSummary();
        form.style.display = "block";
        $("toggleNewAddrBtn").textContent = "Cancel new address";
      } else closeNewForm();
    });
    $("applyNewAddrBtn").addEventListener("click", addNewAddress);
    $("checkoutForm").addEventListener("submit", placeOrder);

    fillSaved();
    const list = savedAddresses();
    if (list.length === 1) useAddress(list[0], 0);
    drawActive();
    renderSummary();
  });
})();
