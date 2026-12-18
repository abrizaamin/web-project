/* featured-products.js - Catalog with search, filters & sorting (Member 2)
   URL params supported: ?q= &category= &sub= &shop= &min= &max= &city= &rating= &stock=1 &sort= */
(function () {
  const $ = (id) => document.getElementById(id);
  const grid = $("featuredProductsGrid");
  if (!grid) return;

  const el = {
    q: $("fpKeywordInput"), category: $("fpCategorySelect"), sub: $("fpSubcategorySelect"), shop: $("fpShopSelect"),
    min: $("fpMinPrice"), max: $("fpMaxPrice"), city: $("fpCitySelect"), rating: $("fpRatingSelect"),
    stock: $("fpInStock"), sort: $("fpSortSelect")
  };

  // Static options
  el.category.innerHTML = `<option value="">All Categories</option>` +
    CATEGORIES.map((c) => `<option value="${esc(c)}">${esc(categoryEmoji(c))} ${esc(categoryLabel(c))}</option>`).join("");
  el.city.innerHTML = `<option value="">Any City</option>` + CITIES.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join("");
  el.shop.innerHTML = `<option value="">All Shops</option>` +
    getVisibleShops().map((s) => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join("");

  function fillSubcategories() {
    const subs = el.category.value ? CatalogDemo.getSubcategoriesForCategory(el.category.value) : [];
    const prev = el.sub.value;
    el.sub.innerHTML = `<option value="">All Subcategories</option>` + subs.map((s) => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join("");
    el.sub.disabled = !subs.length;
    if (subs.some((s) => s.id === prev)) el.sub.value = prev;
  }

  function setSelect(select, value) {
    if (Array.from(select.options).some((o) => o.value === value)) select.value = value;
  }

  // URL -> controls
  const params = new URLSearchParams(window.location.search);
  el.q.value = cleanText(params.get("q") || "", 60);
  setSelect(el.category, slugify(params.get("category") || ""));
  fillSubcategories();
  setSelect(el.sub, params.get("sub") || "");
  setSelect(el.shop, params.get("shop") || "");
  if (/^\d+$/.test(params.get("min") || "")) el.min.value = params.get("min");
  if (/^\d+$/.test(params.get("max") || "")) el.max.value = params.get("max");
  setSelect(el.city, params.get("city") || "");
  setSelect(el.rating, params.get("rating") || "");
  el.stock.checked = params.get("stock") === "1";
  setSelect(el.sort, params.get("sort") || "relevance");

  function syncUrl(state) {
    const url = new URL(window.location.href);
    url.search = "";
    Object.entries(state).forEach(([k, v]) => { if (v !== "" && v !== false && v !== null) url.searchParams.set(k, v === true ? "1" : v); });
    if (state.sort === "relevance") url.searchParams.delete("sort");
    window.history.replaceState({}, "", url);
  }

  function readState() {
    const n = (v) => (v === "" || Number.isNaN(Number(v)) ? "" : String(Math.max(0, Math.floor(Number(v)))));
    return {
      q: cleanText(el.q.value, 60), category: el.category.value, sub: el.sub.value, shop: el.shop.value,
      min: n(el.min.value), max: n(el.max.value), city: el.city.value, rating: el.rating.value,
      stock: el.stock.checked, sort: el.sort.value
    };
  }

  // Search scoring: title > tags > category/shop > description
  function relevance(p, words) {
    if (!words.length) return 0;
    const title = p.title.toLowerCase();
    const tags = (p.tags || []).join(" ").toLowerCase();
    const shop = (getShop(p.shopId) || {}).name || "";
    const other = `${categoryLabel(p.category)} ${p.category} ${shop} ${p.subcategory || ""}`.toLowerCase();
    const desc = String(p.description || "").toLowerCase();
    let score = 0;
    for (const w of words) {
      let s = 0;
      if (title.includes(w)) s = title.split(/\s+/).some((t) => t.startsWith(w)) ? 6 : 4;
      else if (tags.includes(w)) s = 3;
      else if (other.includes(w)) s = 2;
      else if (desc.includes(w)) s = 1;
      if (!s) return -1; // har word kahin na kahin match hona chahiye
      score += s;
    }
    return score;
  }

  function render() {
    const st = readState();
    syncUrl(st);
    const words = st.q.toLowerCase().split(/\s+/).filter(Boolean);
    const minP = st.min === "" ? null : Number(st.min);
    const maxP = st.max === "" ? null : Number(st.max);

    let rows = getVisibleProducts().map((p) => ({ p, rel: relevance(p, words), rating: getRating(p.id) }))
      .filter(({ p, rel, rating }) => {
        if (words.length && rel < 0) return false;
        if (st.category && p.category !== st.category) return false;
        if (st.sub && p.subcategory !== st.sub) return false;
        if (st.shop && p.shopId !== st.shop) return false;
        if (minP !== null && p.price < minP) return false;
        if (maxP !== null && p.price > maxP) return false;
        if (st.city && !canDeliver(p, st.city)) return false;
        if (st.rating && rating.avg < Number(st.rating)) return false;
        if (st.stock && !(Number(p.stock) > 0)) return false;
        return true;
      });

    const byNewest = (a, b) => String(b.p.createdAt || b.p.id).localeCompare(String(a.p.createdAt || a.p.id), undefined, { numeric: true });
    const sorters = {
      "best-selling": (a, b) => getSoldCount(b.p.id) - getSoldCount(a.p.id),
      "top-rated": (a, b) => (b.rating.avg - a.rating.avg) || (b.rating.count - a.rating.count),
      newest: byNewest,
      "price-asc": (a, b) => a.p.price - b.p.price,
      "price-desc": (a, b) => b.p.price - a.p.price,
      relevance: (a, b) => (b.rel - a.rel) || (getSoldCount(b.p.id) - getSoldCount(a.p.id))
    };
    rows.sort(sorters[st.sort] || sorters.relevance);

    const countEl = $("featuredProductsCount");
    countEl.textContent = `Showing ${rows.length} ${rows.length === 1 ? "product" : "products"}`;
    $("fpHeading").textContent = st.q ? `Results for “${st.q}”` : st.category ? categoryLabel(st.category) : "All Products";

    // active filter chips
    const chips = [];
    if (st.q) chips.push(["q", `Search: ${st.q}`]);
    if (st.category) chips.push(["category", categoryLabel(st.category)]);
    if (st.sub) chips.push(["sub", (CatalogDemo.getSubcategoryMeta(st.category, st.sub) || {}).name || st.sub]);
    if (st.shop) chips.push(["shop", (getShop(st.shop) || {}).name || "Shop"]);
    if (st.min) chips.push(["min", `Min Rs ${st.min}`]);
    if (st.max) chips.push(["max", `Max Rs ${st.max}`]);
    if (st.city) chips.push(["city", `Delivers to ${st.city}`]);
    if (st.rating) chips.push(["rating", `${st.rating}★ & above`]);
    if (st.stock) chips.push(["stock", "In stock"]);
    $("fpActiveFilters").innerHTML = chips.map(([k, label]) => `<button type="button" data-clear="${esc(k)}" aria-label="Remove filter ${esc(label)}">${esc(label)} ✕</button>`).join("");

    if (!rows.length) {
      grid.innerHTML = `<div class="empty-box"><div class="icon">🔍</div><h3>No products match</h3>
        <p class="muted">Try removing a filter or searching another word.</p>
        <button type="button" class="btn btn-outline" id="fpEmptyReset">Clear all filters</button></div>`;
      $("fpEmptyReset").addEventListener("click", resetAll);
      return;
    }
    const top = new Set(getBestSellers(3).map((p) => p.id));
    grid.innerHTML = rows.map(({ p }) => productCardHtml(p, { badge: top.has(p.id) ? "Best seller" : "", showSold: st.sort === "best-selling" })).join("");
  }

  function resetAll() {
    el.q.value = ""; el.category.value = ""; fillSubcategories(); el.sub.value = ""; el.shop.value = "";
    el.min.value = ""; el.max.value = ""; el.city.value = ""; el.rating.value = ""; el.stock.checked = false; el.sort.value = "relevance";
    render();
  }

  $("fpActiveFilters").addEventListener("click", (e) => {
    const b = e.target.closest("[data-clear]");
    if (!b) return;
    const k = b.getAttribute("data-clear");
    if (k === "stock") el.stock.checked = false;
    else if (el[k]) el[k].value = "";
    if (k === "category") { fillSubcategories(); el.sub.value = ""; }
    render();
  });

  let t;
  el.q.addEventListener("input", () => { clearTimeout(t); t = setTimeout(render, 200); });
  [el.min, el.max].forEach((x) => x.addEventListener("input", () => { clearTimeout(t); t = setTimeout(render, 300); }));
  el.category.addEventListener("change", () => { fillSubcategories(); el.sub.value = ""; render(); });
  [el.sub, el.shop, el.city, el.rating, el.stock, el.sort].forEach((x) => x.addEventListener("change", render));
  $("fpResetBtn").addEventListener("click", resetAll);

  const toggle = $("fpFilterToggle");
  const side = $("featuredFilterSidebar");
  toggle.addEventListener("click", () => {
    const collapsed = side.classList.toggle("is-collapsed");
    toggle.setAttribute("aria-expanded", String(!collapsed));
  });

  render();
})();
