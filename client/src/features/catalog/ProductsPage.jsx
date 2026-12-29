/* ProductsPage.jsx - /products  Search, filters, sorting and pages (owner: Member 2)
   Every filter lives in the URL, so a filtered page can be shared, refreshed and opened from the menu.
   Legacy: old/html/featured-products.html + old/js/featured-products.js */
import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import api, { getErrorMessage } from "../../lib/api.js";
import { EmptyBox, ErrorBox, Loading, useTitle } from "../../components/Feedback.jsx";
import { Page } from "../../components/Layout.jsx";
import ProductCard from "./ProductCard.jsx";
import { useCategories } from "./useCategories.js";

const FILTERS = ["q", "category", "sub", "shop", "min", "max", "city", "rating", "stock", "list", "sort"];
const CITIES = ["Lahore", "Karachi", "Islamabad", "Faisalabad", "Multan"];
const SORT_OPTIONS = [
  ["relevance", "Recommended"], ["best-selling", "Best Selling"], ["top-rated", "Top Rated"],
  ["newest", "Newest"], ["price-asc", "Price: Low to High"], ["price-desc", "Price: High to Low"]
];
const SORT_HEADINGS = { newest: "New Arrivals" };
/* Special lists: the server picks the products, "sort" is the order they start with */
const LISTS = {
  "best-sellers": { title: "Best Sellers", kicker: "Our most sold handmade products", sort: "best-selling" },
  "top-rated": { title: "Top Rated Picks", kicker: "Rated 4★ and above by buyers", sort: "top-rated" }
};
const PAGE_SIZE = 12;

/* Text box that waits until you stop typing, so we don't call the server for every letter */
function TypingInput({ value, onCommit, ...rest }) {
  const [text, setText] = useState(value);
  const timer = useRef(null);
  const commit = useRef(onCommit);
  commit.current = onCommit;

  useEffect(() => { clearTimeout(timer.current); setText(value); }, [value]); // e.g. "Reset all" or the back button
  useEffect(() => () => clearTimeout(timer.current), []);

  const onChange = (e) => {
    const next = e.target.value;
    setText(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => commit.current(next), 350);
  };
  return <input {...rest} value={text} onChange={onChange} />;
}

const wholeNumber = (v) => (v === "" || !(Number(v) >= 0) ? "" : String(Math.min(9999999, Math.floor(Number(v)))));

export default function ProductsPage() {
  const [params, setParams] = useSearchParams();
  const { categories, categoryOf } = useCategories();
  const [shops, setShops] = useState([]);
  const [topIds, setTopIds] = useState([]);
  const [result, setResult] = useState(null);
  const [status, setStatus] = useState("loading"); // loading | ready | error
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [showFilters, setShowFilters] = useState(false); // phones only

  const f = Object.fromEntries(FILTERS.map((k) => [k, params.get(k) || ""]));
  const list = LISTS[f.list] || null;
  const defaultSort = list ? list.sort : "relevance";
  const sort = f.sort || defaultSort;
  const page = Math.max(1, parseInt(params.get("page"), 10) || 1);
  const category = f.category ? categoryOf(f.category) : null;
  const subCategories = category ? category.subCategories : [];

  /* ---------- Change the URL ---------- */
  const change = useCallback((changes) => {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value); else next.delete(key);
    }
    if ("category" in changes) next.delete("sub"); // the old sub category belongs to the old category
    next.delete("page"); // new filters start from page 1
    setParams(next, { replace: true });
  }, [params, setParams]);

  const goToPage = (n) => {
    const next = new URLSearchParams(params);
    if (n > 1) next.set("page", n); else next.delete("page");
    setParams(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const resetAll = () => setParams({}, { replace: true });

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
  const heading = f.q ? `Results for “${f.q}”` : list ? list.title : category ? category.name : SORT_HEADINGS[sort] || "All Products";
  useTitle(heading);

  const nameOf = (list, slug) => (list.find((x) => x.slug === slug) || { name: slug }).name;
  const chips = [
    list && ["list", list.title],
    f.q && ["q", `Search: ${f.q}`],
    f.category && ["category", category.name],
    f.sub && ["sub", nameOf(subCategories, f.sub)],
    f.shop && ["shop", (shops.find((s) => s._id === f.shop) || { name: "Shop" }).name],
    f.min && ["min", `Min Rs ${f.min}`],
    f.max && ["max", `Max Rs ${f.max}`],
    f.city && ["city", `Delivers to ${f.city}`],
    f.rating && ["rating", `${f.rating}★ & above`],
    f.stock && ["stock", "In stock"]
  ].filter(Boolean);

  const countText = status === "error" ? "" : !result ? "Loading products..." : `${result.total} ${result.total === 1 ? "product" : "products"}`;

  return (
    <Page scope="pg-products">
      <main className="catalog-shell">
        <header className="catalog-banner">
          <div className="banner-left" aria-hidden="true"></div>
          <div className="banner-center">
            <h1>{heading}</h1>
            <span className="catalog-kicker">{list ? list.kicker : "All Handmade Treasures"}</span>
          </div>
          <div className="banner-right"><p className="catalog-count" aria-live="polite">{countText}</p></div>
        </header>

        <div className="catalog-layout">
          <div>
            <button type="button" className="btn btn-outline filter-toggle-btn" aria-controls="productFilters" aria-expanded={showFilters}
              onClick={() => setShowFilters((s) => !s)}>☰ Filters</button>

            <aside id="productFilters" className={`filter-sidebar ${showFilters ? "" : "is-collapsed"}`} aria-label="Filter and sort products">
              <div className="sidebar-top">
                <h2>Refine Search</h2>
                <button type="button" className="btn-reset-link" onClick={resetAll}>Reset all</button>
              </div>

              <div className="field-block">
                <label htmlFor="fQ">Search</label>
                <TypingInput type="search" id="fQ" maxLength="60" placeholder="Sunflower, candle, cake..." value={f.q}
                  onCommit={(v) => change({ q: v.trim() ? v : "" })} />
              </div>

              <div className="field-block">
                <label htmlFor="fCategory">Category</label>
                <select id="fCategory" value={f.category} onChange={(e) => change({ category: e.target.value })}>
                  <option value="">All Categories</option>
                  {categories.map((c) => <option key={c.slug} value={c.slug}>{c.emoji} {c.name}</option>)}
                </select>
              </div>

              <div className="field-block">
                <label htmlFor="fSub">Subcategory</label>
                <select id="fSub" value={f.sub} disabled={!subCategories.length} onChange={(e) => change({ sub: e.target.value })}>
                  <option value="">All Subcategories</option>
                  {subCategories.map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}
                </select>
              </div>

              <div className="field-block">
                <label htmlFor="fShop">Shop</label>
                <select id="fShop" value={f.shop} onChange={(e) => change({ shop: e.target.value })}>
                  <option value="">All Shops</option>
                  {shops.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
                </select>
              </div>

              <div className="field-block">
                <label htmlFor="fMin">Price Range (PKR)</label>
                <div className="price-pair">
                  <TypingInput type="number" id="fMin" min="0" step="50" placeholder="Min" aria-label="Minimum price" value={f.min}
                    onCommit={(v) => change({ min: wholeNumber(v) })} />
                  <span className="price-dash">–</span>
                  <TypingInput type="number" min="0" step="50" placeholder="Max" aria-label="Maximum price" value={f.max}
                    onCommit={(v) => change({ max: wholeNumber(v) })} />
                </div>
              </div>

              <div className="field-block">
                <label htmlFor="fCity">Delivers to City</label>
                <select id="fCity" value={f.city} onChange={(e) => change({ city: e.target.value })}>
                  <option value="">Any City</option>
                  {CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>

              <div className="field-block">
                <label htmlFor="fRating">Customer Rating</label>
                <select id="fRating" value={f.rating} onChange={(e) => change({ rating: e.target.value })}>
                  <option value="">Any rating</option>
                  <option value="4">4★ &amp; above</option>
                  <option value="3">3★ &amp; above</option>
                </select>
              </div>

              <div className="field-block">
                <label className="check-line">
                  <input type="checkbox" checked={f.stock === "1"} onChange={(e) => change({ stock: e.target.checked ? "1" : "" })} /> In stock only
                </label>
              </div>

              <div className="field-block">
                <label htmlFor="fSort">Sort By</label>
                <select id="fSort" value={sort} onChange={(e) => change({ sort: e.target.value === defaultSort ? "" : e.target.value })}>
                  {SORT_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </div>
            </aside>
          </div>

          <section aria-label="Products">
            {chips.length ? (
              <div className="active-filters">
                {chips.map(([key, label]) => (
                  <button type="button" key={key} aria-label={`Remove filter ${label}`} onClick={() => change({ [key]: "" })}>{label} ✕</button>
                ))}
              </div>
            ) : null}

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
                ) : (
                  <EmptyBox icon="🔍" title="No products match">
                    <p className="muted">Try removing a filter or searching another word.</p>
                    <button type="button" className="btn btn-outline" onClick={resetAll}>Clear all filters</button>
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
        </div>
      </main>
    </Page>
  );
}
