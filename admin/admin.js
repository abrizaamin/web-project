/* admin.js - Admin panel: seller verification, shops, products, orders, buyers, reviews, settings.
   Sirf admin session se khulta hai (30 min idle timeout). Har output esc() se escape hota hai. */
(function () {
  const admin = getCurrentAdmin();
  if (!admin) { window.location.replace("index.html"); return; }

  const shell = document.getElementById("adminShell");
  const main = document.getElementById("adminMain");
  const dialog = document.getElementById("adminDialog");
  const dTitle = document.getElementById("adminDialogTitle");
  const dBody = document.getElementById("adminDialogBody");
  shell.hidden = false;
  document.getElementById("adminWho").textContent = `Signed in as ${admin.email}`;

  /* ---------- helpers ---------- */
  const fmtDate = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? "-" : d.toLocaleDateString("en-PK", { day: "numeric", month: "short", year: "numeric" }); };
  const pill = (s) => `<span class="pill pill-${esc(String(s).replace(/[^A-Za-z]/g, ""))}">${esc(s)}</span>`;
  const sellers = () => getUsers().filter((u) => u.role === "seller");
  const buyers = () => getUsers().filter((u) => u.role === "buyer");
  const ownerOf = (shopId) => getUsers().find((u) => u.role === "seller" && u.shopId === shopId) || null;
  function openDialog(title, html) {
    dTitle.textContent = title;
    dBody.innerHTML = html;
    if (typeof dialog.showModal === "function") dialog.showModal(); else dialog.setAttribute("open", "");
  }
  function closeDialog() { if (dialog.open) dialog.close(); }
  document.getElementById("adminDialogClose").addEventListener("click", closeDialog);
  dialog.addEventListener("click", (e) => { if (e.target === dialog) closeDialog(); });

  document.getElementById("adminLogout").addEventListener("click", () => {
    Store.remove("adminSession");
    window.location.replace("index.html");
  });

  // Session expire check (har minute)
  setInterval(() => {
    const s = Store.get("adminSession", null);
    if (!s || s.expiresAt < Date.now()) { Store.remove("adminSession"); window.location.replace("index.html"); }
  }, 60000);
  ["click", "keydown"].forEach((ev) => document.addEventListener(ev, () => getCurrentAdmin(), { passive: true }));

  /* ---------- seller actions ---------- */
  function approveSeller(userId) {
    const u = getUserById(userId);
    if (!u || u.role !== "seller") return;
    const p = u.sellerProfile || {};
    const shops = getShops();
    let shopId = u.shopId;
    const existing = shopId ? shops.find((s) => s.id === shopId) : null;
    if (existing) existing.status = "active";
    else {
      shopId = "s" + Date.now().toString(36) + randomHex(2);
      shops.push({
        id: shopId, ownerId: u.id, name: p.shopName || `${u.name}'s Shop`, city: CITIES.includes(p.shopCity) ? p.shopCity : CITIES[0],
        logo: "", banner: "", about: `Handmade ${categoryLabel(p.category || "").toLowerCase()} by ${p.shopName || u.name}.`,
        deliveryCities: { [CITIES.includes(p.shopCity) ? p.shopCity : CITIES[0]]: 150 }, status: "active", createdAt: new Date().toISOString()
      });
    }
    saveShops(shops);
    updateUser(userId, { sellerStatus: "approved", shopId, sellerProfile: { ...p, reviewedAt: new Date().toISOString(), reviewedBy: admin.email, rejectReason: "", suspendReason: "" } });
    showToast(`${p.shopName || u.name} approved. Shop is live.`);
  }
  function rejectSeller(userId, reason) {
    const u = getUserById(userId);
    if (!u) return;
    updateUser(userId, { sellerStatus: "rejected", sellerProfile: { ...(u.sellerProfile || {}), rejectReason: reason, reviewedAt: new Date().toISOString(), reviewedBy: admin.email } });
    showToast("Application rejected.");
  }
  function suspendSeller(userId, reason) {
    const u = getUserById(userId);
    if (!u) return;
    const shops = getShops();
    const s = shops.find((x) => x.id === u.shopId);
    if (s) { s.status = "suspended"; saveShops(shops); }
    updateUser(userId, { sellerStatus: "suspended", sellerProfile: { ...(u.sellerProfile || {}), suspendReason: reason } });
    showToast("Seller suspended. Their products are hidden.");
  }
  function reinstateSeller(userId) {
    const u = getUserById(userId);
    if (!u) return;
    const shops = getShops();
    const s = shops.find((x) => x.id === u.shopId);
    if (s) { s.status = "active"; saveShops(shops); }
    updateUser(userId, { sellerStatus: "approved", sellerProfile: { ...(u.sellerProfile || {}), suspendReason: "" } });
    showToast("Seller reinstated.");
  }

  function sellerChecks(u) {
    const p = u.sellerProfile || {};
    const others = getUsers().filter((x) => x.id !== u.id);
    const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z]/g, "");
    return [
      [Validate.cnic(p.cnic), "CNIC number format is valid"],
      [!others.some((x) => x.sellerProfile && Validate.normalizeCnic(x.sellerProfile.cnic) === Validate.normalizeCnic(p.cnic)), "CNIC is not used by another seller"],
      [!p.dob || Validate.ageAtLeast(p.dob, 18), "Seller is 18 or older"],
      [Validate.phone(p.phone || u.phone), "Mobile number format is valid"],
      [Validate.iban(p.iban), "IBAN checksum is valid"],
      [norm(p.accountTitle) && (norm(p.accountTitle).includes(norm(u.name)) || norm(u.name).includes(norm(p.accountTitle))), "Bank account title matches seller name"],
      [Boolean(safeImg(p.cnicFront) && safeImg(p.cnicBack)), "CNIC front and back photos uploaded"]
    ];
  }

  function openSellerDialog(userId) {
    const u = getUserById(userId);
    if (!u) return;
    const p = u.sellerProfile || {};
    const rows = [
      ["Status", pill(u.sellerStatus || "pending")], ["Full name", esc(u.name)], ["Email", esc(u.email)], ["Mobile", esc(p.phone || u.phone)],
      ["CNIC", esc(p.cnic)], ["Date of birth", esc(p.dob || "-")], ["Shop name", esc(p.shopName)], ["Main category", esc(categoryLabel(p.category))],
      ["Business type", esc(p.businessType === "company" ? `Registered business (NTN ${p.ntn})` : "Individual")], ["City", esc(p.shopCity)],
      ["Pickup address", esc(p.pickupAddress)], ["Bank", esc(p.bankName)], ["Account title", esc(p.accountTitle)], ["IBAN", esc(p.iban)],
      ["Submitted", esc(fmtDate(p.submittedAt))], ["Reviewed", esc(p.reviewedAt ? `${fmtDate(p.reviewedAt)} by ${p.reviewedBy || "admin"}` : "-")]
    ];
    if (p.rejectReason) rows.push(["Reject reason", esc(p.rejectReason)]);
    if (p.suspendReason) rows.push(["Suspend reason", esc(p.suspendReason)]);
    const front = safeImg(p.cnicFront), back = safeImg(p.cnicBack);
    const status = u.sellerStatus || "pending";

    openDialog(`Seller: ${p.shopName || u.name}`, `
      <div class="hint-box">Compare the CNIC photo name and number with the form. Approve only if everything matches.</div>
      <h3>Automatic checks</h3>
      <ul class="check-list">${sellerChecks(u).map(([ok, label]) => `<li class="${ok ? "ok" : "bad"}">${ok ? "✔" : "✘"} ${esc(label)}</li>`).join("")}</ul>
      <table class="detail-table"><tbody>${rows.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${v}</td></tr>`).join("")}</tbody></table>
      <div class="doc-grid">
        <figure>${front ? `<img src="${esc(front)}" alt="CNIC front">` : "<p>Not uploaded</p>"}<figcaption>CNIC front</figcaption></figure>
        <figure>${back ? `<img src="${esc(back)}" alt="CNIC back">` : "<p>Not uploaded</p>"}<figcaption>CNIC back</figcaption></figure>
      </div>
      <div class="field"><label for="reasonInput">Reason (required to reject or suspend, seller will see it)</label>
        <textarea class="textarea" id="reasonInput" maxlength="200" style="min-height:70px;"></textarea></div>
      <p class="field-error" id="reasonErr"></p>
      <div class="dialog-actions">
        ${status === "pending" || status === "rejected" ? `<button type="button" class="btn btn-matcha" data-dlg="approve">Approve &amp; open shop</button>` : ""}
        ${status === "pending" ? `<button type="button" class="btn btn-danger" data-dlg="reject">Reject</button>` : ""}
        ${status === "approved" ? `<button type="button" class="btn btn-danger" data-dlg="suspend">Suspend seller</button>` : ""}
        ${status === "suspended" ? `<button type="button" class="btn btn-matcha" data-dlg="reinstate">Reinstate</button>` : ""}
      </div>`);

    dBody.querySelectorAll("[data-dlg]").forEach((b) => b.addEventListener("click", () => {
      const act = b.getAttribute("data-dlg");
      const reason = cleanText(document.getElementById("reasonInput").value, 200);
      if ((act === "reject" || act === "suspend") && reason.length < 5) { document.getElementById("reasonErr").textContent = "Please write a clear reason."; return; }
      if (act === "approve") approveSeller(u.id);
      if (act === "reject") rejectSeller(u.id, reason);
      if (act === "suspend") suspendSeller(u.id, reason);
      if (act === "reinstate") reinstateSeller(u.id);
      closeDialog();
      route();
    }));
  }

  /* ---------- views ---------- */
  const views = {};

  views.overview = () => {
    const orders = getOrders();
    const live = orders.filter((o) => o.status !== "Cancelled");
    const gmv = live.reduce((s, o) => s + Number(o.total || 0), 0);
    const pending = sellers().filter((u) => u.sellerStatus === "pending");
    const low = getProducts().filter((p) => Number(p.stock) <= 3);
    main.innerHTML = `
      <h1>Overview</h1>
      <p class="muted">A quick look at how the marketplace is doing.</p>
      <div class="kpi-grid">
        <div class="kpi"><span>Total sales (excl. cancelled)</span><strong>${formatPKR(gmv)}</strong></div>
        <div class="kpi"><span>Orders</span><strong>${orders.length}</strong></div>
        <div class="kpi ${pending.length ? "warn" : ""}"><span>Pending sellers</span><strong>${pending.length}</strong></div>
        <div class="kpi"><span>Active shops</span><strong>${getVisibleShops().length}</strong></div>
        <div class="kpi"><span>Live products</span><strong>${getVisibleProducts().length}</strong></div>
        <div class="kpi"><span>Buyers</span><strong>${buyers().length}</strong></div>
        <div class="kpi ${low.length ? "warn" : ""}"><span>Low stock items</span><strong>${low.length}</strong></div>
        <div class="kpi"><span>Reviews</span><strong>${getAllReviews().length}</strong></div>
      </div>
      <div class="admin-card">
        <h2 style="font-size:1.4rem;">Seller applications waiting</h2>
        ${pending.length ? `<ul>${pending.map((u) => `<li><button type="button" class="btn btn-outline btn-xs" data-open-seller="${esc(u.id)}">Review</button> ${esc((u.sellerProfile || {}).shopName)} — ${esc(u.name)} (${esc(fmtDate((u.sellerProfile || {}).submittedAt))})</li>`).join("")}</ul>` : `<p class="muted">No pending applications. 🎉</p>`}
      </div>
      <div class="admin-card">
        <h2 style="font-size:1.4rem;">Latest orders</h2>
        ${ordersTable(orders.slice().sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, 6))}
      </div>`;
  };

  views.sellers = () => {
    main.innerHTML = `
      <h1>Seller Applications</h1>
      <p class="muted">Verify CNIC and bank details before a shop goes live.</p>
      <div class="admin-toolbar">
        <select class="select" id="sellerFilter" aria-label="Status filter">
          <option value="pending">Pending</option><option value="approved">Approved</option>
          <option value="rejected">Rejected</option><option value="suspended">Suspended</option><option value="">All</option>
        </select>
        <input class="input" id="sellerSearch" type="search" placeholder="Search name, shop, email" maxlength="40">
      </div>
      <div class="admin-card table-scroll" id="sellerTable"></div>`;
    const draw = () => {
      const f = document.getElementById("sellerFilter").value;
      const q = cleanText(document.getElementById("sellerSearch").value, 40).toLowerCase();
      const list = sellers().filter((u) => (!f || (u.sellerStatus || "pending") === f))
        .filter((u) => !q || [u.name, u.email, (u.sellerProfile || {}).shopName].some((x) => String(x || "").toLowerCase().includes(q)))
        .sort((a, b) => String((b.sellerProfile || {}).submittedAt).localeCompare(String((a.sellerProfile || {}).submittedAt)));
      document.getElementById("sellerTable").innerHTML = `
        <table class="admin-table"><thead><tr><th>Seller</th><th>Shop</th><th>City</th><th>CNIC</th><th>Submitted</th><th>Status</th><th></th></tr></thead>
        <tbody>${list.length ? list.map((u) => {
          const p = u.sellerProfile || {};
          return `<tr><td><strong>${esc(u.name)}</strong><br><small>${esc(u.email)}</small></td><td>${esc(p.shopName || "-")}</td><td>${esc(p.shopCity || "-")}</td>
            <td>${esc(maskCnic(p.cnic))}</td><td>${esc(fmtDate(p.submittedAt))}</td><td>${pill(u.sellerStatus || "pending")}</td>
            <td><button type="button" class="btn btn-ai btn-xs" data-open-seller="${esc(u.id)}">Review</button></td></tr>`;
        }).join("") : `<tr><td colspan="7" class="empty-row">No sellers in this list.</td></tr>`}</tbody></table>`;
    };
    document.getElementById("sellerFilter").addEventListener("change", draw);
    document.getElementById("sellerSearch").addEventListener("input", draw);
    draw();
  };

  views.shops = () => {
    const prods = getProducts();
    const shops = getShops();
    main.innerHTML = `
      <h1>Shops</h1>
      <div class="admin-card table-scroll">
        <table class="admin-table"><thead><tr><th>Shop</th><th>Owner</th><th>City</th><th>Products</th><th>Status</th><th></th></tr></thead>
        <tbody>${shops.map((s) => {
          const o = ownerOf(s.id);
          const st = s.status || "active";
          return `<tr><td><strong>${esc(s.name)}</strong></td><td>${o ? `${esc(o.name)}<br><small>${esc(o.email)}</small>` : "<small>Demo shop</small>"}</td>
            <td>${esc(s.city)}</td><td>${prods.filter((p) => p.shopId === s.id).length}</td><td>${pill(st)}</td>
            <td class="row-actions">
              <a class="btn btn-outline" href="../html/shop.html?id=${encodeURIComponent(s.id)}" target="_blank" rel="noopener">View</a>
              ${st === "active" ? `<button type="button" class="btn btn-danger" data-shop-suspend="${esc(s.id)}">Suspend</button>` : `<button type="button" class="btn btn-matcha" data-shop-activate="${esc(s.id)}">Activate</button>`}
            </td></tr>`;
        }).join("")}</tbody></table>
      </div>`;
  };

  views.products = () => {
    main.innerHTML = `
      <h1>Products</h1>
      <div class="admin-toolbar">
        <input class="input" id="prodSearch" type="search" placeholder="Search title or shop" maxlength="40">
        <select class="select" id="prodCat" aria-label="Category"><option value="">All categories</option>${CATEGORIES.map((c) => `<option value="${esc(c)}">${esc(categoryLabel(c))}</option>`).join("")}</select>
      </div>
      <div class="admin-card table-scroll" id="prodTable"></div>`;
    const draw = () => {
      const q = cleanText(document.getElementById("prodSearch").value, 40).toLowerCase();
      const c = document.getElementById("prodCat").value;
      const list = getProducts().filter((p) => !c || p.category === c)
        .filter((p) => !q || p.title.toLowerCase().includes(q) || String((getShop(p.shopId) || {}).name).toLowerCase().includes(q));
      document.getElementById("prodTable").innerHTML = `
        <table class="admin-table"><thead><tr><th>Product</th><th>Shop</th><th>Price</th><th>Stock</th><th>Sold</th><th>Status</th><th></th></tr></thead>
        <tbody>${list.length ? list.map((p) => `<tr>
          <td><strong>${esc(p.title)}</strong><br><small>${esc(categoryLabel(p.category))}</small></td>
          <td>${esc((getShop(p.shopId) || {}).name || "-")}</td><td>${formatPKR(p.price)}</td><td>${Number(p.stock)}</td><td>${getSoldCount(p.id)}</td>
          <td>${p.hidden ? pill("hidden") : pill("active")}</td>
          <td class="row-actions">
            <a class="btn btn-outline" href="../html/product.html?id=${encodeURIComponent(p.id)}" target="_blank" rel="noopener">View</a>
            <button type="button" class="btn ${p.hidden ? "btn-matcha" : "btn-outline"}" data-prod-toggle="${esc(p.id)}">${p.hidden ? "Unhide" : "Hide"}</button>
            <button type="button" class="btn btn-danger" data-prod-delete="${esc(p.id)}">Delete</button>
          </td></tr>`).join("") : `<tr><td colspan="7" class="empty-row">No products.</td></tr>`}</tbody></table>`;
    };
    document.getElementById("prodSearch").addEventListener("input", draw);
    document.getElementById("prodCat").addEventListener("change", draw);
    draw();
  };

  function ordersTable(list) {
    return `<div class="table-scroll"><table class="admin-table"><thead><tr><th>Order</th><th>Date</th><th>Buyer</th><th>Shop</th><th>Total</th><th>Status</th><th></th></tr></thead>
      <tbody>${list.length ? list.map((o) => {
        const b = getUserById(o.userId);
        return `<tr><td><strong>${esc(o.id)}</strong></td><td>${esc(fmtDate(o.createdAt))}</td><td>${esc(b ? b.name : "-")}</td>
          <td>${esc((getShop(o.shopId) || {}).name || "-")}</td><td>${formatPKR(o.total)}</td><td>${pill(o.status)}</td>
          <td><button type="button" class="btn btn-outline btn-xs" data-order-view="${esc(o.id)}">View</button></td></tr>`;
      }).join("") : `<tr><td colspan="7" class="empty-row">No orders yet.</td></tr>`}</tbody></table></div>`;
  }

  views.orders = () => {
    main.innerHTML = `
      <h1>Orders</h1>
      <div class="admin-toolbar">
        <select class="select" id="orderFilter" aria-label="Status"><option value="">All statuses</option>${[...ORDER_STATUSES, "Cancelled"].map((s) => `<option value="${esc(s)}">${esc(s)}</option>`).join("")}</select>
        <input class="input" id="orderSearch" type="search" placeholder="Search order #" maxlength="40">
      </div>
      <div class="admin-card" id="orderTable"></div>`;
    const draw = () => {
      const f = document.getElementById("orderFilter").value;
      const q = cleanText(document.getElementById("orderSearch").value, 40).toLowerCase();
      const list = getOrders().filter((o) => (!f || o.status === f) && (!q || o.id.toLowerCase().includes(q)))
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
      document.getElementById("orderTable").innerHTML = ordersTable(list);
    };
    document.getElementById("orderFilter").addEventListener("change", draw);
    document.getElementById("orderSearch").addEventListener("input", draw);
    draw();
  };

  function openOrderDialog(id) {
    const o = getOrders().find((x) => x.id === id);
    if (!o) return;
    const b = getUserById(o.userId);
    const a = o.address || {};
    openDialog(`Order ${o.id}`, `
      <table class="detail-table"><tbody>
        <tr><th>Status</th><td>${pill(o.status)}</td></tr>
        <tr><th>Buyer</th><td>${esc(b ? `${b.name} (${b.email})` : "-")}</td></tr>
        <tr><th>Shop</th><td>${esc((getShop(o.shopId) || {}).name || "-")}</td></tr>
        <tr><th>Address</th><td>${esc(a.street)}, ${esc(a.city)} · ${esc(a.phone)}</td></tr>
        <tr><th>Payment</th><td>${esc(String(o.paymentMethod).toUpperCase())} (${esc(o.paymentStatus)})</td></tr>
        <tr><th>Courier</th><td>${esc((o.tracking || {}).courier || "-")} ${esc((o.tracking || {}).trackingNo || "")}</td></tr>
        <tr><th>Total</th><td>${formatPKR(o.subtotal)} + ${formatPKR(o.deliveryCharge)} delivery = <strong>${formatPKR(o.total)}</strong></td></tr>
      </tbody></table>
      <h3>Items</h3>
      <ul>${(o.items || []).map((i) => `<li>${esc(i.title)} × ${Number(i.qty)} — ${formatPKR(i.price * i.qty)}</li>`).join("")}</ul>
      ${["Placed", "Packed", "Shipped"].includes(o.status) ? `<div class="dialog-actions"><button type="button" class="btn btn-danger" id="adminCancelOrder">Cancel order (dispute)</button></div>` : ""}`);
    const btn = document.getElementById("adminCancelOrder");
    if (btn) btn.addEventListener("click", () => {
      if (!confirm("Cancel this order and return stock?")) return;
      const all = getOrders();
      const ord = all.find((x) => x.id === id);
      ord.status = "Cancelled";
      ord.history = [...(ord.history || []), { status: "Cancelled", at: new Date().toISOString(), by: "admin" }];
      saveOrders(all);
      restockOrderItems(ord);
      closeDialog();
      showToast("Order cancelled.");
      route();
    });
  }

  views.users = () => {
    const orders = getOrders();
    main.innerHTML = `
      <h1>Buyers</h1>
      <div class="admin-card table-scroll">
        <table class="admin-table"><thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Joined</th><th>Orders</th><th>Status</th><th></th></tr></thead>
        <tbody>${buyers().map((u) => `<tr><td><strong>${esc(u.name)}</strong></td><td>${esc(u.email)}</td><td>${esc(u.phone || "-")}</td>
          <td>${esc(fmtDate(u.createdAt))}</td><td>${orders.filter((o) => o.userId === u.id).length}</td><td>${pill(u.status || "active")}</td>
          <td>${u.status === "blocked" ? `<button type="button" class="btn btn-matcha btn-xs" data-user-toggle="${esc(u.id)}">Unblock</button>` : `<button type="button" class="btn btn-danger btn-xs" data-user-toggle="${esc(u.id)}">Block</button>`}</td></tr>`).join("") || `<tr><td colspan="7" class="empty-row">No buyers yet.</td></tr>`}</tbody></table>
      </div>`;
  };

  views.reviews = () => {
    const list = getAllReviews().slice().sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    main.innerHTML = `
      <h1>Reviews</h1>
      <p class="muted">Hide reviews that are abusive, fake or share personal info.</p>
      <div class="admin-card table-scroll">
        <table class="admin-table"><thead><tr><th>Product</th><th>By</th><th>Rating</th><th>Review</th><th>Date</th><th>Status</th><th></th></tr></thead>
        <tbody>${list.map((r) => `<tr><td>${esc((getProduct(r.productId) || {}).title || r.productId)}</td><td>${esc(r.userName)}</td><td>${"★".repeat(Number(r.rating) || 0)}</td>
          <td style="max-width:320px;">${esc(String(r.text).slice(0, 160))}</td><td>${esc(fmtDate(r.createdAt))}</td><td>${r.hidden ? pill("hidden") : pill("active")}</td>
          <td class="row-actions"><button type="button" class="btn btn-outline" data-review-toggle="${esc(r.id)}">${r.hidden ? "Unhide" : "Hide"}</button>
            <button type="button" class="btn btn-danger" data-review-delete="${esc(r.id)}">Delete</button></td></tr>`).join("") || `<tr><td colspan="7" class="empty-row">No reviews.</td></tr>`}</tbody></table>
      </div>`;
  };

  views.settings = (forced) => {
    main.innerHTML = `
      <h1>${forced ? "Set a new admin password" : "Settings"}</h1>
      ${forced ? `<div class="hint-box"><strong>First login:</strong> the default password is public in the code, so you must set your own password before continuing.</div>` : ""}
      <div class="admin-card" style="max-width:520px;">
        <h2 style="font-size:1.3rem;">Change password</h2>
        <form id="adminPwForm" novalidate>
          ${forced ? "" : `<div class="field"><label for="apCur">Current password</label><input class="input" type="password" id="apCur" maxlength="64" autocomplete="current-password"></div>`}
          <div class="field"><label for="apNew">New password</label><input class="input" type="password" id="apNew" maxlength="64" autocomplete="new-password">
            <small class="muted">12+ characters with capital, small letter, number and symbol.</small></div>
          <div class="field"><label for="apConf">Confirm new password</label><input class="input" type="password" id="apConf" maxlength="64" autocomplete="new-password"></div>
          <button type="submit" class="btn btn-ai">Save password</button>
          <p class="field-error" id="apMsg" role="alert"></p>
        </form>
      </div>
      ${forced ? "" : `
      <div class="admin-card" style="max-width:520px;">
        <h2 style="font-size:1.3rem;">Reset demo data</h2>
        <p class="muted">Deletes all users, orders, products changes, reviews and carts from this browser and restores the original demo data. Your admin password is kept.</p>
        <button type="button" class="btn btn-danger" id="resetDemo">Reset demo data</button>
      </div>`}`;

    document.getElementById("adminPwForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const msg = document.getElementById("apMsg");
      const nw = document.getElementById("apNew").value;
      const issues = Validate.passwordIssues(nw);
      if (nw.length < 12) issues.unshift("at least 12 characters");
      if (issues.length) { msg.textContent = `Password needs ${[...new Set(issues)].join(", ")}.`; return; }
      if (nw !== document.getElementById("apConf").value) { msg.textContent = "Passwords do not match."; return; }
      const list = getAdmins();
      const me = list.find((x) => x.id === admin.id);
      if (!forced && !(await verifyPassword(me, document.getElementById("apCur").value))) { msg.textContent = "Current password is wrong."; return; }
      if (await verifyPassword(me, nw)) { msg.textContent = "New password must be different."; return; }
      Object.assign(me, await makeCredentials(nw), { mustChangePassword: false });
      saveAdmins(list);
      showToast("Admin password updated.");
      if (forced) { window.location.hash = "#overview"; window.location.reload(); } else e.target.reset();
    });

    const reset = document.getElementById("resetDemo");
    if (reset) reset.addEventListener("click", () => {
      if (!confirm("Reset ALL demo data in this browser? This cannot be undone.")) return;
      Object.keys(localStorage).forEach((k) => { if (k !== "admins" && k !== "adminSession") localStorage.removeItem(k); });
      showToast("Demo data reset.");
      setTimeout(() => window.location.reload(), 600);
    });
  };

  /* ---------- global click actions ---------- */
  main.addEventListener("click", (e) => {
    const t = e.target.closest("button");
    if (!t) return;
    const d = t.dataset;
    if (d.openSeller) openSellerDialog(d.openSeller);
    if (d.orderView) openOrderDialog(d.orderView);
    if (d.shopSuspend || d.shopActivate) {
      const id = d.shopSuspend || d.shopActivate;
      const owner = ownerOf(id);
      if (d.shopSuspend) {
        const reason = cleanText(prompt("Reason for suspension (seller will see this):") || "", 200);
        if (reason.length < 5) { showToast("Suspension cancelled: reason required.", "error"); return; }
        if (owner) suspendSeller(owner.id, reason);
        else { const s = getShops(); s.find((x) => x.id === id).status = "suspended"; saveShops(s); showToast("Shop suspended."); }
      } else if (owner) reinstateSeller(owner.id);
      else { const s = getShops(); s.find((x) => x.id === id).status = "active"; saveShops(s); showToast("Shop activated."); }
      route();
    }
    if (d.prodToggle) {
      const all = getProducts();
      const p = all.find((x) => x.id === d.prodToggle);
      if (p) { p.hidden = !p.hidden; saveProducts(all); showToast(p.hidden ? "Product hidden from buyers." : "Product visible again."); route(); }
    }
    if (d.prodDelete) {
      const p = getProduct(d.prodDelete);
      if (p && confirm(`Permanently delete "${p.title}"?`)) { saveProducts(getProducts().filter((x) => x.id !== p.id)); showToast("Product deleted."); route(); }
    }
    if (d.userToggle) {
      const u = getUserById(d.userToggle);
      if (u && u.role === "buyer") {
        const block = u.status !== "blocked";
        if (block && !confirm(`Block ${u.name}? They will not be able to log in.`)) return;
        updateUser(u.id, { status: block ? "blocked" : "active" });
        showToast(block ? "Buyer blocked." : "Buyer unblocked.");
        route();
      }
    }
    if (d.reviewToggle) {
      const all = getAllReviews();
      const r = all.find((x) => x.id === d.reviewToggle);
      if (r) { r.hidden = !r.hidden; saveAllReviews(all); route(); }
    }
    if (d.reviewDelete && confirm("Delete this review permanently?")) {
      saveAllReviews(getAllReviews().filter((x) => x.id !== d.reviewDelete));
      route();
    }
  });

  /* ---------- router ---------- */
  function route() {
    const pend = sellers().filter((u) => u.sellerStatus === "pending").length;
    document.getElementById("pendingBadge").textContent = pend ? String(pend) : "";
    const me = getAdmins().find((x) => x.id === admin.id);
    if (me && me.mustChangePassword) {
      document.getElementById("adminNav").querySelectorAll("a").forEach((a) => a.classList.remove("active"));
      views.settings(true);
      return;
    }
    const view = (window.location.hash || "#overview").slice(1);
    const fn = views[view] || views.overview;
    document.querySelectorAll("#adminNav a").forEach((a) => a.classList.toggle("active", a.getAttribute("data-view") === (views[view] ? view : "overview")));
    fn();
    main.focus({ preventScroll: true });
  }
  window.addEventListener("hashchange", route);
  route();
})();
