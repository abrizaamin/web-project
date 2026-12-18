/* wishlist.js - Buyer wishlist page */
(function () {
  const user = requireLogin();
  if (!user) return;
  const grid = document.getElementById("wishGrid");
  const countEl = document.getElementById("wishCount");
  const addAllBtn = document.getElementById("wishAddAll");

  if (user.role !== "buyer") {
    grid.innerHTML = `<div class="empty-box"><h3>Wishlist is for buyer accounts</h3></div>`;
    return;
  }

  function render() {
    const ids = getWishlist();
    const items = ids.map(getProduct).filter(Boolean);
    const available = items.filter(isProductVisible);
    countEl.textContent = `${items.length} saved item${items.length === 1 ? "" : "s"}`;
    addAllBtn.hidden = !available.some((p) => Number(p.stock) > 0);

    if (!items.length) {
      grid.innerHTML = `<div class="empty-box"><div class="icon">♡</div><h3>Your wishlist is empty</h3>
        <p class="muted">Tap the heart on any product to save it here for later.</p>
        <a href="featured-products.html" class="btn btn-primary">Explore products</a></div>`;
      return;
    }
    grid.innerHTML = items.map((p) => {
      if (!isProductVisible(p)) {
        return `<article class="product-card wp-card"><h3 class="p2-card-title">${esc(p.title)}</h3>
          <p class="muted">This item is no longer available.</p>
          <button type="button" class="btn btn-outline" data-wish="${esc(p.id)}">Remove</button></article>`;
      }
      const inStock = Number(p.stock) > 0;
      return productCardHtml(p, {
        extraActions: `<div class="wp-card-actions">
          <button type="button" class="btn btn-primary" data-add="${esc(p.id)}" ${inStock ? "" : "disabled"}>${inStock ? "Add to cart" : "Out of stock"}</button>
        </div>`
      });
    }).join("");
  }

  grid.addEventListener("click", (e) => {
    const b = e.target.closest("[data-add]");
    if (!b) return;
    const res = addToCart(b.getAttribute("data-add"), 1, {}, {});
    showToast(res.msg, res.ok ? "" : "error");
    if (res.ok) renderNavbar();
  });

  addAllBtn.addEventListener("click", () => {
    let added = 0, failed = 0;
    getWishlist().map(getProduct).filter((p) => isProductVisible(p) && Number(p.stock) > 0).forEach((p) => {
      addToCart(p.id, 1, {}, {}).ok ? added++ : failed++;
    });
    renderNavbar();
    showToast(`${added} item(s) added to cart${failed ? `, ${failed} skipped (stock limit)` : ""}.`, added ? "" : "error");
  });

  document.addEventListener("wishlist:changed", render);
  render();
})();
