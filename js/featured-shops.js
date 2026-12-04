/* featured-shops.js - Shop directory (Member 2). Har card seedha shop.html kholta hai. */
(function () {
  const grid = document.getElementById("shopsGrid");
  const pills = document.getElementById("quickCategoryPills");
  const search = document.getElementById("shopSearchInput");
  const count = document.getElementById("productsCountText");
  if (!grid) return;

  const params = new URLSearchParams(window.location.search);
  let activeCat = CATEGORIES.includes(params.get("category")) ? params.get("category") : "";

  function shopRows() {
    const prods = getVisibleProducts();
    return getVisibleShops().map((shop) => {
      const mine = prods.filter((p) => p.shopId === shop.id);
      const rs = mine.map((p) => getRating(p.id)).filter((r) => r.count);
      const n = rs.reduce((s, r) => s + r.count, 0);
      return {
        shop,
        cats: [...new Set(mine.map((p) => p.category))],
        count: mine.length,
        sold: mine.reduce((s, p) => s + getSoldCount(p.id), 0),
        avg: n ? Math.round((rs.reduce((s, r) => s + r.avg * r.count, 0) / n) * 10) / 10 : 0,
        reviews: n
      };
    });
  }

  function renderPills() {
    pills.innerHTML = [`<button type="button" class="p2-pill-btn ${!activeCat ? "active" : ""}" data-cat="">All Categories</button>`,
      ...CATEGORIES.map((c) => `<button type="button" class="p2-pill-btn ${activeCat === c ? "active" : ""}" data-cat="${esc(c)}">${esc(categoryEmoji(c))} ${esc(categoryLabel(c))}</button>`)].join("");
  }

  function render() {
    const q = cleanText(search ? search.value : "", 40).toLowerCase();
    const rows = shopRows()
      .filter((r) => !activeCat || r.cats.includes(activeCat))
      .filter((r) => !q || r.shop.name.toLowerCase().includes(q) || String(r.shop.city).toLowerCase().includes(q))
      .sort((a, b) => b.sold - a.sold);
    count.textContent = `Showing ${rows.length} ${rows.length === 1 ? "shop" : "shops"}`;
    if (!rows.length) { grid.innerHTML = `<div class="p2-empty-state">No shops found.</div>`; return; }
    grid.innerHTML = rows.map((r) => `
      <article class="shop-card">
        <div class="shop-card-body">
          <h2 class="shop-card-title">${esc(r.shop.name)}</h2>
          <div class="shop-card-city">📍 ${esc(r.shop.city || "Pakistan")}</div>
          <div class="rating-summary" style="font-size:.85rem;">${r.reviews ? `${starsHtml(r.avg, r.reviews)} ${r.avg}` : "New shop"} · ${r.sold} sold</div>
          <div class="shop-card-cats">${r.cats.map((c) => `<span class="shop-cat-tag">${esc(categoryEmoji(c))} ${esc(categoryLabel(c))}</span>`).join("")}</div>
          ${r.shop.about ? `<p class="shop-card-about">${esc(r.shop.about)}</p>` : ""}
          <div class="shop-card-meta">${r.count} ${r.count === 1 ? "product" : "products"}</div>
        </div>
        <a href="shop.html?id=${encodeURIComponent(r.shop.id)}" class="btn-primary shop-select-btn" style="text-align:center;text-decoration:none;">Visit Shop</a>
      </article>`).join("");
  }

  pills.addEventListener("click", (e) => {
    const b = e.target.closest("[data-cat]");
    if (!b) return;
    activeCat = b.getAttribute("data-cat");
    const url = new URL(window.location.href);
    if (activeCat) url.searchParams.set("category", activeCat); else url.searchParams.delete("category");
    window.history.replaceState({}, "", url);
    renderPills();
    render();
  });
  if (search) search.addEventListener("input", render);
  renderPills();
  render();
})();
