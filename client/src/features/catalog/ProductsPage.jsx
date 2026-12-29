/* ProductsPage.jsx - /products  All products, one category, or a special list (owner: Member 2)
   Every filter lives in the URL, so a filtered page can be shared, refreshed and opened from the menu.
     /products                    all products       -> row of CATEGORIES on top
     /products?category=crochet   one category       -> row of its SUB CATEGORIES on top
     /products?list=best-sellers  a special list     -> row of categories (they filter inside the list)
   Legacy: old/html/featured-products.html + old/js/featured-products.js */
import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import api, { getErrorMessage } from "../../lib/api.js";
import { EmptyBox, ErrorBox, Loading, useTitle } from "../../components/Feedback.jsx";
import { Page } from "../../components/Layout.jsx";
import FilterBar from "./FilterBar.jsx";
import ProductCard from "./ProductCard.jsx";
import { useCategories } from "./useCategories.js";

const BAR_FILTERS = ["q", "shop", "min", "max", "city", "rating", "stock"]; // "Clear filters" empties these
const FILTERS = [...BAR_FILTERS, "category", "sub", "list", "sort"];
/* Special lists: the server picks the products, "sort" is the order they start with */
const LISTS = {
  "best-sellers": { title: "Best Sellers", kicker: "Our most sold handmade products", sort: "best-selling" },
  "new-arrivals": { title: "New Arrivals", kicker: "Just added by our makers", sort: "newest" },
  "top-rated": { title: "Top Rated Picks", kicker: "Rated 4★ and above by buyers", sort: "top-rated" }
};
const PAGE_SIZE = 12;

/* Row of round buttons. items = [{ slug, name, emoji }], the first one is "All" (slug "") */
function Pills({ items, value, onPick, label }) {
  return (
    <div className="quick-pills catalog-pills" role="group" aria-label={label}>
      {items.map((c) => (
        <button type="button" key={c.slug || "all"} className={`p2-pill-btn ${value === c.slug ? "active" : ""}`} aria-pressed={value === c.slug}
          onClick={() => onPick(c.slug)}>{c.emoji} {c.name}</button>
      ))}
    </div>
  );
}

export default function ProductsPage() {
  const [params, setParams] = useSearchParams();
  const { categories, categoryOf } = useCategories();
  const [shops, setShops] = useState([]);
  const [topIds, setTopIds] = useState([]);
  const [result, setResult] = useState(null);
  const [status, setStatus] = useState("loading"); // loading | ready | error
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  const f = Object.fromEntries(FILTERS.map((k) => [k, params.get(k) || ""]));
  const list = LISTS[f.list] || null;
  const defaultSort = list ? list.sort : "relevance";
  const sort = f.sort || defaultSort;
  const page = Math.max(1, parseInt(params.get("page"), 10) || 1);
  const category = f.category ? categoryOf(f.category) : null;
  const onCategoryPage = Boolean(category && !list);

  /* ---------- Change the URL ---------- */
  const change = useCallback((changes, { newStep = false } = {}) => {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value); else next.delete(key);
    }
    if ("category" in changes) next.delete("sub"); // the old sub category belongs to the old category
    next.delete("page"); // new filters start from page 1
    setParams(next, { replace: !newStep }); // newStep = the browser's Back button returns to the page before
  }, [params, setParams]);

  const goToPage = (n) => {
    const next = new URLSearchParams(params);
    if (n > 1) next.set("page", n); else next.delete("page");
    setParams(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const clearFilters = () => change(Object.fromEntries([...BAR_FILTERS, "sub"].map((k) => [k, ""]))); // stays on this category or list

  /* ---------- Load data ---------- */
  useEffect(() => {
    let alive = true;
    api.get("/shops").then(({ data }) => { if (alive) setShops(data); }).catch(() => {});
    api.get("/products", { params: { list: "best-sellers", limit: 3 } })
      .then(({ data }) => { if (alive) setTopIds(data.items.map((p) => p._id)); }).catch(() => {});
    return () => { alive = false; };
  }, []);

  const query = params.toString();
  useEffect(() => {
    const wanted = new URLSearchParams(query);
    const request = { page: Math.max(1, parseInt(wanted.get("page"), 10) || 1), limit: PAGE_SIZE };
    FILTERS.forEach((k) => { if (wanted.get(k)) request[k] = wanted.get(k); });

    const controller = new AbortController(); // stops an old search when a newer one starts
    setStatus("loading");
    api.get("/products", { params: request, signal: controller.signal })
      .then(({ data }) => { setResult(data); setStatus("ready"); })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(getErrorMessage(err, "Could not load products."));
        setStatus("error");
      });
    return () => controller.abort();
  }, [query, retry]);

  /* ---------- Text on the page ---------- */
  const heading = f.q ? `Results for “${f.q}”` : list ? list.title : category ? category.name : "All Products";
  useTitle(heading);

  const hasFilters = BAR_FILTERS.some((k) => f[k]);
  const barShops = shops.filter((s) => !f.category || s.categories.includes(f.category) || s._id === f.shop); // only shops that sell this category
  const countText = status === "error" ? "" : !result ? "" : `${result.total} ${result.total === 1 ? "product" : "products"}`;

  return (
    <Page scope="pg-products">
      <main className="catalog-shell">
        <header className="catalog-banner">
          <div className="banner-left">{category || list ? <Link to="/products" className="back-home-pill">← All products</Link> : null}</div>
          <div className="banner-center">
            <h1>{heading}</h1>
            <span className="catalog-kicker">{list ? list.kicker : category ? `${category.emoji} Handmade ${category.name}` : "All Handmade Treasures"}</span>
          </div>
          <div className="banner-right" aria-hidden="true"></div>
        </header>

        {onCategoryPage ? (
          category.subCategories.length ? (
            <Pills label="Sub categories" value={f.sub} onPick={(slug) => change({ sub: slug }, { newStep: true })}
              items={[{ slug: "", name: `All ${category.name}`, emoji: category.emoji }, ...category.subCategories]} />
          ) : null
        ) : categories.length ? (
          <Pills label="Categories" value={f.category} onPick={(slug) => change({ category: slug }, { newStep: true })}
            items={[{ slug: "", name: "All Categories" }, ...categories]} />
        ) : null}

        <FilterBar f={f} shops={barShops} sort={sort} defaultSort={defaultSort} countText={countText} onChange={change} onClear={clearFilters} />

        <div className="filter-result">
          <p className="catalog-count" aria-live="polite">{countText}</p>
          {hasFilters ? <button type="button" className="filter-clear" onClick={clearFilters}>Clear filters</button> : null}
        </div>

        <section aria-label="Products">
          {status === "error" ? <ErrorBox message={error} onRetry={() => setRetry((n) => n + 1)} /> : null}
          {status === "loading" && !result ? <Loading label="Loading products..." /> : null}

          {status !== "error" && result ? (
            <div className={`catalog-results ${status === "loading" ? "is-loading" : ""}`} aria-busy={status === "loading"}>
              {result.items.length ? (
                <div className="wp-grid">
                  {result.items.map((p) => (
                    <ProductCard key={p._id} product={p} badge={topIds.includes(p._id) ? "Best seller" : ""} showSold={sort === "best-selling"} />
                  ))}
                </div>
              ) : hasFilters || f.sub ? (
                <EmptyBox icon="🔍" title="No products match">
                  <p className="muted">Try removing a filter or searching another word.</p>
                  <button type="button" className="btn btn-outline" onClick={clearFilters}>Clear filters</button>
                </EmptyBox>
              ) : (
                <EmptyBox icon="🧺" title="Nothing here yet">
                  <p className="muted">Our makers haven't added anything here yet.</p>
                  <Link to="/products" className="btn btn-outline">See all products</Link>
                </EmptyBox>
              )}

              {result.pages > 1 ? (
                <nav className="catalog-pager" aria-label="Pages">
                  <button type="button" className="btn btn-outline btn-sm" disabled={page <= 1} onClick={() => goToPage(page - 1)}>← Previous</button>
                  <span>Page {page} of {result.pages}</span>
                  <button type="button" className="btn btn-outline btn-sm" disabled={page >= result.pages} onClick={() => goToPage(page + 1)}>Next →</button>
                </nav>
              ) : null}
            </div>
          ) : null}
        </section>
      </main>
    </Page>
  );
}
