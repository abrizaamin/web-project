/* ShopsPage.jsx - /shops  "Our Makers" list (owner: Member 2).  Legacy: old/js/featured-shops.js */
import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import api, { getErrorMessage } from "../../lib/api.js";
import { EmptyBox, ErrorBox, Loading, useTitle } from "../../components/Feedback.jsx";
import { Page } from "../../components/Layout.jsx";
import { ShopLogo, Stars } from "./ProductCard.jsx";
import { useCategories } from "./useCategories.js";
import "./catalog.css";

export function ShopCard({ shop, categoryOf }) {
  return (
    <article className="shop-card">
      <div className="shop-card-body">
        <ShopLogo shop={shop} />
        <h2 className="shop-card-title">{shop.name}</h2>
        <div className="shop-card-city">📍 {shop.city || "Pakistan"}</div>
        <div className="rating-summary shop-card-rating">
          {shop.ratingCount ? <><Stars value={shop.ratingAvg} count={shop.ratingCount} /> {shop.ratingAvg}</> : "No reviews yet"} · {shop.soldCount} sold
        </div>
        <div className="shop-card-cats">
          {shop.categories.map((slug) => { const c = categoryOf(slug); return <span className="shop-cat-tag" key={slug}>{c.emoji} {c.name}</span>; })}
        </div>
        {shop.description ? <p className="shop-card-about">{shop.description}</p> : null}
        <div className="shop-card-meta">{shop.productCount} {shop.productCount === 1 ? "product" : "products"}</div>
      </div>
      <Link to={`/shop/${shop._id}`} className="btn-primary shop-select-btn shop-visit">Visit Shop</Link>
    </article>
  );
}

export default function ShopsPage() {
  useTitle("Our Makers");
  const { categories, categoryOf } = useCategories();
  const [params, setParams] = useSearchParams();
  const [shops, setShops] = useState(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const category = params.get("category") || "";

  const load = useCallback(() => {
    setError("");
    api.get("/shops").then(({ data }) => setShops(data)).catch((err) => setError(getErrorMessage(err, "Could not load shops.")));
  }, []);
  useEffect(() => { load(); }, [load]);

  // The whole list is already here, so filtering needs no new request
  const word = search.trim().toLowerCase();
  const rows = (shops || [])
    .filter((s) => !category || s.categories.includes(category))
    .filter((s) => !word || s.name.toLowerCase().includes(word) || String(s.city).toLowerCase().includes(word));

  const pick = (slug) => setParams(slug ? { category: slug } : {}, { replace: true });
  const clear = () => { setSearch(""); pick(""); };

  return (
    <Page scope="pg-products">
      <main className="catalog-shell">
        <header className="catalog-banner">
          <div className="banner-left" aria-hidden="true"></div>
          <div className="banner-center">
            <h1>Our Makers</h1>
            <span className="catalog-kicker">Small-Batch Pakistani Makers</span>
          </div>
          <div className="banner-right"><p className="catalog-count" aria-live="polite">{shops ? `${rows.length} ${rows.length === 1 ? "shop" : "shops"}` : ""}</p></div>
        </header>

        <div className="quick-pills" role="group" aria-label="Filter shops by category">
          {[{ slug: "", name: "All Categories" }, ...categories].map((c) => (
            <button type="button" key={c.slug || "all"} className={`p2-pill-btn ${category === c.slug ? "active" : ""}`} aria-pressed={category === c.slug}
              onClick={() => pick(c.slug)}>{c.emoji} {c.name}</button>
          ))}
        </div>

        <div className="field-block shop-search">
          <label htmlFor="shopSearch" className="visually-hidden">Search shops</label>
          <input type="search" id="shopSearch" className="input" maxLength="40" placeholder="Search shops by name or city..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>

        <ErrorBox message={error} onRetry={load} />
        {!shops && !error ? <Loading label="Loading shops..." /> : null}
        {shops && rows.length ? <div className="shops-grid">{rows.map((s) => <ShopCard key={s._id} shop={s} categoryOf={categoryOf} />)}</div> : null}
        {shops && !rows.length ? (
          <EmptyBox icon="🏪" title="No shops found">
            <p className="muted">Try another category or search word.</p>
            <button type="button" className="btn btn-outline" onClick={clear}>Show all shops</button>
          </EmptyBox>
        ) : null}
      </main>
    </Page>
  );
}
