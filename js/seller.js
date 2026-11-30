/* seller.js - Logic for Member 4 (Seller Dashboard, Shop Setup, Products CRUD, Incoming Orders) */

/* ---------- 1. Safe Storage Helpers (uses Team Guide Section 6 & 7 keys) ---------- */
if (typeof ORDER_STATUSES === "undefined") {
  window.ORDER_STATUSES = ["Placed", "Packed", "Shipped", "Delivered"];
}

if (typeof getCurrentUser === "undefined") {
  window.getCurrentUser = function () {
    return JSON.parse(localStorage.getItem("currentUser")) || null;
  };
}

if (typeof getShops === "undefined") {
  window.getShops = function () {
    const saved = localStorage.getItem("shops");
    return saved ? JSON.parse(saved) : [...SHOPS];
  };
}

if (typeof saveShops === "undefined") {
  window.saveShops = function (arr) {
    localStorage.setItem("shops", JSON.stringify(arr));
  };
}

if (typeof getSellerShop === "undefined") {
  window.getSellerShop = function (shopId) {
    return getShops().find(s => s.id === shopId);
  };
}

if (typeof getProducts === "undefined") {
  window.getProducts = function () {
    const saved = localStorage.getItem("products");
    return saved ? JSON.parse(saved) : [...PRODUCTS];
  };
}

if (typeof saveProducts === "undefined") {
  window.saveProducts = function (arr) {
    localStorage.setItem("products", JSON.stringify(arr));
  };
}

if (typeof getOrders === "undefined") {
  window.getOrders = function () {
    const saved = localStorage.getItem("orders");
    return saved ? JSON.parse(saved) : [...ORDERS];
  };
}

if (typeof saveOrders === "undefined") {
  window.saveOrders = function (arr) {
    localStorage.setItem("orders", JSON.stringify(arr));
  };
}

/* ---------- 2. Seller Auth Guard & Sub-Navbar ---------- */
function requireSeller() {
  const user = getCurrentUser();
  if (!user || user.role !== "seller") {
    window.location.href = "login.html";
    return null;
  }
  return user;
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
    .map(
      link =>
        `<a href="${link.href}" class="${link.href === activePage ? "active" : ""}">${link.label}</a>`
    )
    .join("");
}

/* ---------- 3. Page 1: Dashboard (dashboard.html) ---------- */
function initDashboardPage(seller) {
  const shop = getSellerShop(seller.shopId);
  const myProducts = getProducts().filter(p => p.shopId === seller.shopId);
  const myOrders = getOrders().filter(o => o.shopId === seller.shopId);
  const lowStockItems = myProducts.filter(p => Number(p.stock) <= 3);

  const shopNameEl = document.getElementById("dashShopName");
  if (shopNameEl) {
    shopNameEl.textContent = shop ? shop.name : "Your Shop";
  }

  const statOrders = document.getElementById("statTotalOrders");
  const statProducts = document.getElementById("statTotalProducts");
  const statLowStock = document.getElementById("statLowStock");

  if (statOrders) statOrders.textContent = myOrders.length;
  if (statProducts) statProducts.textContent = myProducts.length;
  if (statLowStock) statLowStock.textContent = lowStockItems.length;

  const lowStockList = document.getElementById("lowStockList");
  if (lowStockList) {
    if (lowStockItems.length === 0) {
      lowStockList.innerHTML = `<p class="muted">All your products have healthy stock levels (more than 3 left).</p>`;
    } else {
      lowStockList.innerHTML = `
        <ul class="order-items-list">
          ${lowStockItems
            .map(
              item => `
            <li>
              <span><strong>${item.title}</strong> (${item.category})</span>
              <span>
                <span class="badge badge-low">${item.stock} left</span>
                <a href="product-form.html?id=${item.id}" style="margin-left:0.6rem; font-weight:800;">Restock &rarr;</a>
              </span>
            </li>`
            )
            .join("")}
        </ul>`;
    }
  }
}

/* ---------- 4. Page 2: Shop Setup (shop-setup.html) ---------- */
function initShopSetupPage(seller) {
  const form = document.getElementById("shopSetupForm");
  if (!form) return;

  const shops = getShops();
  let shop = shops.find(s => s.id === seller.shopId);

  if (!shop) {
    shop = {
      id: seller.shopId || "s_" + Date.now(),
      name: seller.name + "'s Shop",
      city: CITIES[0],
      logo: "images/shops/s1.jpg",
      banner: "images/shops/s1-banner.jpg",
      about: "",
      deliveryCities: { Lahore: 150 }
    };
    shops.push(shop);
    saveShops(shops);
  }

  document.getElementById("shopName").value = shop.name || "";
  document.getElementById("shopBaseCity").value = shop.city || CITIES[0];
  document.getElementById("shopLogo").value = shop.logo || "";
  document.getElementById("shopBanner").value = shop.banner || "";
  document.getElementById("shopAbout").value = shop.about || "";

  const citiesContainer = document.getElementById("deliveryCitiesContainer");
  const activeCities = shop.deliveryCities || {};

  citiesContainer.innerHTML = CITIES.map(city => {
    const isChecked = Object.prototype.hasOwnProperty.call(activeCities, city);
    const fee = isChecked ? activeCities[city] : 200;
    return `
      <div class="city-charge-box">
        <label class="checkbox-row">
          <input type="checkbox" name="delivCity" value="${city}" ${isChecked ? "checked" : ""}>
          <span>${city}</span>
        </label>
        <div class="field" style="margin-bottom:0;">
          <label for="fee_${city}">Delivery Fee (PKR)</label>
          <input class="input" type="number" id="fee_${city}" min="0" step="10" value="${fee}">
        </div>
      </div>`;
  }).join("");

  form.addEventListener("submit", e => {
    e.preventDefault();
    const alertBox = document.getElementById("shopSetupAlert");

    const updatedDelivery = {};
    document.querySelectorAll('input[name="delivCity"]:checked').forEach(cb => {
      const city = cb.value;
      const feeVal = Number(document.getElementById(`fee_${city}`).value);
      updatedDelivery[city] = isNaN(feeVal) || feeVal < 0 ? 0 : feeVal;
    });

    if (Object.keys(updatedDelivery).length === 0) {
      alertBox.innerHTML = `<div class="alert alert-error">Please select at least one delivery city.</div>`;
      return;
    }

    const allShops = getShops();
    const idx = allShops.findIndex(s => s.id === shop.id);
    if (idx !== -1) {
      allShops[idx] = {
        ...allShops[idx],
        name: document.getElementById("shopName").value.trim(),
        city: document.getElementById("shopBaseCity").value,
        logo: document.getElementById("shopLogo").value.trim(),
        banner: document.getElementById("shopBanner").value.trim(),
        about: document.getElementById("shopAbout").value.trim(),
        deliveryCities: updatedDelivery
      };
      saveShops(allShops);
      alertBox.innerHTML = `<div class="alert alert-success">Shop settings saved successfully!</div>`;
    }
  });
}

/* ---------- 5. Page 3: My Products List (seller-products.html) ---------- */
function initSellerProductsPage(seller) {
  const tbody = document.getElementById("sellerProductsBody");
  if (!tbody) return;

  function renderTable() {
    const myProducts = getProducts().filter(p => p.shopId === seller.shopId);

    if (myProducts.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="6" style="text-align:center; padding:2rem;">
            You haven't added any products yet. <a href="product-form.html"><strong>Add your first product &rarr;</strong></a>
          </td>
        </tr>`;
      return;
    }

    tbody.innerHTML = myProducts
      .map(p => {
        const imgPath = p.images && p.images.length > 0 ? "../" + p.images[0] : "";
        const emoji = CATEGORY_EMOJI[p.category] || "🎁";
        const stockBadge =
          Number(p.stock) <= 3
            ? `<span class="badge badge-low">${p.stock} left (Low)</span>`
            : `<span class="badge badge-stock">${p.stock} in stock</span>`;

        return `
          <tr>
            <td>
              <div class="product-cell">
                <div class="table-thumb">
                  ${
                    imgPath
                      ? `<img src="${imgPath}" alt="${p.title}" onerror="this.style.display='none'; this.parentElement.textContent='${emoji}';">`
                      : emoji
                  }
                </div>
                <div>
                  <strong>${p.title}</strong>
                  <div class="muted" style="font-size:0.82rem;">Ready in ${p.readyInDays} day(s)${
          p.isBakingItem ? " • Baking (Lahore only)" : ""
        }</div>
                </div>
              </div>
            </td>
            <td><span class="badge badge-made">${p.category}</span></td>
            <td><strong>${formatPKR(p.price)}</strong></td>
            <td>${stockBadge}</td>
            <td>
              <div class="action-group">
                <a href="product-form.html?id=${p.id}" class="btn btn-outline btn-sm">Edit</a>
                <button type="button" class="btn btn-primary btn-sm" data-delete-id="${p.id}">Delete</button>
              </div>
            </td>
          </tr>`;
      })
      .join("");

    tbody.querySelectorAll("[data-delete-id]").forEach(btn => {
      btn.addEventListener("click", () => {
        const prodId = btn.getAttribute("data-delete-id");
        if (!confirm("Are you sure you want to delete this product?")) return;
        const remaining = getProducts().filter(item => item.id !== prodId);
        saveProducts(remaining);
        renderTable();
      });
    });
  }

  renderTable();
}

/* ---------- 6. Page 4: Add / Edit Product Form (product-form.html) ---------- */
function initProductFormPage(seller) {
  const form = document.getElementById("productForm");
  if (!form) return;

  const categorySelect = document.getElementById("prodCategory");
  categorySelect.innerHTML = CATEGORIES.map(
    cat => `<option value="${cat}">${CATEGORY_EMOJI[cat] || ""} ${cat}</option>`
  ).join("");

  const editId = new URLSearchParams(window.location.search).get("id");
  const allProducts = getProducts();
  const existingProduct = editId
    ? allProducts.find(p => p.id === editId && p.shopId === seller.shopId)
    : null;

  if (editId && !existingProduct) {
    alert("Product not found or does not belong to your shop.");
    window.location.href = "seller-products.html";
    return;
  }

  if (existingProduct) {
    document.getElementById("formHeading").textContent = "Edit Product";
    document.getElementById("submitProductBtn").textContent = "Save Changes";
    document.getElementById("prodTitle").value = existingProduct.title;
    document.getElementById("prodCategory").value = existingProduct.category;
    document.getElementById("prodPrice").value = existingProduct.price;
    document.getElementById("prodStock").value = existingProduct.stock;
    document.getElementById("prodReadyDays").value = existingProduct.readyInDays;
    document.getElementById("prodImage").value = (existingProduct.images || []).join(", ");
    document.getElementById("prodColors").value = (existingProduct.variations?.color || []).join(", ");
    document.getElementById("prodSizes").value = (existingProduct.variations?.size || []).join(", ");
    document.getElementById("prodTags").value = (existingProduct.tags || []).join(", ");
    document.getElementById("prodDescription").value = existingProduct.description || "";
    document.getElementById("prodIsBaking").checked = Boolean(existingProduct.isBakingItem);
  }

  form.addEventListener("submit", e => {
    e.preventDefault();

    const splitList = str =>
      str
        .split(",")
        .map(s => s.trim())
        .filter(Boolean);

    const imagesArr = splitList(document.getElementById("prodImage").value);
    const colorsArr = splitList(document.getElementById("prodColors").value);
    const sizesArr = splitList(document.getElementById("prodSizes").value);
    const tagsArr = splitList(document.getElementById("prodTags").value.toLowerCase());

    const productData = {
      id: existingProduct ? existingProduct.id : "p" + Date.now(),
      shopId: seller.shopId,
      title: document.getElementById("prodTitle").value.trim(),
      category: document.getElementById("prodCategory").value,
      price: Number(document.getElementById("prodPrice").value),
      stock: Number(document.getElementById("prodStock").value),
      images: imagesArr.length > 0 ? imagesArr : ["images/products/p1.jpg"],
      description: document.getElementById("prodDescription").value.trim(),
      variations: {
        color: colorsArr,
        size: sizesArr
      },
      readyInDays: Number(document.getElementById("prodReadyDays").value) || 2,
      isBakingItem: document.getElementById("prodIsBaking").checked,
      tags: tagsArr
    };

    const currentList = getProducts();
    if (existingProduct) {
      const idx = currentList.findIndex(p => p.id === existingProduct.id);
      if (idx !== -1) currentList[idx] = productData;
    } else {
      currentList.push(productData);
    }

    saveProducts(currentList);
    window.location.href = "seller-products.html";
  });
}

/* ---------- 7. Page 5: Incoming Orders (seller-orders.html) ---------- */
function initSellerOrdersPage(seller) {
  const container = document.getElementById("sellerOrdersContainer");
  if (!container) return;

  function renderOrders() {
    const myOrders = getOrders()
      .filter(o => o.shopId === seller.shopId)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    if (myOrders.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <h3>No incoming orders yet</h3>
          <p class="muted">When buyers place orders for your shop, they will appear here so you can pack, ship, and add tracking details.</p>
        </div>`;
      return;
    }

    container.innerHTML = myOrders
      .map(order => {
        const tracking = order.tracking || { courier: "", trackingNo: "", note: "" };
        const statusOptions = ORDER_STATUSES.map(
          st => `<option value="${st}" ${order.status === st ? "selected" : ""}>${st}</option>`
        ).join("");

        const itemsHtml = (order.items || [])
          .map(item => {
            const vars = item.variation
              ? Object.entries(item.variation)
                  .filter(([, v]) => v)
                  .map(([k, v]) => `${k}: ${v}`)
                  .join(", ")
              : "";
            return `
              <li>
                <span><strong>${item.title}</strong> &times; ${item.qty} ${vars ? `(${vars})` : ""}</span>
                <span><strong>${formatPKR(item.price * item.qty)}</strong></span>
              </li>`;
          })
          .join("");

        const addr = order.address || {};

        return `
          <div class="order-card" data-order-id="${order.id}">
            <div class="order-top">
              <div>
                <h3>Order #${order.id}</h3>
                <p class="muted" style="margin:0; font-size:0.9rem;">
                  Placed: ${new Date(order.createdAt).toLocaleDateString("en-PK")} &bull;
                  Payment: <strong>${(order.paymentMethod || "cod").toUpperCase()}</strong> (${order.paymentStatus || "pending"})
                </p>
                <p style="margin:0.35rem 0 0; font-size:0.9rem;">
                  <strong>Deliver to:</strong> ${addr.street || ""}, ${addr.city || ""} &bull; Phone: ${addr.phone || "N/A"}
                </p>
              </div>
              <div style="text-align:right;">
                <span class="badge ${order.status === "Delivered" ? "badge-stock" : "badge-gift"}">${order.status}</span>
                <div class="price" style="margin-top:0.35rem;">${formatPKR(order.total)}</div>
                <small class="muted">(Subtotal ${formatPKR(order.subtotal)} + Delivery ${formatPKR(order.deliveryCharge)})</small>
              </div>
            </div>

            <ul class="order-items-list">${itemsHtml}</ul>

            <div class="order-controls">
              <div class="field" style="margin-bottom:0;">
                <label>Order Status</label>
                <select class="select order-status-select">${statusOptions}</select>
              </div>
              <div class="field" style="margin-bottom:0;">
                <label>Courier Service</label>
                <input class="input order-courier-input" type="text" placeholder="e.g. TCS, Leopards, Rider" value="${tracking.courier || ""}">
              </div>
              <div class="field" style="margin-bottom:0;">
                <label>Tracking Number</label>
                <input class="input order-tracking-input" type="text" placeholder="e.g. WP-98421" value="${tracking.trackingNo || ""}">
              </div>
              <div class="field" style="margin-bottom:0;">
                <label>Note for Buyer</label>
                <input class="input order-note-input" type="text" placeholder="Optional dispatch note" value="${tracking.note || ""}">
              </div>
              <div>
                <button type="button" class="btn btn-matcha btn-sm save-order-btn" style="width:100%;">Update Order</button>
              </div>
            </div>
            <div class="order-feedback" style="margin-top:0.75rem;"></div>
          </div>`;
      })
      .join("");

    container.querySelectorAll(".save-order-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const card = btn.closest(".order-card");
        const orderId = card.getAttribute("data-order-id");
        const newStatus = card.querySelector(".order-status-select").value;
        const courier = card.querySelector(".order-courier-input").value.trim();
        const trackingNo = card.querySelector(".order-tracking-input").value.trim();
        const note = card.querySelector(".order-note-input").value.trim();

        const allOrders = getOrders();
        const idx = allOrders.findIndex(o => String(o.id) === String(orderId));
        if (idx !== -1) {
          allOrders[idx].status = newStatus;
          allOrders[idx].tracking = { courier, trackingNo, note };
          if (newStatus === "Delivered" && allOrders[idx].paymentMethod === "cod") {
            allOrders[idx].paymentStatus = "paid";
          }
          saveOrders(allOrders);
          renderOrders();
        }
      });
    });
  }

  renderOrders();
}

/* ---------- 8. Boot Active Seller Page ---------- */
document.addEventListener("DOMContentLoaded", () => {
  const seller = requireSeller();
  if (!seller) return;

  const page = window.location.pathname.split("/").pop();
  renderSellerNav(page);

  if (page === "dashboard.html") initDashboardPage(seller);
  if (page === "shop-setup.html") initShopSetupPage(seller);
  if (page === "seller-products.html") initSellerProductsPage(seller);
  if (page === "product-form.html") initProductFormPage(seller);
  if (page === "seller-orders.html") initSellerOrdersPage(seller);
});