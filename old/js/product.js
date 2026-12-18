/* product.js - Product detail page (Member 2)
   FIXES: live products (seller ke naye products bhi khulte hain), notes cart mein save,
   stock limit poore cart ke hisaab se, shop/visit-shop + "More from this shop",
   reviews + rating, wishlist, "You may also like". */
(function () {
  const root = document.getElementById("productDetailContainer");
  if (!root) return;

  const id = new URLSearchParams(window.location.search).get("id") || "";
  const raw = getProduct(id);

  if (!raw || !isProductVisible(raw)) {
    root.innerHTML = `
      <div class="not-found-box">
        <h2>Product not found</h2>
        <p>This item isn't available anymore or the link is broken.</p>
        <a href="featured-products.html" class="btn btn-primary">Browse All Products</a>
      </div>`;
    return;
  }

  const product = CatalogDemo.enrichProduct(raw);
  const seller = product.seller;
  const shop = getShop(product.shopId);
  const user = getCurrentUser();
  const emoji = categoryEmoji(product.category);
  const images = (product.images || []).map(imgSrc).filter(Boolean);
  const stock = Number(product.stock) || 0;
  const inStock = stock > 0;
  const canBuy = !user || user.role === "buyer";
  const colors = (product.variations && Array.isArray(product.variations.color)) ? product.variations.color : [];
  const sizes = (product.variations && Array.isArray(product.variations.size)) ? product.variations.size : [];
  const rating = getRating(product.id);
  const sold = getSoldCount(product.id);
  const wished = isWishlisted(product.id);

  document.title = `${product.title} | ${SITE.name}`;

  const cityList = product.isBakingItem ? ["Lahore (local delivery only)"] : Object.keys((shop && shop.deliveryCities) || {});
  const detailsHtml = product.details.map((d) => `
    <div class="detail-spec-row"><span class="detail-spec-label">${esc(d.label)}</span><span class="detail-spec-value">${esc(d.value)}</span></div>`).join("");

  const sellerLinks = [
    seller.instagram ? `<a href="${esc(seller.instagram)}" target="_blank" rel="noopener noreferrer nofollow">Instagram</a>` : "",
    seller.website ? `<a href="${esc(seller.website)}" target="_blank" rel="noopener noreferrer nofollow">Website</a>` : "",
    seller.whatsapp ? `<a href="${esc(seller.whatsapp)}" target="_blank" rel="noopener noreferrer nofollow">WhatsApp</a>` : ""
  ].filter(Boolean);

  const shopHref = `shop.html?id=${encodeURIComponent(product.shopId)}`;
  const logo = seller.logo ? imgSrc(seller.logo) : "";

  root.innerHTML = `
    <div class="detail-card">
      <div class="gallery-col">
        <div id="galleryStage" class="gallery-stage"></div>
        <div id="galleryThumbs" class="gallery-thumbs"></div>
      </div>

      <div class="detail-info">
        <div class="detail-top-badges">
          <a class="detail-kicker" href="featured-products.html?category=${encodeURIComponent(product.category)}">${emoji} ${esc(categoryLabel(product.category))}</a>
          ${product.subcategoryName ? `<span class="subcat-pill">${esc(product.subcategoryEmoji)} ${esc(product.subcategoryName)}</span>` : ""}
        </div>

        <h1>${esc(product.title)}</h1>
        <div class="rating-summary">
          ${rating.count ? `${starsHtml(rating.avg, rating.count)} <span>${rating.avg}</span> <a href="#reviews">(${rating.count} review${rating.count === 1 ? "" : "s"})</a>` : `<a href="#reviews">No reviews yet</a>`}
          <span>· ${sold} sold</span>
          <span>· by <a href="${shopHref}">${esc(seller.businessName)}</a></span>
        </div>
        <div class="detail-price">${formatPKR(product.price)}</div>

        <div class="detail-meta-strip">
          <span class="badge-stock">${inStock ? (stock <= 3 ? `Only ${stock} left` : `In Stock (${stock})`) : "Out of Stock"}</span>
          ${typeof product.readyInDays === "number" ? `<span class="ready-tag">⏱ Ready in ${Number(product.readyInDays)} ${product.readyInDays === 1 ? "day" : "days"}</span>` : ""}
        </div>

        ${product.isBakingItem ? `<div class="baking-notice">🍰 Lahore delivery only</div>` : ""}

        ${colors.length ? `
          <div class="swatch-block">
            <div class="swatch-heading">Color: <strong id="activeColorLabel">${esc(colors[0])}</strong></div>
            <div class="swatch-row" role="radiogroup" aria-label="Color">
              ${colors.map((c, i) => `<button type="button" class="swatch-pill ${i === 0 ? "is-selected" : ""}" role="radio" aria-checked="${i === 0}" data-color="${esc(c)}">${esc(c)}</button>`).join("")}
            </div>
          </div>` : ""}

        ${sizes.length ? `
          <div class="variations-panel">
            <div class="variation-group">
              <label for="sizeChoice">Size</label>
              <select id="sizeChoice">${sizes.map((s) => `<option value="${esc(s)}">${esc(s)}</option>`).join("")}</select>
            </div>
          </div>` : ""}

        <div class="custom-notes-box">
          <div class="field-inline">
            <label for="customNote">Want a custom shade or detail? (optional)</label>
            <input type="text" id="customNote" maxlength="${LIMITS.note}" placeholder="e.g. pastel pink ribbon or soft lavender">
          </div>
          <div class="field-inline">
            <label for="giftNote">Gift / handwritten card note (optional)</label>
            <textarea id="giftNote" rows="2" maxlength="${LIMITS.note}" placeholder="Write it here for a potli gift note"></textarea>
          </div>
        </div>

        <div class="purchase-row">
          <div class="qty-stepper" aria-label="Quantity selector">
            <button type="button" id="qtyMinus" aria-label="Decrease quantity">−</button>
            <span id="qtyValue" aria-live="polite">1</span>
            <button type="button" id="qtyPlus" aria-label="Increase quantity">+</button>
          </div>
          <button type="button" id="addToCartBtn" class="add-cart-btn" ${!inStock || !canBuy ? "disabled" : ""}>${!inStock ? "Out of Stock" : "Add to bag"}</button>
          <button type="button" id="buyNowBtn" class="btn btn-matcha" ${!inStock || !canBuy ? "disabled" : ""}>Buy now</button>
        </div>
        <div style="margin-top:.6rem;">
          <button type="button" class="wish-inline ${wished ? "is-on" : ""}" data-wish="${esc(product.id)}" data-wish-label="1" aria-pressed="${wished}">${wished ? "♥ Saved" : "♡ Save to wishlist"}</button>
        </div>
        ${!canBuy ? `<p class="muted-small">You are logged in as a seller. Use a buyer account to place orders.</p>` : ""}
        <div id="cartFeedback" class="cart-status-msg" role="status" aria-live="polite"></div>

        <div class="detail-tabs-wrap">
          <div class="detail-tabs" role="tablist" aria-label="Product information">
            <button type="button" class="detail-tab is-active" role="tab" aria-selected="true" data-tab="description">Description</button>
            <button type="button" class="detail-tab" role="tab" aria-selected="false" data-tab="details">Details</button>
            <button type="button" class="detail-tab" role="tab" aria-selected="false" data-tab="delivery">Delivery</button>
          </div>
          <div class="detail-tab-panels">
            <div class="detail-tab-panel is-active" data-panel="description" role="tabpanel">
              <div class="info-panel-card"><p class="detail-desc" style="white-space:pre-line;">${esc(product.description || "Handcrafted small-batch item.")}</p></div>
            </div>
            <div class="detail-tab-panel" data-panel="details" role="tabpanel">
              <div class="detail-specs-list">${detailsHtml}</div>
            </div>
            <div class="detail-tab-panel" data-panel="delivery" role="tabpanel">
              <div class="info-panel-card">
                <p><strong>Dispatch:</strong> Ready in ${Number(product.readyInDays) || 1} day(s), then sent by courier.</p>
                <p><strong>Delivers to:</strong> ${esc(cityList.join(", ") || "Contact seller")}</p>
                <p><strong>Delivery fee:</strong> set by the shop per city, shown in your cart.</p>
                <p><strong>Payment:</strong> Cash on Delivery.</p>
              </div>
            </div>
          </div>
        </div>

        <aside class="sold-by-card" aria-label="Sold by">
          <div class="sold-by-head">
            <div class="sold-by-logo">${logo ? `<img src="${esc(logo)}" alt="" data-fallback="${esc(emoji)}">` : `<span>${emoji}</span>`}</div>
            <div class="sold-by-identity">
              <span class="sold-by-kicker">Sold by</span>
              <h2 class="sold-by-name"><a href="${shopHref}">${esc(seller.businessName)}</a></h2>
              <div class="sold-by-city">📍 ${esc(seller.city)}</div>
            </div>
          </div>
          ${seller.bio ? `<p class="sold-by-bio">${esc(seller.bio)}</p>` : ""}
          ${sellerLinks.length ? `<div class="sold-by-links">${sellerLinks.join(" · ")}</div>` : ""}
          <a href="${shopHref}" class="btn-primary sold-by-btn">Visit shop</a>
        </aside>
      </div>
    </div>

    <div class="product-extras">
      <section class="extras-section" id="moreFromShop" aria-labelledby="moreFromShopTitle"></section>
      <section class="extras-section" id="reviews" aria-labelledby="reviewsTitle"></section>
      <section class="extras-section" id="youMayLike" aria-labelledby="youMayLikeTitle"></section>
    </div>`;

  /* ----- Gallery ----- */
  const stage = document.getElementById("galleryStage");
  const thumbs = document.getElementById("galleryThumbs");
  function setSlide(i) {
    if (!images[i]) { stage.innerHTML = `<span class="gallery-emoji">${emoji}</span>`; return; }
    stage.innerHTML = `<img src="${esc(images[i])}" alt="${esc(product.title)}" data-fallback="${esc(emoji)}" data-fallback-class="gallery-emoji">`;
    thumbs.querySelectorAll(".thumb-btn").forEach((b, idx) => b.classList.toggle("active", idx === i));
  }
  if (images.length > 1) {
    thumbs.innerHTML = images.map((src, i) => `
      <button type="button" class="thumb-btn ${i === 0 ? "active" : ""}" data-slide="${i}" aria-label="Photo ${i + 1}">
        <img src="${esc(src)}" alt="" data-fallback="${esc(emoji)}"></button>`).join("");
    thumbs.addEventListener("click", (e) => {
      const b = e.target.closest("[data-slide]");
      if (b) setSlide(Number(b.getAttribute("data-slide")));
    });
  }
  setSlide(0);

  /* ----- Color swatches ----- */
  let chosenColor = colors[0] || "";
  root.querySelectorAll(".swatch-pill").forEach((btn) => {
    btn.addEventListener("click", () => {
      chosenColor = btn.getAttribute("data-color");
      document.getElementById("activeColorLabel").textContent = chosenColor;
      root.querySelectorAll(".swatch-pill").forEach((b) => {
        const on = b === btn;
        b.classList.toggle("is-selected", on);
        b.setAttribute("aria-checked", String(on));
      });
    });
  });

  /* ----- Tabs ----- */
  const tabs = root.querySelectorAll(".detail-tab");
  tabs.forEach((t) => t.addEventListener("click", () => {
    const target = t.getAttribute("data-tab");
    tabs.forEach((b) => { b.classList.toggle("is-active", b === t); b.setAttribute("aria-selected", String(b === t)); });
    root.querySelectorAll(".detail-tab-panel").forEach((p) => p.classList.toggle("is-active", p.getAttribute("data-panel") === target));
  }));

  /* ----- Quantity + add to cart ----- */
  let qty = 1;
  const qtyEl = document.getElementById("qtyValue");
  const maxQty = Math.max(1, Math.min(stock, 50));
  document.getElementById("qtyMinus").addEventListener("click", () => { if (qty > 1) qtyEl.textContent = String(--qty); });
  document.getElementById("qtyPlus").addEventListener("click", () => { if (qty < maxQty) qtyEl.textContent = String(++qty); });

  const feedback = document.getElementById("cartFeedback");
  function doAdd() {
    const variation = {};
    if (colors.length) variation.color = chosenColor;
    const sizeSel = document.getElementById("sizeChoice");
    if (sizeSel) variation.size = sizeSel.value;
    const res = addToCart(product.id, qty, variation, {
      custom: document.getElementById("customNote").value,
      gift: document.getElementById("giftNote").value
    });
    feedback.textContent = res.msg;
    feedback.style.color = res.ok ? "" : "#8a2b25";
    if (res.ok) { renderNavbar(); showToast(res.msg); }
    else showToast(res.msg, "error");
    return res.ok;
  }
  document.getElementById("addToCartBtn").addEventListener("click", () => { if (inStock && canBuy) doAdd(); });
  document.getElementById("buyNowBtn").addEventListener("click", () => { if (inStock && canBuy && doAdd()) window.location.href = "cart.html"; });

  /* ----- More from this shop ----- */
  const moreEl = document.getElementById("moreFromShop");
  const shopItems = getVisibleProducts().filter((p) => p.shopId === product.shopId && p.id !== product.id).slice(0, 4);
  const shopCount = getVisibleProducts().filter((p) => p.shopId === product.shopId).length;
  const shopRatings = getVisibleProducts().filter((p) => p.shopId === product.shopId).map((p) => getRating(p.id)).filter((r) => r.count);
  const shopAvg = shopRatings.length ? (shopRatings.reduce((s, r) => s + r.avg, 0) / shopRatings.length).toFixed(1) : null;
  moreEl.innerHTML = `
    <div class="shop-strip">
      <div class="shop-strip-logo">${logo ? `<img src="${esc(logo)}" alt="" data-fallback="🛍️">` : "🛍️"}</div>
      <div>
        <h3 id="moreFromShopTitle">${esc(seller.businessName)}</h3>
        <p>📍 ${esc(seller.city)} · ${shopCount} product${shopCount === 1 ? "" : "s"}${shopAvg ? ` · ${shopAvg}★ shop rating` : ""}</p>
      </div>
      <a href="${shopHref}" class="btn btn-primary">Visit shop</a>
    </div>
    ${shopItems.length ? `<div class="extras-head" style="margin-top:1.2rem;"><h2>More from this shop</h2><a href="${shopHref}">See all →</a></div>
      <div class="wp-grid">${shopItems.map((p) => productCardHtml(p)).join("")}</div>` : ""}`;

  /* ----- Reviews ----- */
  function renderReviews() {
    const el = document.getElementById("reviews");
    const list = getReviews(product.id);
    const r = getRating(product.id);
    const me = getCurrentUser();
    const mine = me ? list.find((x) => x.userId === me.id) : null;
    const counts = [5, 4, 3, 2, 1].map((n) => ({ n, c: list.filter((x) => Number(x.rating) === n).length }));

    let formHtml;
    if (!me) {
      formHtml = `<div class="review-note">Bought this item? <a href="login.html?next=${encodeURIComponent(currentFileWithQuery())}">Log in</a> to write a review.</div>`;
    } else if (me.role !== "buyer") {
      formHtml = "";
    } else if (!hasDeliveredPurchase(me.id, product.id)) {
      formHtml = `<div class="review-note">You can review this item once your order of it has been delivered. This keeps reviews honest.</div>`;
    } else {
      const cur = mine ? Number(mine.rating) : 0;
      formHtml = `
        <form class="review-form" id="reviewForm" novalidate>
          <strong>${mine ? "Update your review" : "Write a review"}</strong>
          <div class="star-input" role="radiogroup" aria-label="Your rating">
            ${[5, 4, 3, 2, 1].map((n) => `<input type="radio" name="stars" id="star${n}" value="${n}" ${cur === n ? "checked" : ""}><label for="star${n}" title="${n} star${n > 1 ? "s" : ""}">★</label>`).join("")}
          </div>
          <div class="field" style="margin:.5rem 0;"><label for="reviewText" class="visually-hidden">Your review</label>
            <textarea class="textarea" id="reviewText" maxlength="${LIMITS.review}" placeholder="How was the quality, packing and delivery?">${esc(mine ? mine.text : "")}</textarea></div>
          <button type="submit" class="btn btn-matcha">${mine ? "Update review" : "Post review"}</button>
        </form>`;
    }

    el.innerHTML = `
      <h2 id="reviewsTitle">Ratings &amp; Reviews</h2>
      <div class="reviews-wrap">
        <div class="review-score">
          <div class="big">${r.count ? r.avg : "–"}</div>
          ${starsHtml(r.avg, r.count)}
          <div class="muted">${r.count} review${r.count === 1 ? "" : "s"}</div>
          <div class="review-bars">${counts.map(({ n, c }) => `
            <div class="review-bar"><span>${n}★</span><span class="track"><span class="fill" style="width:${r.count ? Math.round((c / r.count) * 100) : 0}%"></span></span><span>${c}</span></div>`).join("")}</div>
        </div>
        <div>
          ${formHtml}
          <div class="review-list">${list.length ? list.map((rv) => `
            <article class="review-item">
              <header><span>${esc(rv.userName || "Buyer")} ${rv.verified ? `<span class="verified">✓ Verified purchase</span>` : ""}</span>
                <span>${starsHtml(rv.rating)}</span></header>
              <p>${esc(rv.text)}</p>
              <small class="muted">${esc(new Date(rv.updatedAt || rv.createdAt).toLocaleDateString("en-PK", { day: "numeric", month: "short", year: "numeric" }))}</small>
            </article>`).join("") : `<p class="muted">No reviews yet. Be the first after your order arrives!</p>`}</div>
        </div>
      </div>`;

    const f = document.getElementById("reviewForm");
    if (f) f.addEventListener("submit", (e) => {
      e.preventDefault();
      const star = f.querySelector('input[name="stars"]:checked');
      const res = saveReview(product.id, star ? star.value : 0, document.getElementById("reviewText").value);
      showToast(res.msg, res.ok ? "" : "error");
      if (res.ok) renderReviews();
    });
  }
  renderReviews();

  /* ----- You may also like ----- */
  const likeEl = document.getElementById("youMayLike");
  const similar = getSimilarProducts(product, 4).filter((p) => !shopItems.some((s) => s.id === p.id)).slice(0, 4);
  const fallback = similar.length ? similar : getBestSellers(5).filter((p) => p.id !== product.id).slice(0, 4);
  likeEl.innerHTML = `<h2 id="youMayLikeTitle">You may also like</h2><div class="wp-grid">${fallback.map((p) => productCardHtml(p)).join("")}</div>`;

  /* ----- Recently viewed (personalisation) ----- */
  const recent = Store.get("recentlyViewed", []).filter((x) => x !== product.id);
  Store.set("recentlyViewed", [product.id, ...recent].slice(0, 12));
})();
