/* Home.jsx - Home page (owner: Member 2): search, categories, best sellers, featured shops, top rated, recently viewed.
   Legacy: old/index.html + old/js/home.js. */
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api, { getErrorMessage } from "../lib/api.js";
import { ErrorBox, Loading, useTitle } from "../components/Feedback.jsx";
import { Page } from "../components/Layout.jsx";
import HomeSearch from "../features/catalog/HomeSearch.jsx";
import ProductCard, { ProductImage, ShopLogo } from "../features/catalog/ProductCard.jsx";
import { getRecentlyViewed } from "../features/catalog/links.js";
import { useCategories } from "../features/catalog/useCategories.js";
import "../features/catalog/home-screens.css";

const TILES = [
  { slug: "crochet", name: "Crochet", note: "Everlasting blooms", image: "/images/Crochet.jpeg", tone: "tile-rose" },
  { slug: "candles", name: "Scented Candles", note: "Cozy hand-poured", image: "/images/Candles.jpg", tone: "tile-matcha" },
  { slug: "cakes", name: "Cakes", note: "Freshly baked", image: "/images/cake.jpg", tone: "tile-cream" },
  { slug: "paintings", name: "Paintings", note: "Original mini art", image: "/images/paintings.jpg", tone: "tile-blush" }
];

function Hero() {
  return (
    <section className="hero-card">
      <div className="hero-copy">
        <span className="hero-handwriting">Handcrafted across Pakistan ✨</span>
        <h1>Handmade with <span className="text-shimmer">Heart</span>, Delivered with Care</h1>
        <p className="hero-lead">Discover small-batch crochet bouquets, poured candles, custom Lahore cakes, paintings, pipe-cleaner blooms, and curated gift baskets.</p>
        <div className="hero-actions">
          <Link to="/products" className="btn-explore-pill">Explore All Products</Link>
          <Link to="/gift-planner" className="btn-planner-pill">✨ Try AI Gift Planner</Link>
        </div>
        <HomeSearch />
        <div className="hero-highlights">
          <span className="hero-pill">🧶 100% Handmade</span>
          <span className="hero-pill">🎁 Custom Gift Baskets</span>
          <span className="hero-pill">🚚 Local City Delivery</span>
        </div>
      </div>
      <div className="hero-visual">
        <div className="potli-collage">
          {TILES.map((t) => (
            <Link key={t.slug} to={`/products?category=${t.slug}`} className={`collage-tile ${t.tone}`}>
              <img src={t.image} alt="" className="tile-bg-img" />
              <strong>{t.name}</strong>
              <small>{t.note}</small>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

const TICKER = ["Made by hand in Pakistan", "Cash on Delivery", "Verified makers", "Custom gift notes", "Fresh bakes in Lahore", "AI Gift Planner", "Support small shops"];

/* Moving strip under the banner. The list is there twice, so the loop has no gap. */
function Ticker() {
  return (
    <div className="ticker" aria-hidden="true">
      <div className="ticker-track">{[...TICKER, ...TICKER].map((text, i) => <span key={i}><b>✦</b>{text}</span>)}</div>
    </div>
  );
}

function Section({ kicker, title, link, children }) {
  return (
    <section className="home-section">
      <div className="section-heading-row">
        <div><span className="section-kicker">{kicker}</span><h2>{title}</h2></div>
        {link ? <Link to={link.to} aria-label={link.label} className="section-link"><span className="long">{link.label}</span><span className="short" aria-hidden="true">See all</span> →</Link> : null}
      </div>
      {children}
    </section>
  );
}

function CategoryCard({ category }) {
  const n = category.productCount;
  return (
    <Link to={`/products?category=${encodeURIComponent(category.slug)}`} className="cat-card">
      <ProductImage src={category.image} alt="" emoji={category.emoji} className="cat-bg-img" fallbackClass="cat-img-fallback" />
      <span className="cat-name">{category.name}</span>
      <span className="cat-count">{n} item{n === 1 ? "" : "s"}</span>
    </Link>
  );
}

function ShopCard({ shop, categoryOf }) {
  return (
    <article className="p2-shop-card">
      <div>
        <ShopLogo shop={shop} />
        <h3>{shop.name}</h3>
        <span className="p2-shop-city">📍 {shop.city || "Pakistan"}</span>
        <div className="p2-shop-cat-chips">
          {shop.categories.map((slug) => {
            const c = categoryOf(slug);
            return <Link key={slug} to={`/products?category=${encodeURIComponent(slug)}&shop=${shop._id}`} className="p2-shop-cat-chip">{c.emoji} {c.name}</Link>;
          })}
        </div>
        <p>{shop.description}</p>
      </div>
      <Link to={`/shop/${shop._id}`} className="btn-primary">Visit Shop</Link>
    </article>
  );
}

export default function Home() {
  useTitle("");
  const { categories, categoryOf } = useCategories();
  const [data, setData] = useState(null); // { best, shops, top }
  const [error, setError] = useState("");
  const [recent, setRecent] = useState([]);

  const load = useCallback(async () => {
    setError("");
    try {
      const [best, shops, top] = await Promise.all([
        api.get("/products", { params: { list: "best-sellers", limit: 4 } }),
        api.get("/shops", { params: { limit: 3 } }),
        api.get("/products", { params: { list: "top-rated", limit: 8 } })
      ]);
      const bestIds = best.data.items.map((p) => p._id);
      setData({
        best: best.data.items,
        shops: shops.data,
        // First the ones that are not best sellers too. Fill up with those only when there are fewer than 4
        top: [...top.data.items.filter((p) => !bestIds.includes(p._id)), ...top.data.items.filter((p) => bestIds.includes(p._id))].slice(0, 4)
      });
    } catch (err) {
      setError(getErrorMessage(err, "Could not load the home page."));
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  // Recently viewed is saved in this browser. A product that is gone now is simply skipped.
  useEffect(() => {
    let alive = true;
    Promise.all(getRecentlyViewed().slice(0, 4).map((id) => api.get(`/products/${id}`).then((r) => r.data).catch(() => null)))
      .then((list) => { if (alive) setRecent(list.filter(Boolean)); });
    return () => { alive = false; };
  }, []);

  return (
    <Page scope="pg-home">
      <main className="home-page">
        <Hero />
        <Ticker />

        {categories.length ? (
          <Section kicker="Browse by Craft" title="Shop by Category" link={{ to: "/products", label: "View full catalog" }}>
            <div className="cat-grid">{categories.map((c) => <CategoryCard key={c.slug} category={c} />)}</div>
          </Section>
        ) : null}

        <ErrorBox message={error} onRetry={load} />
        {!data && !error ? <Loading /> : null}

        {data && data.best.length ? (
          <Section kicker="Loved by Buyers" title="Best Sellers" link={{ to: "/products?list=best-sellers", label: "See all best sellers" }}>
            <div className="wp-grid">{data.best.map((p, i) => <ProductCard key={p._id} product={p} badge={`#${i + 1} Best seller`} showSold />)}</div>
          </Section>
        ) : null}

        {data && data.shops.length ? (
          <Section kicker="Meet the Artisans" title="Featured Shops" link={{ to: "/shops", label: "Explore all" }}>
            <div className="featured-shops-grid">{data.shops.map((s) => <ShopCard key={s._id} shop={s} categoryOf={categoryOf} />)}</div>
          </Section>
        ) : null}

        {data && data.top.length ? (
          <Section kicker="Highest Rated" title="Top Rated Picks" link={{ to: "/products?list=top-rated", label: "See all top rated" }}>
            <div className="wp-grid">{data.top.map((p) => <ProductCard key={p._id} product={p} />)}</div>
          </Section>
        ) : null}

        {recent.length ? (
          <Section kicker="Pick up where you left off" title="Recently Viewed">
            <div className="wp-grid">{recent.map((p) => <ProductCard key={p._id} product={p} />)}</div>
          </Section>
        ) : null}
      </main>
    </Page>
  );
}
