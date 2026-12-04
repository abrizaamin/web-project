/* shop.js - Single maker shopfront (Member 2)
   FIX: products pehle khaali aate the (getProducts load order bug). Ab core.js se live data aata hai.
   Sab seller text escape hota hai aur social links sirf https/http allow hain. */
(function () {
  const header = document.getElementById("shopHeaderContainer");
  const sections = document.getElementById("shopCatalogSections");
  if (!header || !sections) return;

  const shopId = new URLSearchParams(window.location.search).get("id") || "";
  const shop = getShop(shopId);

  if (!shop || !isShopActive(shop)) {
    header.innerHTML = `
      <div class="shop-empty-box">
        <h2>Shop not found</h2>
        <p>This maker shop doesn't exist or is not active right now.</p>
        <a href="featured-shops.html" class="btn-primary">Browse all shops</a>
      </div>`;
    return;
  }

  const seller = CatalogDemo.getSellerInfo(shop.id);
  const prods = getVisibleProducts().filter((p) => p.shopId === shop.id);
  const ratings = prods.map((p) => getRating(p.id)).filter((r) => r.count);
  const totalReviews = ratings.reduce((s, r) => s + r.count, 0);
  const avg = totalReviews ? Math.round((ratings.reduce((s, r) => s + r.avg * r.count, 0) / totalReviews) * 10) / 10 : 0;
  const sold = prods.reduce((s, p) => s + getSoldCount(p.id), 0);
  document.title = `${shop.name} | ${SITE.name}`;

  const links = [
    seller.instagram ? `<a href="${esc(seller.instagram)}" target="_blank" rel="noopener noreferrer nofollow" class="shop-social-pill">Instagram</a>` : "",
    seller.website ? `<a href="${esc(seller.website)}" target="_blank" rel="noopener noreferrer nofollow" class="shop-social-pill">Website</a>` : "",
    seller.whatsapp ? `<a href="${esc(seller.whatsapp)}" target="_blank" rel="noopener noreferrer nofollow" class="shop-social-pill">WhatsApp</a>` : ""
  ].join("");
  const logo = seller.logo ? imgSrc(seller.logo) : "";

  header.innerHTML = `
    <section class="shop-hero-card">
      <div class="shop-avatar-wrap">${logo ? `<img src="${esc(logo)}" alt="${esc(shop.name)} logo" data-fallback="🛍️">` : `<span>🛍️</span>`}</div>
      <div class="shop-hero-body">
        <span class="shop-kicker">Maker Shopfront</span>
        <h1>${esc(shop.name)}</h1>
        <div class="shop-city-tag">📍 ${esc(seller.city)}</div>
        <div class="rating-summary" style="margin:.4rem 0;">
          ${totalReviews ? `${starsHtml(avg, totalReviews)} <span>${avg} (${totalReviews} reviews)</span>` : `<span>New shop</span>`}
          <span>· ${prods.length} products · ${sold} sold</span>
        </div>
        ${seller.bio ? `<p class="shop-bio">${esc(seller.bio)}</p>` : ""}
        ${links ? `<div class="shop-links-row">${links}</div>` : ""}
      </div>
    </section>`;

  const groups = CatalogDemo.buildShopCatalogGroups(shop.id);
  if (!groups.length) {
    sections.innerHTML = `<div class="shop-empty-box"><p>No products listed in this shop yet.</p>
      <a href="featured-products.html" class="btn-primary">Explore all products</a></div>`;
    return;
  }

  sections.innerHTML = groups.map((g, gi) => `
    <section class="shop-category-section" data-group="${gi}">
      <div class="shop-cat-header"><h2>${esc(categoryEmoji(g.category))} ${esc(categoryLabel(g.category))}</h2></div>
      <div class="shop-subchips-row" role="group" aria-label="${esc(categoryLabel(g.category))} subcategories">
        <button type="button" class="shop-subchip is-active" data-sub="all" aria-pressed="true">All</button>
        ${g.subcategories.map((s) => `<button type="button" class="shop-subchip" data-sub="${esc(s.id)}" aria-pressed="false">${esc(s.name)}</button>`).join("")}
      </div>
      <div class="shop-subcat-blocks">
        ${g.subcategories.map((s) => `
          <div class="shop-subcat-block" data-sub-block="${esc(s.id)}">
            <h3 class="shop-subcat-heading">${esc(s.name)}</h3>
            <div class="wp-grid">${s.products.map((p) => productCardHtml(p)).join("")}</div>
          </div>`).join("")}
      </div>
    </section>`).join("");

  sections.addEventListener("click", (e) => {
    const chip = e.target.closest(".shop-subchip");
    if (!chip) return;
    const sec = chip.closest(".shop-category-section");
    const sub = chip.getAttribute("data-sub");
    sec.querySelectorAll(".shop-subchip").forEach((c) => { c.classList.toggle("is-active", c === chip); c.setAttribute("aria-pressed", String(c === chip)); });
    sec.querySelectorAll("[data-sub-block]").forEach((b) => { b.hidden = sub !== "all" && b.getAttribute("data-sub-block") !== sub; });
  });
})();
