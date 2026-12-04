/* seller.js - Seller Studio (Member 4): dashboard, shop setup, products CRUD, incoming orders.
   - Sirf "approved" sellers ko access. Pending / rejected / suspended ko status page dikhta hai.
   - Har jagah esc() use hota hai. Seller sirf apni shop ka data badal sakta hai. */

/* ---------- Guard ---------- */
function requireSeller() {
  const user = getCurrentUser();
  if (!user) {
    window.location.replace(`login.html?next=${encodeURIComponent(currentFileWithQuery())}`);
    return null;
  }
  if (user.role !== "seller") {
    window.location.replace(ROOT + "index.html");
    return null;
  }
  const shop = user.shopId ? getShop(user.shopId) : null;
  if (user.sellerStatus !== "approved" || !shop || !isShopActive(shop)) {
    renderSellerStatus(user, shop);
    return null;
  }
  return user;
}

function renderSellerStatus(user, shop) {
  const main = document.querySelector("main.seller-page .container") || document.querySelector("main");
  if (!main) return;
  const p = user.sellerProfile || {};
  let icon = "⏳", title = "Your application is under review", body =
    `Thank you for registering <strong>${esc(p.shopName || "your shop")}</strong>. Our team is verifying your CNIC and bank details.
     This usually takes 1-2 working days. You will be able to add products as soon as you are approved.`;
  if (user.sellerStatus === "rejected") {
    icon = "⚠️";
    title = "Your application was not approved";
    body = `Reason: <strong>${esc(p.rejectReason || "Documents could not be verified.")}</strong><br>Please contact support or register again with correct documents.`;
  } else if (user.sellerStatus === "suspended" || (shop && !isShopActive(shop))) {
    icon = "🚫";
    title = "Your shop is suspended";
    body = `Reason: <strong>${esc(p.suspendReason || "Policy violation.")}</strong><br>Your products are hidden from buyers. Please contact support.`;
  }
  main.innerHTML = `
    <div class="status-card">
      <div class="icon" aria-hidden="true">${icon}</div>
      <h1 style="font-size:2rem;">${title}</h1>
      <p>${body}</p>
      <p class="muted">Application submitted: ${esc(p.submittedAt ? new Date(p.submittedAt).toLocaleDateString("en-PK") : "-")}</p>
      <a href="../index.html" class="btn btn-outline">Back to home</a>
    </div>`;
}

function renderSellerNav(activePage) {
  const navContainer = document.getElementById("sellerSubNav");
  if (!navContainer) return;
  const links = [
    { href: "dashboard.html", label: "Dashboard" },
    { href: "shop-setup.html", label: "Shop Setup" },
    { href: "seller-products.html", label: "My Products" },
    { href: "product-form.html", label: "+ Add Product" },
    { href: "seller-orders.html", label: "Incoming Orders" }
  ];
  navContainer.innerHTML = links
    .map((l) => `<a href="${l.href}" class="${l.href === activePage ? "active" : ""}">${esc(l.label)}</a>`)
    .join("");
}

/* ---------- Dashboard ---------- */
function initDashboardPage(seller) {
  const shop = getShop(seller.shopId);
  const myProducts = getProducts().filter((p) => p.shopId === seller.shopId);
  const myOrders = getOrders().filter((o) => o.shopId === seller.shopId);
  const lowStockItems = myProducts.filter((p) => Number(p.stock) <= 3);
  const pending = myOrders.filter((o) => o.status === "Placed" || o.status === "Packed").length;
  const revenue = myOrders.filter((o) => o.status === "Delivered").reduce((s, o) => s + Number(o.subtotal || 0), 0);

  document.getElementById("dashShopName").textContent = shop ? shop.name : "Your Shop";
  document.getElementById("statTotalOrders").textContent = myOrders.length;
  document.getElementById("statTotalProducts").textContent = myProducts.length;
  document.getElementById("statLowStock").textContent = lowStockItems.length;
  const pendEl = document.getElementById("statPending");
  if (pendEl) pendEl.textContent = pending;
  const revEl = document.getElementById("statRevenue");
  if (revEl) revEl.textContent = formatPKR(revenue);

  const lowStockList = document.getElementById("lowStockList");
  if (!lowStockItems.length) {
    lowStockList.innerHTML = `<p class="muted">All your products have healthy stock levels (more than 3 left).</p>`;
  } else {
    lowStockList.innerHTML = `
      <ul class="order-items-list">
        ${lowStockItems.map((item) => `
          <li>
            <span><strong>${esc(item.title)}</strong> (${esc(categoryLabel(item.category))})</span>
            <span>
              <span class="badge badge-low">${Number(item.stock)} left</span>
              <a href="product-form.html?id=${encodeURIComponent(item.id)}" style="margin-left:0.6rem; font-weight:800;">Restock &rarr;</a>
            </span>
          </li>`).join("")}
      </ul>`;
  }
}

/* ---------- Shop setup ---------- */
function initShopSetupPage(seller) {
  const form = document.getElementById("shopSetupForm");
  if (!form) return;
  const shop = getShop(seller.shopId);
  const alertBox = document.getElementById("shopSetupAlert");
  let logoData = safeImg(shop.logo);

  document.getElementById("shopBaseCity").innerHTML = CITIES.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join("");
  document.getElementById("shopName").value = shop.name || "";
  document.getElementById("shopBaseCity").value = CITIES.includes(shop.city) ? shop.city : CITIES[0];
  document.getElementById("shopAbout").value = shop.about || "";
  document.getElementById("shopInstagram").value = shop.instagram || "";
  document.getElementById("shopWebsite").value = shop.website || "";
  document.getElementById("shopWhatsapp").value = shop.whatsapp || "";

  const preview = document.getElementById("shopLogoPreview");
  function drawLogo() {
    preview.innerHTML = logoData ? `<img src="${esc(imgSrc(logoData))}" alt="Shop logo" style="max-height:90px;border-radius:50%;margin:0 auto;">` : `<span class="muted">No logo yet</span>`;
  }
  drawLogo();
  document.getElementById("shopLogoFile").addEventListener("change", async (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    try { logoData = await compressImage(f, 300, 0.8); drawLogo(); }
    catch (ex) { e.target.value = ""; alertBox.innerHTML = `<div class="alert alert-error">${esc(ex.message)}</div>`; }
  });

  const citiesContainer = document.getElementById("deliveryCitiesContainer");
  const active = shop.deliveryCities || {};
  citiesContainer.innerHTML = CITIES.map((city, i) => {
    const on = Object.prototype.hasOwnProperty.call(active, city);
    return `
      <div class="city-charge-box">
        <label class="checkbox-row">
          <input type="checkbox" name="delivCity" value="${esc(city)}" ${on ? "checked" : ""}>
          <span>${esc(city)}</span>
        </label>
        <div class="field" style="margin-bottom:0;">
          <label for="fee_${i}">Delivery Fee (PKR)</label>
          <input class="input" type="number" id="fee_${i}" data-city="${esc(city)}" min="0" max="5000" step="10" value="${on ? Number(active[city]) : 200}">
        </div>
      </div>`;
  }).join("");

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = cleanText(document.getElementById("shopName").value, 40);
    const about = cleanText(document.getElementById("shopAbout").value, LIMITS.about);
    const insta = cleanText(document.getElementById("shopInstagram").value, 200);
    const web = cleanText(document.getElementById("shopWebsite").value, 200);
    const wa = cleanText(document.getElementById("shopWhatsapp").value, 15);
    const errors = [];

    if (name.length < 3) errors.push("Shop name must be at least 3 characters.");
    if (getShops().some((s) => s.id !== shop.id && String(s.name).trim().toLowerCase() === name.toLowerCase())) errors.push("Another shop already uses this name.");
    if (about.length < 20) errors.push("Please write at least 20 characters about your shop.");
    if (insta && !/^https:\/\/(www\.)?instagram\.com\/[A-Za-z0-9_.]+\/?$/.test(insta)) errors.push("Instagram link must look like https://instagram.com/yourshop");
    if (web && !safeUrl(web).startsWith("https://")) errors.push("Website must start with https://");
    if (wa && !Validate.phone(wa)) errors.push("WhatsApp number must be like 03001234567.");

    const delivery = {};
    citiesContainer.querySelectorAll('input[name="delivCity"]:checked').forEach((cb) => {
      const feeInput = citiesContainer.querySelector(`input[data-city="${CSS.escape(cb.value)}"]`);
      const fee = Number(feeInput.value);
      if (!Number.isFinite(fee) || fee < 0 || fee > 5000) errors.push(`Delivery fee for ${cb.value} must be between 0 and 5000.`);
      if (CITIES.includes(cb.value)) delivery[cb.value] = Math.round(fee);
    });
    if (!Object.keys(delivery).length) errors.push("Please select at least one delivery city.");

    if (errors.length) {
      alertBox.innerHTML = `<div class="alert alert-error">${errors.map(esc).join("<br>")}</div>`;
      return;
    }

    const all = getShops();
    const idx = all.findIndex((s) => s.id === shop.id);
    all[idx] = {
      ...all[idx], name, about, city: document.getElementById("shopBaseCity").value,
      logo: logoData, instagram: insta, website: web, whatsapp: wa ? Validate.normalizePhone(wa) : "", deliveryCities: delivery
    };
    if (saveShops(all)) alertBox.innerHTML = `<div class="alert alert-success">Shop settings saved successfully!</div>`;
  });
}

/* ---------- My products ---------- */
function initSellerProductsPage(seller) {
  const tbody = document.getElementById("sellerProductsBody");
  if (!tbody) return;

  function renderTable() {
    const mine = getProducts().filter((p) => p.shopId === seller.shopId);
    if (!mine.length) {
      tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; padding:2rem;">
        You haven't added any products yet. <a href="product-form.html"><strong>Add your first product &rarr;</strong></a></td></tr>`;
      return;
    }
    tbody.innerHTML = mine.map((p) => {
      const src = imgSrc((p.images || [])[0]);
      const emoji = categoryEmoji(p.category);
      const stock = Number(p.stock) || 0;
      const rating = getRating(p.id);
      return `
        <tr>
          <td>
            <div class="product-cell">
              <div class="table-thumb">${src ? `<img src="${esc(src)}" alt="" data-fallback="${esc(emoji)}">` : emoji}</div>
              <div>
                <strong>${esc(p.title)}</strong>
                <div class="muted" style="font-size:0.82rem;">Ready in ${Number(p.readyInDays) || 1} day(s)${p.isBakingItem ? " • Baking (Lahore only)" : ""}
                  ${p.hidden ? ` • <span style="color:#8a2b25;font-weight:800;">Hidden by admin</span>` : ""}</div>
                <div class="muted" style="font-size:0.82rem;">${rating.count ? `${rating.avg}★ (${rating.count})` : "No reviews"} • ${getSoldCount(p.id)} sold</div>
              </div>
            </div>
          </td>
          <td><span class="badge badge-made">${esc(categoryLabel(p.category))}</span></td>
          <td><strong>${formatPKR(p.price)}</strong></td>
          <td>${stock <= 3 ? `<span class="badge badge-low">${stock} left (Low)</span>` : `<span class="badge badge-stock">${stock} in stock</span>`}</td>
          <td><div class="action-group">
            <a href="product-form.html?id=${encodeURIComponent(p.id)}" class="btn btn-outline btn-sm">Edit</a>
            <button type="button" class="btn btn-primary btn-sm" data-delete-id="${esc(p.id)}">Delete</button>
          </div></td>
        </tr>`;
    }).join("");
  }

  tbody.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-delete-id]");
    if (!btn) return;
    const id = btn.getAttribute("data-delete-id");
    const product = getProduct(id);
    if (!product || product.shopId !== seller.shopId) return; // sirf apna product
    const active = getOrders().some((o) => o.shopId === seller.shopId && ["Placed", "Packed", "Shipped"].includes(o.status)
      && (o.items || []).some((i) => i.productId === id));
    if (active) { showToast("This product has active orders. Set stock to 0 instead of deleting.", "error"); return; }
    if (!confirm(`Delete "${product.title}"? This cannot be undone.`)) return;
    saveProducts(getProducts().filter((p) => p.id !== id));
    showToast("Product deleted.");
    renderTable();
  });

  renderTable();
}

/* ---------- Add / edit product ---------- */
function initProductFormPage(seller) {
  const form = document.getElementById("productForm");
  if (!form) return;
  const $ = (id) => document.getElementById(id);
  const editId = new URLSearchParams(window.location.search).get("id");
  const existing = editId ? getProducts().find((p) => p.id === editId && p.shopId === seller.shopId) : null;
  if (editId && !existing) {
    showToast("Product not found or does not belong to your shop.", "error");
    setTimeout(() => { window.location.href = "seller-products.html"; }, 1200);
    return;
  }
  let images = existing ? (existing.images || []).filter((x) => safeImg(x)) : [];

  $("prodCategory").innerHTML = CATEGORIES.map((c) => `<option value="${esc(c)}">${esc(categoryEmoji(c))} ${esc(categoryLabel(c))}</option>`).join("");

  function fillSubcats() {
    const subs = CatalogDemo.getSubcategoriesForCategory($("prodCategory").value);
    $("prodSubcategory").innerHTML = subs.map((s) => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join("");
  }
  function fillDetailFields(values) {
    const fields = CatalogDemo.getDetailFields($("prodCategory").value);
    const map = Object.fromEntries((values || []).map((d) => [d.label, d.value]));
    $("prodDetails").innerHTML = fields.map((label, i) => `
      <div class="field"><label for="det_${i}">${esc(label)}</label>
        <input class="input" id="det_${i}" data-label="${esc(label)}" maxlength="120" value="${esc(map[label] || "")}"></div>`).join("");
  }
  function drawImages() {
    $("prodImagePreviews").innerHTML = images.map((src, i) => `
      <figure><img src="${esc(imgSrc(src))}" alt="Product image ${i + 1}" data-fallback="🖼️"><button type="button" data-remove-img="${i}" aria-label="Remove image ${i + 1}">×</button></figure>`).join("");
  }

  $("prodCategory").addEventListener("change", () => { fillSubcats(); fillDetailFields(readDetails()); });
  $("prodImagePreviews").addEventListener("click", (e) => {
    const b = e.target.closest("[data-remove-img]");
    if (!b) return;
    images.splice(Number(b.getAttribute("data-remove-img")), 1);
    drawImages();
  });
  $("prodImageFiles").addEventListener("change", async (e) => {
    const files = Array.from(e.target.files || []);
    for (const f of files) {
      if (images.length >= 4) { showToast("Maximum 4 images per product.", "error"); break; }
      try { images.push(await compressImage(f, 800, 0.72)); } catch (ex) { showToast(ex.message, "error"); }
    }
    e.target.value = "";
    drawImages();
  });

  function readDetails() {
    return Array.from(document.querySelectorAll("#prodDetails input")).map((inp) => ({
      label: inp.getAttribute("data-label"), value: cleanText(inp.value, 120)
    })).filter((d) => d.value);
  }

  if (existing) {
    $("formHeading").textContent = "Edit Product";
    $("submitProductBtn").textContent = "Save Changes";
    $("prodTitle").value = existing.title;
    $("prodCategory").value = existing.category;
    $("prodPrice").value = existing.price;
    $("prodStock").value = existing.stock;
    $("prodReadyDays").value = existing.readyInDays;
    $("prodColors").value = ((existing.variations || {}).color || []).join(", ");
    $("prodSizes").value = ((existing.variations || {}).size || []).join(", ");
    $("prodTags").value = (existing.tags || []).join(", ");
    $("prodDescription").value = existing.description || "";
    $("prodIsBaking").checked = Boolean(existing.isBakingItem);
  }
  fillSubcats();
  if (existing && existing.subcategory) $("prodSubcategory").value = existing.subcategory;
  fillDetailFields(existing ? existing.details : []);
  drawImages();

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const list = (str, maxItems, maxLen) => String(str).split(",").map((s) => cleanText(s, maxLen)).filter(Boolean).slice(0, maxItems);
    const title = cleanText($("prodTitle").value, LIMITS.title);
    const category = $("prodCategory").value;
    const price = Number($("prodPrice").value);
    const stock = Number($("prodStock").value);
    const ready = Number($("prodReadyDays").value);
    const description = cleanText($("prodDescription").value, LIMITS.description);
    const errors = [];
    if (title.length < 3) errors.push("Title must be at least 3 characters.");
    if (!CATEGORIES.includes(category)) errors.push("Please choose a valid category.");
    if (!Validate.positiveInt(price, 50, 500000)) errors.push("Price must be a whole number between 50 and 500,000.");
    if (!Validate.positiveInt(stock, 0, 9999)) errors.push("Stock must be a whole number between 0 and 9999.");
    if (!Validate.positiveInt(ready, 1, 60)) errors.push("Ready-in days must be between 1 and 60.");
    if (description.length < 20) errors.push("Description must be at least 20 characters.");
    if (!images.length) errors.push("Please upload at least one product photo.");
    if ($("prodIsBaking").checked && !(seller && getDeliveryCharge(seller.shopId, "Lahore") !== null)) errors.push("Baking items are Lahore-only, so add Lahore to your delivery cities first (Shop Setup).");
    const dup = getProducts().some((p) => p.shopId === seller.shopId && p.id !== (existing && existing.id) && p.title.toLowerCase() === title.toLowerCase());
    if (dup) errors.push("You already have a product with this title.");

    const box = $("productFormAlert");
    if (errors.length) {
      box.innerHTML = `<div class="alert alert-error">${errors.map(esc).join("<br>")}</div>`;
      box.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    const data = {
      ...(existing || {}),
      id: existing ? existing.id : "p" + Date.now() + randomHex(2),
      shopId: seller.shopId, // hamesha apni shop
      title, category, subcategory: $("prodSubcategory").value, price, stock, images, description,
      variations: { color: list($("prodColors").value, 8, 20), size: list($("prodSizes").value, 8, 20) },
      readyInDays: ready, isBakingItem: $("prodIsBaking").checked,
      tags: list($("prodTags").value.toLowerCase(), 10, LIMITS.tag),
      details: readDetails(),
      sold: existing ? Number(existing.sold || 0) : 0,
      createdAt: existing && existing.createdAt ? existing.createdAt : new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    const all = getProducts();
    if (existing) all[all.findIndex((p) => p.id === existing.id)] = data;
    else all.push(data);
    if (saveProducts(all)) window.location.href = "seller-products.html";
  });
}

/* ---------- Incoming orders ---------- */
function initSellerOrdersPage(seller) {
  const container = document.getElementById("sellerOrdersContainer");
  if (!container) return;

  function renderOrders() {
    const mine = getOrders().filter((o) => o.shopId === seller.shopId)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    if (!mine.length) {
      container.innerHTML = `<div class="empty-state"><h3>No incoming orders yet</h3>
        <p class="muted">When buyers place orders for your shop, they will appear here so you can pack, ship, and add tracking details.</p></div>`;
      return;
    }
    container.innerHTML = mine.map((order) => {
      const t = order.tracking || {};
      const next = ORDER_FLOW[order.status] || [];
      const locked = !next.length;
      const statusOptions = [order.status, ...next].map((st) => `<option value="${esc(st)}" ${order.status === st ? "selected" : ""}>${esc(st)}</option>`).join("");
      const itemsHtml = (order.items || []).map((item) => {
        const vars = Object.entries(item.variation || {}).filter(([, v]) => v).map(([k, v]) => `${esc(k)}: ${esc(v)}`).join(", ");
        const notes = item.notes || {};
        return `<li>
          <span><strong>${esc(item.title)}</strong> &times; ${Number(item.qty)} ${vars ? `(${vars})` : ""}
            ${notes.custom ? `<br><small>Custom request: ${esc(notes.custom)}</small>` : ""}
            ${notes.gift ? `<br><small>Card note: ${esc(notes.gift)}</small>` : ""}</span>
          <span><strong>${formatPKR(item.price * item.qty)}</strong></span></li>`;
      }).join("");
      const a = order.address || {};
      return `
        <div class="order-card" data-order-id="${esc(order.id)}">
          <div class="order-top">
            <div>
              <h3>Order #${esc(order.id)}</h3>
              <p class="muted" style="margin:0; font-size:0.9rem;">
                Placed: ${esc(new Date(order.createdAt).toLocaleDateString("en-PK"))} &bull;
                Payment: <strong>${esc((order.paymentMethod || "cod").toUpperCase())}</strong> (${esc(order.paymentStatus || "pending")})</p>
              <p style="margin:0.35rem 0 0; font-size:0.9rem;"><strong>Deliver to:</strong> ${esc(a.street)}, ${esc(a.city)} &bull; Phone: ${esc(a.phone || "N/A")}</p>
              ${order.giftMessage ? `<p style="margin:0.35rem 0 0; font-size:0.9rem;"><strong>Gift note:</strong> ${esc(order.giftMessage)}</p>` : ""}
            </div>
            <div style="text-align:right;">
              <span class="badge ${order.status === "Delivered" ? "badge-stock" : order.status === "Cancelled" ? "badge-cancel" : "badge-gift"}">${esc(order.status)}</span>
              <div class="price" style="margin-top:0.35rem;">${formatPKR(order.total)}</div>
              <small class="muted">(Subtotal ${formatPKR(order.subtotal)} + Delivery ${formatPKR(order.deliveryCharge)})</small>
            </div>
          </div>
          <ul class="order-items-list">${itemsHtml}</ul>
          ${locked ? `<p class="muted" style="margin:.5rem 0 0;">This order is ${esc(order.status.toLowerCase())} and can no longer be changed.</p>` : `
          <div class="order-controls">
            <div class="field" style="margin-bottom:0;"><label>Order Status</label><select class="select order-status-select">${statusOptions}</select></div>
            <div class="field" style="margin-bottom:0;"><label>Courier Service</label><input class="input order-courier-input" maxlength="40" placeholder="e.g. TCS, Leopards" value="${esc(t.courier || "")}"></div>
            <div class="field" style="margin-bottom:0;"><label>Tracking Number</label><input class="input order-tracking-input" maxlength="40" placeholder="e.g. WP-98421" value="${esc(t.trackingNo || "")}"></div>
            <div class="field" style="margin-bottom:0;"><label>Note for Buyer</label><input class="input order-note-input" maxlength="200" placeholder="Optional dispatch note" value="${esc(t.note || "")}"></div>
            <div><button type="button" class="btn btn-matcha btn-sm save-order-btn" style="width:100%;">Update Order</button></div>
          </div>`}
        </div>`;
    }).join("");
  }

  container.addEventListener("click", (e) => {
    const btn = e.target.closest(".save-order-btn");
    if (!btn) return;
    const card = btn.closest(".order-card");
    const orderId = card.getAttribute("data-order-id");
    const all = getOrders();
    const idx = all.findIndex((o) => o.id === orderId && o.shopId === seller.shopId);
    if (idx === -1) return;
    const order = all[idx];
    const newStatus = card.querySelector(".order-status-select").value;
    const courier = cleanText(card.querySelector(".order-courier-input").value, 40);
    const trackingNo = cleanText(card.querySelector(".order-tracking-input").value, 40);
    const note = cleanText(card.querySelector(".order-note-input").value, 200);

    if (newStatus !== order.status && !(ORDER_FLOW[order.status] || []).includes(newStatus)) {
      showToast("That status change is not allowed.", "error");
      return;
    }
    if (newStatus === "Shipped" && (!courier || !trackingNo)) {
      showToast("Please add courier name and tracking number before marking as Shipped.", "error");
      return;
    }
    if (newStatus === "Cancelled") {
      if (!confirm("Cancel this order? Stock will be returned to your products.")) return;
      restockOrderItems(order);
    }
    order.status = newStatus;
    order.tracking = { courier, trackingNo, note };
    order.history = [...(order.history || []), { status: newStatus, at: new Date().toISOString(), by: "seller" }];
    if (newStatus === "Delivered" && order.paymentMethod === "cod") order.paymentStatus = "paid";
    all[idx] = order;
    saveOrders(all);
    showToast(`Order updated to ${newStatus}.`);
    renderOrders();
  });

  renderOrders();
}

/* ---------- Boot ---------- */
document.addEventListener("DOMContentLoaded", () => {
  const seller = requireSeller();
  if (!seller) return;
  const page = PATH_NOW.split("/").pop();
  renderSellerNav(page);
  if (page === "dashboard.html") initDashboardPage(seller);
  if (page === "shop-setup.html") initShopSetupPage(seller);
  if (page === "seller-products.html") initSellerProductsPage(seller);
  if (page === "product-form.html") initProductFormPage(seller);
  if (page === "seller-orders.html") initSellerOrdersPage(seller);
});
