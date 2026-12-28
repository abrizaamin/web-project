/* ShopPage.jsx - /shop/:id  One maker's shop, products grouped by category (owner: Member 2).  Legacy: old/js/shop.js */
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api, { getErrorMessage } from "../../lib/api.js";
import { ErrorBox, Loading, formatPKR, useTitle } from "../../components/Feedback.jsx";
import { Page } from "../../components/Layout.jsx";
import ProductCard, { ProductImage, Stars } from "./ProductCard.jsx";
import { shopLinks } from "./links.js";

const BACK = { to: "/shops", label: "All makers" };

/* The seller's own hero picture. A shop without one simply starts with the card below */
function ShopBanner({ shop }) {
  const [failed, setFailed] = useState(false);
  if (!shop.banner || failed) return null;
  return <img src={shop.banner} alt={`${shop.name} banner`} className="shop-banner" onError={() => setFailed(true)} />;
}

/* Where this shop delivers and what it costs. No list = everywhere, for one price */
function DeliveryCities({ shop }) {
  const cities = shop.deliveryCities || [];
  const rows = cities.length ? cities : [{ city: "All cities", fee: shop.defaultDeliveryFee || 0 }];
  return (
    <div className="shop-delivery">
      <strong>🚚 Delivers to</strong>
      <ul>{rows.map((c) => <li key={c.city}>{c.city} <span>{c.fee ? formatPKR(c.fee) : "Free"}</span></li>)}</ul>
    </div>
  );
}

function ShopHeader({ shop, stats }) {
  const links = shopLinks(shop.socialLinks);
  return (
    <section className="shop-hero-card">
      <div className="shop-avatar-wrap"><ProductImage src={shop.logo} alt={`${shop.name} logo`} emoji="🛍️" className="" fallbackClass="" /></div>
      <div className="shop-hero-body">
        <span className="shop-kicker">Maker Shopfront</span>
        <h1>{shop.name}</h1>
        <div className="shop-city-tag">📍 {shop.city || "Pakistan"}</div>
        <div className="rating-summary shop-rating">
          {stats.ratingCount
            ? <><Stars value={stats.ratingAvg} count={stats.ratingCount} /> <span>{stats.ratingAvg} ({stats.ratingCount} review{stats.ratingCount === 1 ? "" : "s"})</span></>
            : <span>No reviews yet</span>}
          <span>· {stats.productCount} product{stats.productCount === 1 ? "" : "s"} · {stats.soldCount} sold</span>
        </div>
        {shop.description ? <p className="shop-bio">{shop.description}</p> : null}
        <DeliveryCities shop={shop} />
        {links.length ? (
          <div className="shop-links-row">{links.map(([label, url]) => <a key={label} href={url} target="_blank" rel="noopener noreferrer nofollow" className="shop-social-pill">{label}</a>)}</div>
        ) : null}
      </div>
    </section>
  );
}

/* One category with its sub category buttons */
function CategorySection({ group }) {
  const [active, setActive] = useState("all");
  const shown = group.subCategories.filter((s) => active === "all" || s.slug === active);
  return (
    <section className="shop-category-section">
      <div className="shop-cat-header"><h2>{group.emoji} {group.name}</h2></div>
      {group.subCategories.length > 1 ? (
        <div className="shop-subchips-row" role="group" aria-label={`${group.name} sub categories`}>
          {[{ slug: "all", name: "All" }, ...group.subCategories].map((s) => (
            <button type="button" key={s.slug} className={`shop-subchip ${active === s.slug ? "is-active" : ""}`} aria-pressed={active === s.slug}
              onClick={() => setActive(s.slug)}>{s.name}</button>
          ))}
        </div>
      ) : null}
      {shown.map((s) => (
        <div className="shop-subcat-block" key={s.slug}>
          <h3 className="shop-subcat-heading">{s.name}</h3>
          <div className="wp-grid">{s.products.map((p) => <ProductCard key={p._id} product={p} />)}</div>
        </div>
      ))}
    </section>
  );
}

function ShopDetail({ id }) {
  const [data, setData] = useState(null); // { shop, stats, groups }
  const [error, setError] = useState(null);
  const [retry, setRetry] = useState(0);
  useTitle(data ? data.shop.name : "Shop");

  useEffect(() => {
    let alive = true;
    setError(null);
    api.get(`/shops/${id}`).then((res) => { if (alive) setData(res.data); }).catch((err) => {
      if (!alive) return;
      const code = err.response ? err.response.status : 0;
      setError({ missing: code === 404 || code === 400, message: getErrorMessage(err, "Could not load this shop.") });
    });
    return () => { alive = false; };
  }, [id, retry]);

  if (error && error.missing) {
    return (
      <div className="shop-empty-box">
        <h2>Shop not found</h2>
        <p>This maker shop doesn't exist or is not active right now.</p>
        <Link to="/shops" className="btn-primary">Browse all shops</Link>
      </div>
    );
  }
  if (error) return <ErrorBox message={error.message} onRetry={() => setRetry((n) => n + 1)} />;
  if (!data) return <Loading label="Loading shop..." />;

  return (
    <>
      <ShopBanner shop={data.shop} />
      <ShopHeader shop={data.shop} stats={data.stats} />
      {data.groups.length ? data.groups.map((g) => <CategorySection key={g.slug} group={g} />) : (
        <div className="shop-empty-box">
          <p>No products listed in this shop yet.</p>
          <Link to="/products" className="btn-primary">Explore all products</Link>
        </div>
      )}
    </>
  );
}

export default function ShopPage() {
  const { id } = useParams();
  return (
    <Page scope="pg-shop" back={BACK}>
      <main className="shop-shell"><ShopDetail key={id} id={id} /></main>
    </Page>
  );
}
