/* ProductPage.jsx - /product/:id  Gallery, choices, add to cart, details, reviews, similar products (owner: Member 2)
   Legacy: old/js/product.js */
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import api, { getErrorMessage } from "../../lib/api.js";
import { useAuth } from "../../context/AuthContext.jsx";
import { ErrorBox, Loading, formatPKR, useTitle } from "../../components/Feedback.jsx";
import { Page } from "../../components/Layout.jsx";
import { useToast } from "../../components/Toast.jsx";
import { useCart } from "../orders/CartContext.jsx";
import ProductCard, { ProductImage, Stars, WishButton, stockText } from "./ProductCard.jsx";
import Reviews from "./Reviews.jsx";
import { addRecentlyViewed, shopLinks } from "./links.js";
import { useCategories } from "./useCategories.js";

const MAX_QTY = 50;
const MAX_NOTE = 200;
const BACK = { to: "/products", label: "Back to shop" };

function Gallery({ images, title, emoji }) {
  const [current, setCurrent] = useState(0);
  return (
    <div className="gallery-col">
      <div className="gallery-stage">
        <ProductImage src={images[current]} alt={title} emoji={emoji} className="" fallbackClass="gallery-emoji" />
      </div>
      {images.length > 1 ? (
        <div className="gallery-thumbs">
          {images.map((src, i) => (
            <button type="button" key={src + i} className={`thumb-btn ${i === current ? "active" : ""}`} aria-label={`Photo ${i + 1}`}
              aria-pressed={i === current} onClick={() => setCurrent(i)}>
              <ProductImage src={src} alt="" emoji={emoji} className="" />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/* Color, size, notes, quantity and the two buttons */
function BuyBox({ product }) {
  const { user } = useAuth();
  const { items, addItem } = useCart();
  const toast = useToast();
  const navigate = useNavigate();
  const variations = (product.variations || []).filter((v) => v.options && v.options.length);
  const [choice, setChoice] = useState(() => Object.fromEntries(variations.map((v) => [v.name, v.options[0]])));
  const [qty, setQty] = useState(1);
  const [custom, setCustom] = useState("");
  const [gift, setGift] = useState("");

  const canBuy = !user || user.role === "buyer";
  const inStock = product.stock > 0;
  // Stock is shared by all colors and sizes, so count everything of this product already in the cart
  const inCart = items.filter((i) => i.productId === product._id).reduce((sum, i) => sum + Number(i.qty || 0), 0);
  const canAdd = Math.max(0, Math.min(product.stock, MAX_QTY) - inCart);
  const disabled = !inStock || !canBuy;

  const add = () => {
    if (qty > canAdd) {
      toast(canAdd ? `You can add only ${canAdd} more (${inCart} already in your cart).` : `You already have all ${inCart} available in your cart.`, "error");
      return false;
    }
    const result = addItem(product._id, qty, choice, { custom: custom.trim(), gift: gift.trim() }, product.shop._id);
    toast(result.msg);
    setQty(1);
    return true;
  };

  return (
    <>
      {variations.map((v) => (/colou?r/i.test(v.name) ? (
        <div className="swatch-block" key={v.name}>
          <div className="swatch-heading">{v.name}: <strong>{choice[v.name]}</strong></div>
          <div className="swatch-row" role="radiogroup" aria-label={v.name}>
            {v.options.map((option) => (
              <button type="button" key={option} role="radio" aria-checked={choice[v.name] === option}
                className={`swatch-pill ${choice[v.name] === option ? "is-selected" : ""}`}
                onClick={() => setChoice((c) => ({ ...c, [v.name]: option }))}>{option}</button>
            ))}
          </div>
        </div>
      ) : (
        <div className="variations-panel" key={v.name}>
          <div className="variation-group">
            <label htmlFor={`choice-${v.name}`}>{v.name}</label>
            <select id={`choice-${v.name}`} value={choice[v.name]} onChange={(e) => setChoice((c) => ({ ...c, [v.name]: e.target.value }))}>
              {v.options.map((option) => <option key={option} value={option}>{option}</option>)}
            </select>
          </div>
        </div>
      )))}

      <div className="custom-notes-box">
        <div className="field-inline">
          <label htmlFor="customNote">Want a custom shade or detail? (optional)</label>
          <input type="text" id="customNote" maxLength={MAX_NOTE} value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="e.g. pastel pink ribbon or soft lavender" />
        </div>
        <div className="field-inline">
          <label htmlFor="giftNote">Gift / handwritten card note (optional)</label>
          <textarea id="giftNote" rows="2" maxLength={MAX_NOTE} value={gift} onChange={(e) => setGift(e.target.value)} placeholder="Write it here for a potli gift note" />
        </div>
      </div>

      <div className="purchase-row">
        <div className="qty-stepper" role="group" aria-label="Quantity">
          <button type="button" aria-label="Decrease quantity" disabled={qty <= 1} onClick={() => setQty((n) => Math.max(1, n - 1))}>−</button>
          <span aria-live="polite">{qty}</span>
          <button type="button" aria-label="Increase quantity" disabled={qty >= Math.min(product.stock, MAX_QTY)} onClick={() => setQty((n) => n + 1)}>+</button>
        </div>
        <button type="button" className="add-cart-btn" disabled={disabled} onClick={add}>{inStock ? "Add to bag" : "Out of Stock"}</button>
        <button type="button" className="btn btn-matcha" disabled={disabled} onClick={() => { if (add()) navigate("/cart"); }}>Buy now</button>
      </div>
      <div className="product-wish-row"><WishButton product={product} inline /></div>
      {inCart ? <p className="muted">{inCart} in your cart. <Link to="/cart">View cart</Link></p> : null}
      {!canBuy ? <p className="muted">You are logged in as {user.role === "admin" ? "an admin" : "a seller"}. Use a buyer account to place orders.</p> : null}
    </>
  );
}

function InfoTabs({ product }) {
  const [tab, setTab] = useState("description");
  const details = Object.entries(product.details || {}).filter(([label, value]) => label && value);
  if (!details.length) {
    details.push(["Handmade", "Yes, made in small batches"], ["Ready in", `${product.readyInDays} day(s)`]);
    if (product.isBakingItem) details.push(["Delivery", "Lahore only (fresh bake)"]);
  }
  const cities = (product.shop.deliveryCities || []).map((c) => c.city);
  const deliversTo = product.isBakingItem ? "Lahore only" : cities.join(", ") || "All cities";
  const tabs = [["description", "Description"], ["details", "Details"], ["delivery", "Delivery"]];

  return (
    <div className="detail-tabs-wrap">
      <div className="detail-tabs" role="tablist" aria-label="Product information">
        {tabs.map(([key, label]) => (
          <button type="button" key={key} id={`tab-${key}`} role="tab" aria-selected={tab === key} aria-controls="productInfo"
            className={`detail-tab ${tab === key ? "is-active" : ""}`} onClick={() => setTab(key)}>{label}</button>
        ))}
      </div>
      <div className="detail-tab-panels">
        <div className="detail-tab-panel is-active" id="productInfo" role="tabpanel" aria-labelledby={`tab-${tab}`}>
          {tab === "description" ? <div className="info-panel-card"><p className="detail-desc product-desc">{product.description || "Handcrafted small-batch item."}</p></div> : null}
          {tab === "details" ? (
            <div className="detail-specs-list">
              {details.map(([label, value]) => (
                <div className="detail-spec-row" key={label}><span className="detail-spec-label">{label}</span><span className="detail-spec-value">{value}</span></div>
              ))}
            </div>
          ) : null}
          {tab === "delivery" ? (
            <div className="info-panel-card">
              <p><strong>Dispatch:</strong> Ready in {product.readyInDays} day(s), then sent by courier.</p>
              <p><strong>Delivers to:</strong> {deliversTo}</p>
              <p><strong>Delivery fee:</strong> set by the shop per city, shown in your cart.</p>
              <p><strong>Payment:</strong> Cash on Delivery.</p>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function SoldBy({ shop, emoji }) {
  const links = shopLinks(shop.socialLinks);
  return (
    <aside className="sold-by-card" aria-label="Sold by">
      <div className="sold-by-head">
        <div className="sold-by-logo"><ProductImage src={shop.logo} alt="" emoji={emoji} className="" fallbackClass="" /></div>
        <div className="sold-by-identity">
          <span className="sold-by-kicker">Sold by</span>
          <h2 className="sold-by-name"><Link to={`/shop/${shop._id}`}>{shop.name}</Link></h2>
          <div className="sold-by-city">📍 {shop.city || "Pakistan"}</div>
        </div>
      </div>
      {shop.description ? <p className="sold-by-bio">{shop.description}</p> : null}
      {links.length ? (
        <div className="sold-by-links">{links.map(([label, url]) => <a key={label} href={url} target="_blank" rel="noopener noreferrer nofollow">{label}</a>)}</div>
      ) : null}
      <Link to={`/shop/${shop._id}`} className="btn-primary sold-by-btn">Visit shop</Link>
    </aside>
  );
}

function ProductDetail({ id }) {
  const { hash } = useLocation();
  const { categoryOf } = useCategories();
  const [product, setProduct] = useState(null);
  const [error, setError] = useState(null); // { missing, message }
  const [fromShop, setFromShop] = useState([]);
  const [similar, setSimilar] = useState([]);
  const [ready, setReady] = useState(false); // all sections are on the page
  const [retry, setRetry] = useState(0);
  useTitle(product ? product.title : "Product");

  useEffect(() => {
    let alive = true;
    setError(null);
    api.get(`/products/${id}`).then(({ data }) => {
      if (!alive) return;
      setProduct(data);
      addRecentlyViewed(data._id);
      // Extra sections: the page still works if one of these fails
      Promise.all([
        api.get("/products", { params: { shop: data.shop._id, sort: "best-selling", limit: 5 } }).then((r) => r.data.items).catch(() => []),
        api.get(`/products/${id}/similar`, { params: { limit: 8 } }).then((r) => r.data).catch(() => [])
      ]).then(([shopItems, similarItems]) => {
        if (!alive) return;
        const more = shopItems.filter((p) => p._id !== data._id).slice(0, 4);
        setFromShop(more);
        setSimilar(similarItems.filter((p) => !more.some((m) => m._id === p._id)).slice(0, 4)); // don't show the same product twice
        setReady(true);
      });
    }).catch((err) => {
      if (!alive) return;
      const code = err.response ? err.response.status : 0;
      setError({ missing: code === 404 || code === 400, message: getErrorMessage(err, "Could not load this product.") });
    });
    return () => { alive = false; };
  }, [id, retry]);

  // "Write review" on the orders page opens /product/ID#reviews. Wait until the sections above it are there.
  useEffect(() => {
    if (ready && hash === "#reviews") document.getElementById("reviews")?.scrollIntoView();
  }, [ready, hash]);

  if (error && error.missing) {
    return (
      <div className="not-found-box">
        <h2>Product not found</h2>
        <p>This item isn't available anymore or the link is broken.</p>
        <Link to="/products" className="btn btn-primary">Browse All Products</Link>
      </div>
    );
  }
  if (error) return <ErrorBox message={error.message} onRetry={() => setRetry((n) => n + 1)} />;
  if (!product) return <Loading label="Loading product..." />;

  const { shop } = product;
  const category = categoryOf(product.category);
  const sub = category.subCategories.find((s) => s.slug === product.subCategory);

  return (
    <>
      <div className="detail-card">
        <Gallery images={(product.images || []).filter(Boolean)} title={product.title} emoji={category.emoji} />
        <div className="detail-info">
          <div className="detail-top-badges">
            <Link className="detail-kicker" to={`/products?category=${encodeURIComponent(product.category)}`}>{category.emoji} {category.name}</Link>
            {sub ? <span className="subcat-pill">{sub.emoji} {sub.name}</span> : null}
          </div>
          <h1>{product.title}</h1>
          <div className="rating-summary">
            {product.ratingCount
              ? <><Stars value={product.ratingAvg} count={product.ratingCount} /> <span>{product.ratingAvg}</span> <a href="#reviews">({product.ratingCount} review{product.ratingCount === 1 ? "" : "s"})</a></>
              : <a href="#reviews">No reviews yet</a>}
            <span>· {product.soldCount || 0} sold</span>
            <span>· by <Link to={`/shop/${shop._id}`}>{shop.name}</Link></span>
          </div>
          <div className="detail-price">{formatPKR(product.price)}</div>
          <div className="detail-meta-strip">
            <span className="badge-stock">{stockText(product.stock)}{product.stock > 3 ? ` (${product.stock})` : ""}</span>
            <span className="ready-tag">⏱ Ready in {product.readyInDays} {product.readyInDays === 1 ? "day" : "days"}</span>
          </div>
          {product.isBakingItem ? <div className="baking-notice">🍰 Lahore delivery only</div> : null}

          <BuyBox product={product} />
          <InfoTabs product={product} />
          <SoldBy shop={shop} emoji={category.emoji} />
        </div>
      </div>

      <div className="product-extras">
        {fromShop.length ? (
          <section className="extras-section" aria-labelledby="fromShopTitle">
            <div className="extras-head"><h2 id="fromShopTitle">More from {shop.name}</h2><Link to={`/shop/${shop._id}`}>See all →</Link></div>
            <div className="wp-grid">{fromShop.map((p) => <ProductCard key={p._id} product={p} />)}</div>
          </section>
        ) : null}

        <Reviews productId={product._id} onRatingChange={(s) => setProduct((p) => ({ ...p, ratingAvg: s.average, ratingCount: s.count }))} />

        {similar.length ? (
          <section className="extras-section" aria-labelledby="similarTitle">
            <h2 id="similarTitle">You may also like</h2>
            <div className="wp-grid">{similar.map((p) => <ProductCard key={p._id} product={p} />)}</div>
          </section>
        ) : null}
      </div>
    </>
  );
}

export default function ProductPage() {
  const { id } = useParams();
  return (
    <Page scope="pg-product" back={BACK}>
      {/* key: opening another product starts fresh (quantity, color, notes) */}
      <main className="detail-shell"><ProductDetail key={id} id={id} /></main>
    </Page>
  );
}
