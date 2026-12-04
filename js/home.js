/* home.js - Home page (Member 2): search with suggestions, categories, best sellers, shops, top rated, recently viewed.
   FIX: pehle getProducts() home.js ke BAAD load hota tha, is liye shops/products khaali aate the. */
(function () {
  const $ = (id) => document.getElementById(id);

  /* ---------- Search with live suggestions ---------- */
  const input = $("homeSearchInput");
  const list = $("homeSuggest");
  const form = $("homeSearchForm");
  let activeIdx = -1;

  function suggestions(q) {
    const w = q.toLowerCase();
    const prods = getVisibleProducts()
      .filter((p) => p.title.toLowerCase().includes(w) || (p.tags || []).some((t) => t.startsWith(w)))
      .slice(0, 6)
      .map((p) => ({ href: `html/product.html?id=${encodeURIComponent(p.id)}`, label: p.title, hint: formatPKR(p.price) }));
    const shops = getVisibleShops().filter((s) => s.name.toLowerCase().includes(w)).slice(0, 2)
      .map((s) => ({ href: `html/shop.html?id=${encodeURIComponent(s.id)}`, label: s.name, hint: "Shop" }));
    const cats = CATEGORIES.filter((c) => categoryLabel(c).toLowerCase().includes(w)).slice(0, 2)
      .map((c) => ({ href: `html/featured-products.html?category=${encodeURIComponent(c)}`, label: `${categoryEmoji(c)} ${categoryLabel(c)}`, hint: "Category" }));
    return [...cats, ...shops, ...prods];
  }

  function closeList() {
    list.hidden = true;
    input.setAttribute("aria-expanded", "false");
    activeIdx = -1;
  }

  function renderList() {
    const q = cleanText(input.value, 60);
    if (q.length < 2) { closeList(); return; }
    const items = suggestions(q);
    list.innerHTML = items.length
      ? items.map((it, i) => `<li role="option" id="sug${i}"><a href="${esc(it.href)}"><span>${esc(it.label)}</span><small>${esc(it.hint)}</small></a></li>`).join("")
        + `<li role="option"><a href="html/featured-products.html?q=${encodeURIComponent(q)}"><span>See all results for “${esc(q)}”</span><small>↵</small></a></li>`
      : `<li><span class="none">No matches. Press Enter to search anyway.</span></li>`;
    list.hidden = false;
    input.setAttribute("aria-expanded", "true");
    activeIdx = -1;
  }

  if (input && list && form) {
    input.addEventListener("input", renderList);
    input.addEventListener("keydown", (e) => {
      const links = Array.from(list.querySelectorAll("a"));
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        if (!links.length) return;
        e.preventDefault();
        activeIdx = (activeIdx + (e.key === "ArrowDown" ? 1 : -1) + links.length) % links.length;
        links.forEach((a, i) => a.classList.toggle("is-active", i === activeIdx));
        input.setAttribute("aria-activedescendant", links[activeIdx].parentElement.id || "");
      } else if (e.key === "Enter" && activeIdx >= 0 && links[activeIdx]) {
        e.preventDefault();
        window.location.href = links[activeIdx].getAttribute("href");
      } else if (e.key === "Escape") {
        closeList();
      }
    });
    document.addEventListener("click", (e) => { if (!e.target.closest("#homeSearch")) closeList(); });
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const q = cleanText(input.value, 60);
      window.location.href = q ? `html/featured-products.html?q=${encodeURIComponent(q)}` : "html/featured-products.html";
    });
  }

  /* ---------- Categories + subcategories ---------- */
  const chips = $("homeCategoryChips");
  if (chips) {
    chips.innerHTML = CATEGORIES.map((c) =>
      `<a href="html/featured-products.html?category=${encodeURIComponent(c)}" class="p2-category-chip">${esc(categoryEmoji(c))} ${esc(categoryLabel(c))}</a>`).join("");
    const subRow = document.createElement("div");
    subRow.className = "home-subchips-row";
    subRow.setAttribute("aria-label", "Popular subcategories");
    subRow.innerHTML = CATEGORIES.flatMap((c) => CatalogDemo.getSubcategoriesForCategory(c).map((s) =>
      `<a class="p2-home-subchip" href="html/featured-products.html?category=${encodeURIComponent(c)}&sub=${encodeURIComponent(s.id)}"><span>${esc(s.emoji)}</span><span>${esc(s.name)}</span></a>`)).join("");
    chips.insertAdjacentElement("afterend", subRow);
  }

  /* ---------- Best sellers ---------- */
  const best = $("homeBestSellers");
  if (best) best.innerHTML = getBestSellers(4).map((p, i) => productCardHtml(p, { badge: `#${i + 1} Best seller`, showSold: true })).join("");

  /* ---------- Featured shops ---------- */
  const shopsEl = $("homeFeaturedShops");
  if (shopsEl) {
    const shops = getVisibleShops()
      .map((s) => ({ s, sold: getVisibleProducts().filter((p) => p.shopId === s.id).reduce((a, p) => a + getSoldCount(p.id), 0) }))
      .sort((a, b) => b.sold - a.sold).slice(0, 3).map((x) => x.s);
    shopsEl.innerHTML = shops.map((shop) => {
      const cats = [...new Set(getVisibleProducts().filter((p) => p.shopId === shop.id).map((p) => p.category))];
      return `
        <article class="p2-shop-card">
          <div>
            <h3>${esc(shop.name)}</h3>
            <span class="p2-shop-city">📍 ${esc(shop.city || "Pakistan")}</span>
            <div class="p2-shop-cat-chips">${cats.map((c) => `<a href="html/featured-products.html?category=${encodeURIComponent(c)}&shop=${encodeURIComponent(shop.id)}" class="p2-shop-cat-chip">${esc(categoryEmoji(c))} ${esc(categoryLabel(c))}</a>`).join("") || `<span class="p2-shop-cat-chip">✨ Handmade</span>`}</div>
            <p>${esc(shop.about || "")}</p>
          </div>
          <a href="html/shop.html?id=${encodeURIComponent(shop.id)}" class="btn-primary">Visit Shop</a>
        </article>`;
    }).join("");
  }

  /* ---------- Top rated ---------- */
  const topEl = $("homeFeaturedProducts");
  if (topEl) {
    const bestIds = new Set(getBestSellers(4).map((p) => p.id));
    const top = getVisibleProducts().filter((p) => !bestIds.has(p.id))
      .map((p) => ({ p, r: getRating(p.id) }))
      .sort((a, b) => (b.r.avg - a.r.avg) || (b.r.count - a.r.count))
      .slice(0, 4).map((x) => x.p);
    topEl.innerHTML = top.map((p) => productCardHtml(p)).join("");
  }

  /* ---------- Recently viewed ---------- */
  const recentIds = Store.get("recentlyViewed", []);
  const recent = (Array.isArray(recentIds) ? recentIds : []).map(getProduct).filter(isProductVisible).slice(0, 4);
  if (recent.length && $("homeRecent")) {
    $("homeRecent").innerHTML = recent.map((p) => productCardHtml(p)).join("");
    $("recentSection").hidden = false;
  }
})();
